// On the audio thread: takes the microphone, makes 16 kHz mono of it and sends blocks of 40 ms to the page.
import { Blocks, Resampler } from './resample.js';

registerProcessor('anet-ears', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = true;
    this.resampler = new Resampler(sampleRate);
    this.blocks = new Blocks(640, (b) => this.port.postMessage(b, [b.buffer]));
    this.port.onmessage = () => { this.on = false; };       // the microphone is given back: this node may go
  }

  process([input]) {
    const a = input?.[0], b = input?.[1];
    if (a?.length) {
      let mono = a;
      if (b) { mono = new Float32Array(a.length); for (let i = 0; i < a.length; i++) mono[i] = (a[i] + b[i]) / 2; }
      this.blocks.push(this.resampler.push(mono));
    }
    return this.on;
  }
});
