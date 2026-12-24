"""Blender's view transform (AgX and its looks) outside Blender, on numpy arrays. Runs in Blender's own Python, which
brings numpy, OpenImageIO and PyOpenColorIO:  <blender>/5.2/python/bin/python3.13 ...
"""
import os
import sys

import numpy as np
import PyOpenColorIO as ocio
try:
    import cv2
    power = lambda x, k: cv2.pow(np.ascontiguousarray(x, np.float32), k).reshape(x.shape)  # noqa: E731
except ImportError:
    power = lambda x, k: x ** k  # noqa: E731

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(sys.executable))), 'datafiles', 'colormanagement')
_cache = {}


def processor(view='AgX', look='AgX - Medium High Contrast', exposure=0.0, display='sRGB'):
    key = (view, look, round(exposure, 4), display)
    if key not in _cache:
        c = ocio.Config.CreateFromFile(os.path.join(ROOT, 'config.ocio'))
        src = c.getColorSpace(ocio.ROLE_SCENE_LINEAR).getName()
        g = ocio.GroupTransform()
        if exposure:
            k = 2.0 ** exposure
            g.appendTransform(ocio.MatrixTransform([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]))
        if look:
            dst = c.getLook(look).getProcessSpace()     # what Blender asks GetLooksResultColorSpace for
            if dst:
                g.appendTransform(ocio.LookTransform(src, dst, look))
                src = dst
        g.appendTransform(ocio.DisplayViewTransform(src=src, display=display, view=view, looksBypass=bool(look)))
        _cache[key] = c.getProcessor(g).getOptimizedCPUProcessor(ocio.BIT_DEPTH_F32, ocio.BIT_DEPTH_F32, ocio.OPTIMIZATION_DEFAULT)
    return _cache[key]


def apply(rgb, exposure=0.0, look='AgX - Medium High Contrast', view='AgX'):
    """Scene-linear float32 (h, w, 3) -> display values 0..1."""
    a = np.ascontiguousarray(rgb, np.float32).copy()
    h, w = a.shape[:2]
    processor(view, look, exposure).apply(ocio.PackedImageDesc(a, w, h, 3))
    return a


def to_linear(c):
    c = np.asarray(c, np.float32)
    return np.where(c <= .04045, c / 12.92, power((np.maximum(c, 0) + .055) / 1.055, 2.4)).astype(np.float32)


def to_srgb(c):
    c = np.maximum(np.asarray(c, np.float32), 0)
    return np.where(c <= .0031308, c * 12.92, 1.055 * power(c, 1 / 2.4) - .055).astype(np.float32)
