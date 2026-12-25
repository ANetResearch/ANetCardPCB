"""Subset the two faces of the page to WOFF2.

Usage (fontTools and brotli on PYTHONPATH):
    python3 subset.py <Inter.ttf> <fusion-pixel-12px-proportional-latin.ttf>

Inter: variable, wght limited to 400..850, opsz 14..32 kept (Inter Display at headline sizes);
Basic Latin, Latin-1, OE oe Y-diaeresis and the punctuation of the three languages
(narrow no-break space, guillemets, curly quotes, dashes, ellipsis, arrows, multiplication sign).
tnum is reduced to the ten figures (see digits_only_tnum).
Fusion Pixel 12: Basic Latin and Latin-1 only; used at 12 px and integer multiples.
inter-og.ttf, inter-og-text.ttf: static instances for the Open Graph pictures (build only, not published).
The output is written next to this script; the OFL texts are kept beside the fonts.
"""
import io
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = os.path.dirname(os.path.abspath(__file__))
TEXT = ("U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+2009-200A,U+2010-2015,U+2018-201E,"
        "U+2022,U+2026,U+2039-203A,U+202F,U+2060,U+20AC,U+2122,U+2190-2193,U+2212")
PIXEL = "U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+2018-201E,U+2026,U+2190-2193"


DIGITS = {"zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"}


def digits_only_tnum(font):
    """Inter's tnum also makes spaces, commas, periods and hyphens tabular, which opens up running text.
    Keep tabular figures and nothing else."""
    gsub = font["GSUB"].table
    for rec in gsub.FeatureList.FeatureRecord:
        if rec.FeatureTag != "tnum":
            continue
        for i in rec.Feature.LookupListIndex:
            for st in gsub.LookupList.Lookup[i].SubTable:
                mapping = getattr(st, "mapping", None)
                if mapping is not None:
                    st.mapping = {k: v for k, v in mapping.items() if k in DIGITS}


def run(src, out, unicodes, features, axes=None):
    font = TTFont(src)
    opts = subset.Options()
    opts.layout_features = features
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(unicodes))
    sub.subset(font)
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    if "GSUB" in font and "tnum" in features:
        digits_only_tnum(font)
    font.flavor = "woff2"
    buf = io.BytesIO()
    font.save(buf)
    with open(os.path.join(HERE, out), "wb") as fh:
        fh.write(buf.getvalue())
    print(out, len(buf.getvalue()), "bytes")


def og_instance(src, out, wght=780, opsz=32):
    """A static TTF of Inter (wght 780, opsz 32) for the text of the Open Graph pictures, which sharp draws with
    fontconfig (it cannot read WOFF2). Used by build.mjs only; it is not published."""
    font = TTFont(src)
    opts = subset.Options()
    opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "case"]
    opts.name_IDs = ["*"]
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(TEXT))
    sub.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": wght, "opsz": opsz})
    font["OS/2"].usWeightClass = wght
    font.save(os.path.join(HERE, out))
    print(out, os.path.getsize(os.path.join(HERE, out)), "bytes")


def main():
    inter, pixel = sys.argv[1:3]
    og_instance(inter, "inter-og.ttf")
    og_instance(inter, "inter-og-text.ttf", wght=450, opsz=16)
    run(inter, "inter-var.woff2", TEXT,
        ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum", "case"],
        {"wght": (400, 850)})
    run(pixel, "fusion-pixel-12.woff2", PIXEL, ["kern"])


if __name__ == "__main__":
    main()
