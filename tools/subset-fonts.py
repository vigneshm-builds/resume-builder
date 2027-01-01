"""Rebuild the faster Latin fonts using FontTools with Brotli support."""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1] / "public" / "fonts"
FAMILIES = {"cmu": "RB Academic Serif Latin", "carlito": "RB Student Sans Latin",
            "arimo": "RB Plain Sans Latin", "tinos": "RB Roman Latin"}
LATIN = (set(range(0x20, 0x100)) | set(range(0x300, 0x370)) |
         set(range(0x2000, 0x2070)) | {0x20AC, 0x2122})

for path in sorted(ROOT.glob("*.woff2")):
    prefix, face = path.stem.split("-", 1)
    if prefix not in FAMILIES or face.endswith("-latin"):
        continue

    font = TTFont(path, recalcTimestamp=False)
    style = {"400": "Regular", "700": "Bold", "400i": "Italic"}[face]
    family = FAMILIES[prefix]
    full_name = f"{family} {style}"
    postscript = f"{family.replace(' ', '')}-{style}"
    names = font["name"]
    names.names = [r for r in names.names if r.nameID not in (1, 2, 3, 4, 6, 16, 17, 18, 21, 22, 25)]
    for name_id, value in {1: family, 2: style, 3: postscript, 4: full_name, 6: postscript,
                           16: family, 17: style}.items():
        names.setName(value, name_id, 3, 1, 0x409)

    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    options.layout_features = ["*"]
    cutter = subset.Subsetter(options=options)
    cutter.populate(unicodes=LATIN)
    cutter.subset(font)
    font.save(path.with_stem(path.stem + "-latin"))
