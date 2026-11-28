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
    "column": "sandstone_cracks",
    "pavement": "red_sandstone_pavement",
    "finewood": "fine_grained_wood",
    "bark": "bark_platanus",
    "stonehouse": "rock_wall_08",
    "yplaster": "yellow_plaster_02",
    "dryearth": "mud_cracked_dry_03",
    "dirtfloor": "dirt_floor",
    "planks": "wood_planks",
}
# Texture da ambientCG (CC0): nome -> id; si scarica lo zip 1K-JPG
AMBIENTCG = {"wood2": "Wood052"}
# Modelli 3D Poly Haven (CC0), glTF 1k -> assets/models/<id>/
MODELS = ["namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_05",
          "wild_rooibos_bush", "wicker_basket_02", "wooden_bowl_01",
          "food_pomegranate_01", "wooden_stool_02", "wooden_table_02"]
# dopo il download, tools/optimize_models.sh li riduce a assets/models/<id>.glb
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
    "column": ((206, 196, 176), 0.8),
    "pavement": ((176, 164, 146), 0.85),
    "bark": ((96, 88, 76), 1.0),
    "stonehouse": ((164, 148, 124), 1.1),
    "dryearth": ((152, 132, 102), 1.0),
    "dirtfloor": ((140, 121, 95), 1.0),
    "wood2": ((150, 124, 94), 0.95),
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
MODELS_OUT = OUT.parent / "models"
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


def save_map(img, name, suffix, src):
    img = img.convert("L") if suffix == "rgh" else img.convert("RGB")
    if img.size[0] > 1024:
        img = img.resize((1024, round(img.size[1] * 1024 / img.size[0])), Image.LANCZOS)
    if name in CROP:
        img = img.crop(CROP[name])
    if suffix == "col" and name in COLOR:
        img = recolor(img, *COLOR[name])
    dest = OUT / f"{name}_{suffix}.jpg"
    img.save(dest, "JPEG", quality=88, optimize=True)
    print(f"{dest.name}: {img.size} <- {src}")


def fetch_ambientcg(name, aid, credits):
    import zipfile
    z = zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={aid}_1K-JPG.zip")))
    names = z.namelist()
    for suffix, key in (("col", "_Color."), ("nrm", "_NormalGL."), ("rgh", "_Roughness.")):
        f = next(n for n in names if key in n)
        save_map(Image.open(io.BytesIO(z.read(f))), name, suffix, f"ambientCG {aid}/{f}")
    credits.append(f"- {name}: https://ambientcg.com/a/{aid} (CC0, ambientCG)")


def fetch_model(mid, credits):
    files = json.loads(get(f"https://api.polyhaven.com/files/{mid}"))
    g = files["gltf"]["1k"]["gltf"]
    d = MODELS_OUT / mid
    d.mkdir(parents=True, exist_ok=True)
    (d / Path(g["url"]).name).write_bytes(get(g["url"]))
    for rel, inc in g.get("include", {}).items():
        dest = d / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(get(inc["url"]))
    print(f"model {mid}: {sorted(p.name for p in d.rglob('*') if p.is_file())}")
    credits.append(f"- {mid}: https://polyhaven.com/a/{mid} (CC0)")


def list_models():
    data = json.loads(get("https://api.polyhaven.com/assets?t=models"))
    for k, v in sorted(data.items()):
        print("MODEL", k, "|", ",".join(v.get("categories", [])), "|", ",".join(v.get("tags", []))[:120])


def list_hdris():
    data = json.loads(get("https://api.polyhaven.com/assets?t=hdris"))
    for k, v in sorted(data.items()):
        print("HDRI", k, "|", ",".join(v.get("categories", [])), "|", ",".join(v.get("tags", []))[:100])


def main():
    if "--list-hdris" in sys.argv:
        list_hdris()
        return
    OUT.mkdir(parents=True, exist_ok=True)
    credits = []
    for name, pid in TEXTURES.items():
        files = json.loads(get(f"https://api.polyhaven.com/files/{pid}"))
        for suffix, keys in MAPS.items():
            url = find_url(files, keys)
            save_map(Image.open(io.BytesIO(get(url))), name, suffix, url)
        credits.append(f"- {name}: https://polyhaven.com/a/{pid} (CC0)")
    for name, aid in AMBIENTCG.items():
        try:
            fetch_ambientcg(name, aid, credits)
        except Exception as e:
            print("AMBIENTCG FAILED", name, e)
    mcred = []
    for mid in MODELS:
        if (MODELS_OUT / f"{mid}.glb").exists() and "--force-models" not in sys.argv:
            print("model", mid, "già presente, salto")
            continue
        try:
            fetch_model(mid, mcred)
        except Exception as e:
            print("MODEL FAILED", mid, e)
    if mcred:
        (MODELS_OUT / "CREDITS.md").write_text("# Modelli 3D\n\nPoly Haven, licenza CC0.\n\n" + "\n".join(mcred) + "\n", encoding="utf-8")
    if "--list-models" in sys.argv:
        list_models()
    (OUT / "CREDITS.md").write_text(
        "# Texture\n\nScaricate da Poly Haven e ambientCG, licenza CC0 (pubblico dominio).\n\n" + "\n".join(credits)
        + "\n- charred: generata da tools/gen_textures.py\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
