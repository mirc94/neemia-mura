"""Scarica i cieli HDRI di Poly Haven (CC0) e li prepara per il browser.

Per ogni cielo: assets/sky/<modo>.jpg (2048x1024) con la radianza lineare divisa per K e codificata sRGB,
così il gioco la ricostruisce con backgroundIntensity = K; assets/sky/sky.json con K, posizione del sole
(o della luna) come coordinate u,v dell'immagine e colore medio dell'orizzonte (lineare, diviso per K).
Eseguito dal workflow GitHub (serve opencv-python-headless, numpy).
"""
import json, sys, urllib.request
from pathlib import Path
import numpy as np
import cv2

SKIES = {
    "day": "kloofendal_43d_clear_puresky",
    "sunset": "qwantani_sunset_puresky",
    "night": "qwantani_moon_noon_puresky",
}
OUT = Path(__file__).resolve().parent.parent / "assets" / "sky"
UA = {"User-Agent": "neemia-mura-sky-fetch/1.0"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def srgb_encode(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    meta, credits = {}, []
    for mode, pid in SKIES.items():
        files = json.loads(get(f"https://api.polyhaven.com/files/{pid}"))
        url = files["hdri"]["2k"]["hdr"]["url"]
        tmp = Path("/tmp") / f"{pid}.hdr"
        tmp.write_bytes(get(url))
        bgr = cv2.imread(str(tmp), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR).astype(np.float32)
        rgb = bgr[..., ::-1]
        h, w, _ = rgb.shape
        lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        # sole/luna: massimo della luminanza sfocata, solo sopra l'orizzonte
        blur = cv2.GaussianBlur(lum, (0, 0), 3)
        blur[h // 2:, :] = 0
        py, px = np.unravel_index(np.argmax(blur), blur.shape)
        u, v = (px + 0.5) / w, 1 - (py + 0.5) / h
        # K: radianza del cielo escluso il disco del sole/luna (percentile alto della metà superiore)
        yy, xx = np.mgrid[0:h, 0:w]
        dx = np.minimum(np.abs(xx - px), w - np.abs(xx - px))
        far = (dx ** 2 + (yy - py) ** 2) > (w * 0.03) ** 2
        sky = rgb[: h // 2][far[: h // 2]]
        pct = 99.97 if mode == "night" else 99.8
        K = float(np.percentile(sky.max(axis=1), pct))
        enc = srgb_encode(rgb / K)
        img = (enc * 255 + 0.5).astype(np.uint8)
        if w != 2048:
            img = cv2.resize(img, (2048, 1024), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f"{mode}.jpg"), img[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
        band = rgb[int(h * 0.47): int(h * 0.5)].reshape(-1, 3).mean(0) / K
        meta[mode] = {"id": pid, "K": round(K, 6), "sun": [round(u, 5), round(v, 5)],
                      "horizon": [round(float(c), 5) for c in band]}
        credits.append(f"- {mode}: https://polyhaven.com/a/{pid} (CC0)")
        print(mode, pid, meta[mode])
    (OUT / "sky.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
    (OUT / "CREDITS.md").write_text("# Cieli\n\nHDRI di Poly Haven, licenza CC0.\n\n" + "\n".join(credits) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
