"""Scarica da Poly Haven (CC0) le texture usate dal gioco e le salva in assets/textures.

Eseguito dal workflow GitHub "fetch-textures" (l'ambiente di sviluppo non raggiunge Poly Haven).
Ogni voce: nome usato dal gioco -> id dell'asset su Poly Haven.
Mappe salvate: <nome>_col.jpg (Diffuse), <nome>_nrm.jpg (Normal OpenGL), <nome>_rgh.jpg (Roughness).
"""
import io, json, sys, urllib.request
from pathlib import Path
from PIL import Image

TEXTURES = {
    "ashlar": "large_sandstone_blocks",
    "rubble": "stone_wall_02",
    "mudplaster": "plastered_wall",
    "earth": "rocks_ground_02",
    "wood": "raw_plank_wall",
}
# Ritaglio (left, top, right, bottom) in pixel 1k: large_sandstone_blocks è una trimsheet,
# si tengono solo le file di blocchi centrali che si ripetono in verticale.
CROP = {"ashlar": (0, 205, 1024, 829)}
# Colore medio da ottenere (RGB) e fattore di contrasto: pietra calcarea chiara di Gerusalemme,
# intonaco di terra, terreno; il legno resta com'è.
COLOR = {
    "ashlar": ((182, 166, 140), 0.85),
    "rubble": ((156, 140, 118), 1.35),
    "mudplaster": ((176, 153, 120), 0.9),
    "earth": ((146, 127, 98), 1.0),
}


def recolor(img, target, contrast):
    import numpy as np
    a = np.asarray(img).astype(np.float32)
    m = a.reshape(-1, 3).mean(0)
    lum = a.mean(2, keepdims=True)
    lm = lum.mean()
    # variazione di luminanza conservata (scalata), tinta media spostata sul target
    out = (lum - lm) * contrast + np.array(target, np.float32) + (a - lum - (m - lm)) * 0.6
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
RES = "1k"
MAPS = {"col": ["Diffuse", "diff"], "nrm": ["nor_gl"], "rgh": ["Rough", "rough"]}
OUT = Path(__file__).resolve().parent.parent / "assets" / "textures"
UA = {"User-Agent": "neemia-mura-texture-fetch/1.0"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def find_url(files, keys):
    for k in keys:
        try:
            return files[k][RES]["jpg"]["url"]
        except KeyError:
            continue
    raise KeyError(keys)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    credits = []
    for name, pid in TEXTURES.items():
        files = json.loads(get(f"https://api.polyhaven.com/files/{pid}"))
        for suffix, keys in MAPS.items():
            url = find_url(files, keys)
            img = Image.open(io.BytesIO(get(url)))
            img = img.convert("L") if suffix == "rgh" else img.convert("RGB")
            if name in CROP:
                img = img.crop(CROP[name])
            if suffix == "col" and name in COLOR:
                img = recolor(img, *COLOR[name])
            dest = OUT / f"{name}_{suffix}.jpg"
            img.save(dest, "JPEG", quality=88, optimize=True)
            print(f"{dest.name}: {img.size} <- {url}")
        credits.append(f"- {name}: https://polyhaven.com/a/{pid} (CC0)")
    (OUT / "CREDITS.md").write_text(
        "# Texture\n\nScaricate da Poly Haven, licenza CC0 (pubblico dominio).\n\n" + "\n".join(credits)
        + "\n- charred: generata da tools/gen_textures.py\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
