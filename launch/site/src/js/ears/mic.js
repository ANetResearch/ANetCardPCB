// The microphone as blocks of 40 ms at 16 kHz, one channel.
import workletUrl from './worklet.js?worker';
import { Blocks, Resampler } from './resample.js';

export const BLOCK = 640;
const known = new WeakSet();                                             // audio contexts that have the worklet already

// hear(block) gets each block; context() gives the audio context, asked for only when it is needed. The answer is a function that ends it.
export async function tap(stream, context, hear) {
  const blocks = new Blocks(BLOCK, (b) => { if (on) hear(b); }); let on = true;

  // Chromium hands over the sound without a detour through the audio output: nothing is lost while the machine is busy with the model.
  if (window.MediaStreamTrackProcessor) {
    try {
      const rd = new MediaStreamTrackProcessor({ track: stream.getAudioTracks()[0], maxBufferSize: 500 }).readable.getReader(); let rate = 0, r = null;
      (async () => {
        for (;;) {
          const { done, value: v } = await rd.read(); if (done) return;
          const n = v.numberOfFrames, x = new Float32Array(n), y = v.numberOfChannels > 1 ? new Float32Array(n) : x;
          for (let c = 0; c < v.numberOfChannels; c++) { v.copyTo(y, { planeIndex: c, format: 'f32-planar' }); if (y !== x) for (let i = 0; i < n; i++) x[i] += y[i] / v.numberOfChannels; }
          if (v.sampleRate !== rate) { rate = v.sampleRate; r = new Resampler(rate); }
          v.close(); if (on) blocks.push(r.push(x));
        }
      })().catch(() => {});
      return () => { on = false; rd.cancel().catch(() => {}); };
    } catch { /* the next way */ }
  }

  const ctx = context(), source = ctx.createMediaStreamSource(stream); let node = null;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  try {
    if (!known.has(ctx)) { await ctx.audioWorklet.addModule(workletUrl); known.add(ctx); }
    node = new AudioWorkletNode(ctx, 'anet-ears', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    node.port.onmessage = ({ data }) => { if (on) hear(data); };
  } catch {                                                              // without a worklet the same on this thread
    const r = new Resampler(ctx.sampleRate); node = ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (e) => { if (on) blocks.push(r.push(e.inputBuffer.getChannelData(0))); };
  }
  source.connect(node); node.connect(ctx.destination);                   // it plays silence: some browsers run only what ends in the speaker
  return () => { on = false; source.disconnect(); node.disconnect(); node.port?.postMessage('end'); node.onaudioprocess = null; };
}
