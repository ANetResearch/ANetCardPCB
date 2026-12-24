"""Stand-in for the Python module brotli, for machines without it: calls the brotli of Node.js. fontTools needs it for WOFF2.
Used only by make.py (which puts this folder on the path when the real module is missing)."""
import subprocess

MODE_GENERIC, MODE_TEXT, MODE_FONT = 0, 1, 2
error = ValueError
_IN = "const z=require('zlib'),c=[];process.stdin.on('data',d=>c.push(d)).on('end',()=>process.stdout.write(%s))"


def _node(js, data):
    return subprocess.run(['node', '-e', _IN % js], input=data, capture_output=True, check=True).stdout


def compress(data, mode=MODE_FONT, quality=11, lgwin=22, lgblock=0):
    p = f'params:{{[z.constants.BROTLI_PARAM_MODE]:{mode},[z.constants.BROTLI_PARAM_QUALITY]:{quality},[z.constants.BROTLI_PARAM_LGWIN]:{lgwin}}}'
    return _node('z.brotliCompressSync(Buffer.concat(c),{%s})' % p, data)


def decompress(data):
    return _node('z.brotliDecompressSync(Buffer.concat(c))', data)


class Decompressor:
    """The whole stream in one call, as fontTools hands it over."""

    def __init__(self):
        self._done = False

    def process(self, data, output_buffer_limit=None):
        self._done = True
        return decompress(data)

    decompress = process

    def is_finished(self):
        return self._done
