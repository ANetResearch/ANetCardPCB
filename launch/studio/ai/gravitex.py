"""Client for the generative models used in the campaign: pictures, video, text (Gravitex) and voice (Volcengine Ark).

Keys are read from files outside the repository and are never printed or stored:
    ~/.config/anet/gravitex.token      GRAVITEX_TOKEN_FILE overrides the path
    ~/.config/anet/ark.token           ARK_TOKEN_FILE overrides the path

    python3 gravitex.py image  out.png --prompt-file p.txt --size 1536x1024 [--quality high] [--ref a.png b.png]
    python3 gravitex.py nano   out.png --prompt-file p.txt --ratio 16:9 --res 2K [--ref a.png]
    python3 gravitex.py video  out.mp4 --prompt-file p.txt --first a.png [--last b.png] --seconds 6 --res 1080p
    python3 gravitex.py text   out.txt --prompt-file p.txt [--model gemini-3.1-pro-preview] [--system s.txt] [--ref a.png]
    python3 gravitex.py review out.txt --prompt-file p.txt --ref take.wav [film.mp4 still.png]
    python3 gravitex.py voice  out.wav --prompt-file p.txt [--rate 0]

Every call appends one line to the ledger (GRAVITEX_LEDGER, default ./ledger.jsonl): model, parameters, usage, time,
file. Prompts are kept next to the result as <out>.json, so that each picture can be made again.

Hold: when a provider answers that an account has been flagged, the client writes <folder of the ledger>/<provider>.hold
and sends nothing more to that provider, from any process, until a person has looked at the account and removed the file.
"""
import argparse
import base64
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request

BASE = 'https://api.gravitex.ai'
ARK = 'https://ark.cn-beijing.volces.com/api/v3/contents/generations'


def token(kind):
    env, name = {'gravitex': ('GRAVITEX_TOKEN_FILE', 'gravitex.token'), 'ark': ('ARK_TOKEN_FILE', 'ark.token')}[kind]
    with open(os.environ.get(env) or os.path.expanduser('~/.config/anet/' + name)) as f:
        return f.read().strip()


def provider(url, body):
    """The company behind the model: a refusal concerns its account, whichever of its models was asked."""
    name = url + ' ' + str((body or {}).get('model', ''))
    return 'gemini' if 'gemini' in name else None


def hold_file(who):
    return os.path.join(os.path.dirname(os.path.abspath(os.environ.get('GRAVITEX_LEDGER', 'ledger.jsonl'))), who + '.hold')


def call(url, body=None, kind='gravitex', timeout=900, tries=4):
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode()
    wait = 6
    who = provider(url, body)
    for k in range(tries):
        if who and os.path.exists(hold_file(who)):
            with open(hold_file(who), encoding='utf-8') as f:
                raise SystemExit(f'{who} is on hold, no request was sent. {f.read().strip()}')
        req = urllib.request.Request(url, data=data, headers={
            'Authorization': 'Bearer ' + token(kind), 'Content-Type': 'application/json', 'User-Agent': 'launch-studio/1'})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            text = e.read().decode('utf-8', 'replace')[:900]
            if who and e.code == 403 and 'flagged' in text:
                with open(hold_file(who), 'w', encoding='utf-8') as f:
                    f.write(f'Since {time.strftime("%Y-%m-%d %H:%M", time.gmtime())} UTC: the provider says that an account was flagged. A person has to look at the account first; then this file may be removed.\n')
            if e.code in (408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524) and k < tries - 1:
                time.sleep(wait)
                wait *= 2.2
                continue
            raise SystemExit(f'HTTP {e.code}: {text}')
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if k < tries - 1:
                time.sleep(wait)
                wait *= 2.2
                continue
            raise SystemExit(f'connection: {e}')


def data_uri(path):
    m = mimetypes.guess_type(path)[0] or 'image/png'
    with open(path, 'rb') as f:
        return f'data:{m};base64,' + base64.b64encode(f.read()).decode()


def fetch(url, out):
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'launch-studio/1'})
            with urllib.request.urlopen(req, timeout=600) as r, open(out + '.part', 'wb') as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            os.replace(out + '.part', out)
            return
        except Exception:  # noqa: BLE001 - the link stays valid for a day, try again
            if k == 4:
                raise
            time.sleep(4 * (k + 1))


def note(out, **k):
    with open(out + '.json', 'w', encoding='utf-8') as f:
        json.dump(k, f, ensure_ascii=False, indent=1)
    line = {x: y for x, y in k.items() if x != 'prompt'}
    line.update(file=os.path.basename(out), at=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()))
    with open(os.environ.get('GRAVITEX_LEDGER', 'ledger.jsonl'), 'a', encoding='utf-8') as f:
        f.write(json.dumps(line, ensure_ascii=False) + '\n')


def save(out, data):
    """Written under another name first: other jobs wait for this file and must never read half of it."""
    with open(out + '.part', 'wb') as f:
        f.write(data)
    os.replace(out + '.part', out)


def image(out, prompt, size='1536x1024', quality='high', refs=(), model='gpt-image-2.6-sunburst', background=None, mask=None):
    """GPT Image. With refs the pictures are edited or used as references. Sides must be multiples of 16."""
    t = time.time()
    fmt = {'.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp'}[os.path.splitext(out)[1].lower()]
    body = dict(model=model, prompt=prompt, size=size, quality=quality, output_format=fmt)
    if background:
        body['background'] = background
    if refs:
        body['images'] = [{'image_url': data_uri(r)} for r in refs]
        if mask:
            body['mask'] = {'image_url': data_uri(mask)}
    d = call(BASE + '/v1/images/' + ('edits' if refs else 'generations'), body)
    save(out, base64.b64decode(d['data'][0]['b64_json']))
    note(out, model=model, size=size, quality=quality, refs=[os.path.basename(r) for r in refs], usage=d.get('usage'), seconds=round(time.time() - t, 1), prompt=prompt)
    return out


def nano(out, prompt, ratio='16:9', res='2K', refs=(), model='gemini-nano-banana-3', transparent=False):
    """Gemini image model in its native protocol; good at type in the picture and at keeping a subject."""
    t = time.time()
    parts = [{'text': prompt}]
    for r in refs:
        with open(r, 'rb') as f:
            parts.append({'inlineData': {'mimeType': mimetypes.guess_type(r)[0] or 'image/png', 'data': base64.b64encode(f.read()).decode()}})
    cfg = {'imageSize': res}
    if ratio:
        cfg['aspectRatio'] = ratio
    if transparent:
        cfg['background'] = 'TRANSPARENT'
    d = call(f'{BASE}/v1beta/models/{model}:generateContent', {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': cfg}})
    for c in d.get('candidates', []):
        for p in c.get('content', {}).get('parts', []):
            i = p.get('inlineData')
            if i and i.get('data') and not p.get('thought'):
                save(out, base64.b64decode(i['data']))
                note(out, model=model, ratio=ratio, res=res, refs=[os.path.basename(r) for r in refs], mime=i.get('mimeType'), usage=d.get('usageMetadata'), seconds=round(time.time() - t, 1), prompt=prompt)
                return out
    raise SystemExit('no picture: ' + json.dumps(d, ensure_ascii=False)[:600])


def video(out, prompt, first=None, last=None, refs=(), seconds=6, res='1080p', ratio='16:9', model='seedance-2-6', audio=False, limit=2400):
    """Seedance: from text, from a first (and last) frame, or with reference pictures. The three kinds exclude each other."""
    t = time.time()
    content = [{'type': 'text', 'text': prompt}]
    if first:
        content.append({'type': 'image_url', 'image_url': {'url': data_uri(first)}, 'role': 'first_frame'})
        ratio = 'adaptive'
    if last:
        content.append({'type': 'image_url', 'image_url': {'url': data_uri(last)}, 'role': 'last_frame'})
    for r in refs:
        content.append({'type': 'image_url', 'image_url': {'url': data_uri(r)}, 'role': 'reference_image'})
    body = dict(model=model, content=content, duration=seconds, resolution=res, ratio=ratio, generate_audio=audio, watermark=False)
    d = call(BASE + '/v1/video/generations', body)
    q = d.get('data') if isinstance(d.get('data'), dict) else d
    task = q.get('task_id') or q.get('id')
    if not task:
        raise SystemExit('no task: ' + json.dumps(d, ensure_ascii=False)[:600])
    print('task', task, flush=True)
    while time.time() - t < limit:
        time.sleep(8)
        s = call(f'{BASE}/v1/video/generations/{task}', timeout=60)
        s = s.get('data') if isinstance(s.get('data'), dict) else s
        st = s.get('status')
        if st in ('completed', 'succeeded', 'SUCCESS'):
            url = s.get('video_url') or s.get('url') or s.get('metadata', {}).get('content', {}).get('video_url')
            fetch(url, out)
            note(out, model=model, task=task, res=res, ratio=ratio, duration=seconds, audio=audio, first=first and os.path.basename(first), last=last and os.path.basename(last),
                 refs=[os.path.basename(r) for r in refs], usage=s.get('metadata', {}).get('usage'), seconds=round(time.time() - t, 1), prompt=prompt)
            return out
        if st in ('failed', 'expired', 'cancelled', 'FAILURE'):
            raise SystemExit('failed: ' + json.dumps(s.get('error') or s, ensure_ascii=False)[:600])
    raise SystemExit('time limit, task ' + task)


def ali(out, prompt, first=None, last=None, refs=(), seconds=5, res='1080P', ratio=None, model='happywan', audio=False, limit=2400, seed=None, drive=None):
    """HappyWan, HappyHorse and Wan through the DashScope mirror. First and last frame, or reference pictures.
    drive: a voice recording (wan2.7-i2v): the person of the first frame speaks or sings it in sync."""
    t = time.time()
    media = [{'type': k, 'url': data_uri(f)} for k, f in (('first_frame', first), ('last_frame', last)) if f]
    media += [{'type': 'reference_image', 'url': data_uri(r)} for r in refs]
    if drive:
        media.append({'type': 'driving_audio', 'url': data_uri(drive)})
    p = dict(resolution=res.upper(), duration=seconds, watermark=False)
    if model in ('happywan', 'wan3.0-video'):
        p.update(audio=audio, ratio=ratio or 'adaptive')
        if model == 'happywan':
            p['reference_task_type'] = 'reference' if refs else 'auto'
    elif ratio and not first:
        p['ratio'] = ratio
    if seed is not None:
        p['seed'] = seed
    d = call(BASE + '/ali/api/v1/services/aigc/video-generation/video-synthesis', dict(model=model, input=dict(prompt=prompt, **({'media': media} if media else {})), parameters=p))
    task = (d.get('output') or {}).get('task_id')
    if not task:
        raise SystemExit('no task: ' + json.dumps(d, ensure_ascii=False)[:600])
    print('task', task, flush=True)
    while time.time() - t < limit:
        time.sleep(8)
        s = call(f'{BASE}/ali/api/v1/tasks/{task}', timeout=60).get('output') or {}
        st = s.get('task_status')
        if st == 'SUCCEEDED':
            url = s.get('video_url') or (s.get('results') or [{}])[0].get('url')
            fetch(url, out)
            note(out, model=model, task=task, res=res, ratio=ratio, duration=seconds, audio=audio, first=first and os.path.basename(first), last=last and os.path.basename(last),
                 refs=[os.path.basename(r) for r in refs], drive=drive and os.path.basename(drive), seconds=round(time.time() - t, 1), prompt=prompt)
            return out
        if st in ('FAILED', 'CANCELED', 'UNKNOWN'):
            raise SystemExit('failed: ' + json.dumps(s, ensure_ascii=False)[:600])
    raise SystemExit('time limit, task ' + task)


def text(out, prompt, model='gemini-3.1-pro-preview', system=None, refs=(), temperature=None, limit=16000):
    t = time.time()
    parts = [{'type': 'text', 'text': prompt}] + [{'type': 'image_url', 'image_url': {'url': data_uri(r)}} for r in refs]
    msg = ([{'role': 'system', 'content': system}] if system else []) + [{'role': 'user', 'content': parts if refs else prompt}]
    body = dict(model=model, messages=msg, max_tokens=limit)
    if temperature is not None:
        body['temperature'] = temperature
    d = call(BASE + '/v1/chat/completions', body)
    s = d['choices'][0]['message']['content'] or ''
    with open(out, 'w', encoding='utf-8') as f:
        f.write(s)
    note(out, model=model, usage=d.get('usage'), refs=[os.path.basename(r) for r in refs], seconds=round(time.time() - t, 1), prompt=prompt)
    return s


def review(out, prompt, files, model='gemini-3.8-flash', schema=None, limit=16000):
    """Gemini looks at pictures and films or listens to sound; used for transcripts and for checks by a second reader."""
    t = time.time()
    parts = []
    for r in files:
        with open(r, 'rb') as f:
            m = mimetypes.guess_type(r)[0] or 'application/octet-stream'
            parts.append({'inlineData': {'mimeType': {'audio/x-wav': 'audio/wav', 'audio/mpeg': 'audio/mp3'}.get(m, m), 'data': base64.b64encode(f.read()).decode()}})
    parts.append({'text': prompt})
    cfg = {'maxOutputTokens': limit}
    if schema:
        cfg.update(responseMimeType='application/json', responseSchema=schema)
    d = call(f'{BASE}/v1beta/models/{model}:generateContent', {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': cfg})
    s = ''.join(p.get('text', '') for c in d.get('candidates', []) for p in c.get('content', {}).get('parts', []) if not p.get('thought'))
    with open(out, 'w', encoding='utf-8') as f:
        f.write(s)
    note(out, model=model, files=[os.path.basename(r) for r in files], usage=d.get('usageMetadata'), seconds=round(time.time() - t, 1), prompt=prompt)
    return s


def voice(out, prompt, rate=0, pitch=0, loudness=0, model='doubao-seed-audio-1-5-261128'):
    """Doubao audio: the prompt describes the room, the speaker, music and effects; spoken words stand in quotation marks."""
    t = time.time()
    body = dict(model=model, content=[{'type': 'text', 'text': prompt}], output_format='wav',
                audio_config=dict(sample_rate=44100, speech_rate=rate, loudness_rate=loudness, pitch_rate=pitch), watermark=False)
    d = call(ARK, body, kind='ark')
    fetch(d['content']['audios'][0]['url'], out)
    note(out, model=model, rate=rate, pitch=pitch, usage=d.get('usage'), seconds=round(time.time() - t, 1), prompt=prompt)
    return out


def speak(out, words, style='', name='Aoede', model='gemini-3.8-flash-tts'):
    """One spoken line by Gemini speech (used for English; Doubao speaks Chinese)."""
    t = (style + '\n\n' if style else '') + words
    d = call(f'https://api.gravitex.ai/v1beta/models/{model}:generateContent', {'contents': [{'role': 'user', 'parts': [{'text': t}]}], 'generationConfig': {
        'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': name}}}}}, timeout=200)
    q = next(x['inlineData'] for x in d['candidates'][0]['content']['parts'] if 'inlineData' in x)
    raw = base64.b64decode(q['data'])
    if raw[:4] != b'RIFF':
        import io
        import wave
        rate = int(q['mimeType'].split('rate=')[1].split(';')[0]) if 'rate=' in q['mimeType'] else 24000
        b = io.BytesIO()
        with wave.open(b, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(raw)
        raw = b.getvalue()
    save(out, raw)
    note(out, kind='speak', model=model, voice=name, words=words)
    return out


def main():
    a = argparse.ArgumentParser()
    a.add_argument('kind', choices=['image', 'nano', 'video', 'text', 'review', 'voice'])
    a.add_argument('out')
    a.add_argument('--prompt')
    a.add_argument('--prompt-file')
    a.add_argument('--model')
    a.add_argument('--size', default='1536x1024')
    a.add_argument('--quality', default='high')
    a.add_argument('--ratio', default='16:9')
    a.add_argument('--res')
    a.add_argument('--ref', nargs='*', default=[])
    a.add_argument('--mask')
    a.add_argument('--transparent', action='store_true')
    a.add_argument('--first')
    a.add_argument('--last')
    a.add_argument('--seconds', type=int, default=6)
    a.add_argument('--audio', action='store_true')
    a.add_argument('--system')
    a.add_argument('--rate', type=int, default=0)
    a.add_argument('--pitch', type=int, default=0)
    a = a.parse_args()
    p = a.prompt or open(a.prompt_file, encoding='utf-8').read()
    m = {'model': a.model} if a.model else {}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if a.kind == 'image':
        image(a.out, p, a.size, a.quality, a.ref, background='transparent' if a.transparent else None, mask=a.mask, **m)
    elif a.kind == 'nano':
        nano(a.out, p, a.ratio, a.res or '2K', a.ref, transparent=a.transparent, **m)
    elif a.kind == 'video':
        kind = ali if (a.model or '').startswith(('happy', 'wan')) else video
        kind(a.out, p, a.first, a.last, a.ref, a.seconds, a.res or '1080p', a.ratio if not a.first else None, audio=a.audio, **m)
    elif a.kind == 'review':
        print(review(a.out, p, a.ref, **m)[:6000])
    elif a.kind == 'text':
        print(text(a.out, p, system=open(a.system, encoding='utf-8').read() if a.system else None, refs=a.ref, **m)[:2000])
    else:
        voice(a.out, p, a.rate, a.pitch, **m)
    print('ok', a.out, os.path.getsize(a.out))


if __name__ == '__main__':
    sys.exit(main())
