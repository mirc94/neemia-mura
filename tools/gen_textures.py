"""Genera le texture del gioco in assets/textures.

Ogni texture è ripetibile senza giunture e ha tre mappe:
  *_col.jpg  colore (sRGB)
  *_nrm.jpg  rilievo (normal map, convenzione OpenGL)
  *_rgh.jpg  ruvidità (bianco = opaco)
Scala indicata nel nome della funzione: quanti metri copre un'immagine.
Uso: python3 tools/gen_textures.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'textures')
N = 1024


def smooth(rng, sigma, shape=(N, N)):
    a = ndimage.gaussian_filter(rng.random(shape), sigma, mode='wrap')
    a -= a.min()
    return a / (a.max() + 1e-9)


def fbm(rng, base=96, octaves=6, gain=.5, shape=(N, N)):
    out = np.zeros(shape)
    amp, tot, s = 1.0, 0.0, base
    for _ in range(octaves):
        out += smooth(rng, max(s, .6), shape) * amp
        tot += amp
        amp *= gain
        s /= 2
    return out / tot


def streaks(rng, sy=40, sx=1.5):
    a = ndimage.gaussian_filter(rng.random((N, N)), (sy, sx), mode='wrap')
    a -= a.min()
    return a / a.max()


def normal_map(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * .5 + .5) * 255).astype(np.uint8)


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def save(name, col, h, rough, strength=6.0):
    os.makedirs(OUT, exist_ok=True)
    col = np.clip(col, 0, 1)
    Image.fromarray((col ** (1 / 1.0) * 255).astype(np.uint8)).save(f'{OUT}/{name}_col.jpg', quality=88, optimize=True)
    Image.fromarray(normal_map(h, strength)).save(f'{OUT}/{name}_nrm.jpg', quality=90, optimize=True)
    Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_rgh.jpg', quality=85, optimize=True)
    print('ok', name)


def ashlar():
    """Muro in conci squadrati di calcare, 2 m x 2 m: quattro corsi da 50 cm."""
    rng = np.random.default_rng(1)
    yy, xx = np.mgrid[0:N, 0:N]
    bid = np.zeros((N, N), int)
    edge = np.zeros((N, N))
    course = N // 4
    k = 0
    for c in range(4):
        y0, y1 = c * course, (c + 1) * course
        x = rng.integers(0, 400)
        start = x
        while x < start + N:
            L = int(rng.uniform(.65, 1.3) * 512)
            if start + N - (x + L) < 220:
                L = start + N - x
            cols = (np.arange(x, x + L)) % N
            band = slice(y0, y1)
            bid[band, cols] = k
            lx = np.arange(L)
            dxe = np.minimum(lx, L - 1 - lx)[None, :]
            dye = np.minimum(np.arange(y1 - y0), y1 - y0 - 1 - np.arange(y1 - y0))[:, None]
            edge[band, cols] = np.minimum(dxe, dye)
            x += L
            k += 1
    nb = k
    edge = edge + (fbm(rng, 6, 3) - .5) * 9 + (smooth(rng, 2) - .5) * 4
    tones = [hexrgb(h) for h in ('#d7c6a2', '#cdb991', '#c4ad83', '#dccdaa', '#c9b48c', '#bfa57c')]
    base = np.array([tones[i % len(tones)] * rng.uniform(.93, 1.06) for i in rng.permutation(nb * 3)[:nb]])
    col = base[bid]
    f1, f2 = fbm(rng, 48), fbm(rng, 6, 4)
    mortar = edge < 6
    margin = (edge >= 6) & (edge < 24)
    boss = 0.5 + .5 * fbm(rng, 30, 6)
    pores = np.clip((smooth(rng, .8) - .62) * 6, 0, 1) * np.clip((fbm(rng, 50) - .35) * 3, 0, 1)
    dome = np.clip((edge - 18) / 60, 0, 1) ** .7
    h = np.where(mortar, 0.0, np.where(margin, 0.5 + .06 * f2, 0.52 + .22 * dome + .3 * boss)) - .25 * pores
    h = ndimage.gaussian_filter(h, .8, mode='wrap')
    col *= (0.82 + .3 * f1)[..., None]
    col *= (0.9 + .14 * f2)[..., None]
    col[margin] *= 1.05
    st = ndimage.gaussian_filter(rng.random((N, N)), (70, 9), mode='wrap'); st = (st - st.min()) / (st.max() - st.min())
    col *= (1 - .12 * np.clip((st - .5) * 3, 0, 1))[..., None]
    col *= (1 - .28 * pores)[..., None]
    grad = np.clip(np.where(margin | mortar, 0, dome), 0, 1)
    col *= (0.96 + .08 * grad)[..., None]
    lich = smooth(rng, 3) * fbm(rng, 40)
    spots = np.clip((lich - .5) * 6, 0, 1) * .6
    col = col * (1 - spots[..., None] * .35) + spots[..., None] * hexrgb('#9a9468') * .35
    col[mortar] = hexrgb('#9c8f78') * (0.85 + .2 * f2[mortar])[..., None]
    rough = np.where(mortar, .95, np.where(margin, .72, .86)) - .08 * f2
    save('ashlar', col, h, rough, 9)


def rubble():
    """Muratura a sacco di pietre irregolari, 2 m x 2 m."""
    rng = np.random.default_rng(2)
    pts = rng.random((90, 2)) * N
    allp = np.concatenate([pts + [dx * N, dy * N] for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    ids = np.tile(np.arange(len(pts)), 9)
    tree = cKDTree(allp)
    yy, xx = np.mgrid[0:N, 0:N]
    q = np.stack([xx.ravel(), yy.ravel()], 1).astype(float)
    q += (np.stack([fbm(rng, 30).ravel(), fbm(rng, 30).ravel()], 1) - .5) * 60
    d, i = tree.query(q, k=2)
    cell = ids[i[:, 0]].reshape(N, N)
    e = (d[:, 1] - d[:, 0]).reshape(N, N)
    f = fbm(rng, 20, 5)
    stone = np.clip(e / 34, 0, 1) ** .55
    h = stone * (.75 + .25 * f)
    tones = [hexrgb(x) for x in ('#c9b892', '#b8a57f', '#a8987a', '#d1c29e', '#9e8c6c', '#bba882')]
    base = np.array([tones[rng.integers(len(tones))] * rng.uniform(.88, 1.08) for _ in range(len(pts))])
    col = base[cell] * (0.8 + .35 * fbm(rng, 10, 5))[..., None]
    joint = e < 7
    col[joint] = hexrgb('#7d6c54') * (0.8 + .3 * f[joint])[..., None]
    col *= (0.88 + .2 * stone)[..., None]
    rough = np.where(joint, .97, .85 - .1 * f)
    save('rubble', col, h, rough, 9)


def earth():
    """Terra secca con sassi ed erba rada, 4 m x 4 m."""
    rng = np.random.default_rng(3)
    f1, f2, f3 = fbm(rng, 120), fbm(rng, 30), fbm(rng, 4, 4)
    a, b, c = hexrgb('#b89d76'), hexrgb('#cdb48d'), hexrgb('#9a805c')
    col = a * (1 - f1[..., None]) + b * f1[..., None]
    col = col * (1 - .4 * np.clip(f2 - .55, 0, 1)[..., None] * 2) + c * .4 * np.clip(f2 - .55, 0, 1)[..., None] * 2
    grass = np.clip((fbm(rng, 60) - .58) * 6, 0, 1) * np.clip(streaks(rng, 4, .6) * 1.4 - .3, 0, 1)
    col = col * (1 - grass[..., None] * .55) + hexrgb('#a29b5e') * grass[..., None] * .55
    col *= (0.85 + .25 * f3)[..., None]
    h = .5 * f1 + .3 * f2 + .2 * f3
    yy, xx = np.mgrid[0:N, 0:N]
    pc = np.zeros((N, N)); ph = np.zeros((N, N))
    for _ in range(1500):
        x, y = rng.random(2) * N
        r = rng.uniform(1.5, 6) * (3 if rng.random() < .03 else 1)
        x0, x1 = int(x - r - 2), int(x + r + 3)
        y0, y1 = int(y - r - 2), int(y + r + 3)
        sx = np.arange(x0, x1) % N; sy = np.arange(y0, y1) % N
        gx, gy = np.meshgrid(np.arange(x0, x1) - x, np.arange(y0, y1) - y)
        dd = np.clip(1 - (gx ** 2 + (gy * rng.uniform(.8, 1.3)) ** 2) / r ** 2, 0, 1)
        ph[np.ix_(sy, sx)] = np.maximum(ph[np.ix_(sy, sx)], dd ** .5)
        pc[np.ix_(sy, sx)] = np.where(dd > 0, rng.uniform(-1, 1), pc[np.ix_(sy, sx)])
    stone = ph > 0
    tone = 0.78 + .32 * (pc * .5 + .5)
    peb = hexrgb('#cbbd9b')
    col[stone] = col[stone] * (1 - ph[stone, None] * .55) + peb * tone[stone, None] * ph[stone, None] * .55
    shadow = np.roll(ph, -3, 0) * (1 - ph)
    col *= (1 - .35 * np.clip(shadow, 0, 1))[..., None]
    mott = fbm(rng, 18, 4)
    col *= (0.86 + .22 * mott)[..., None]
    h = h * .7 + ph * .35
    rough = .92 - .1 * ph
    save('earth', col, h, rough, 3.5)


def mudplaster():
    """Intonaco di fango e calce delle case, 2 m x 2 m."""
    rng = np.random.default_rng(4)
    f1, f2 = fbm(rng, 80), fbm(rng, 8, 4)
    trowel = ndimage.gaussian_filter(rng.random((N, N)), (6, 28), mode='wrap')
    trowel = (trowel - trowel.min()) / (trowel.max() - trowel.min())
    cr = np.abs(fbm(rng, 50, 4) - .5)
    crack = np.clip(1 - cr / .006, 0, 1) * np.clip((fbm(rng, 90) - .6) * 5, 0, 1) * .7
    col = hexrgb('#cdb48b') * (0.82 + .26 * f1)[..., None] * (0.96 + .06 * trowel)[..., None] * (0.93 + .1 * f2)[..., None]
    col = col * (1 - crack[..., None] * .55)
    dirt = np.clip((fbm(rng, 140) - .55) * 3, 0, 1)
    col = col * (1 - dirt[..., None] * .2) + hexrgb('#8a7050') * dirt[..., None] * .2
    h = .4 * f1 + .35 * trowel + .25 * f2 - .5 * crack
    save('mudplaster', col, h, .9 - .06 * trowel, 4)


def wood():
    """Assi di legno vecchio, 2 m x 2 m, venatura orizzontale."""
    rng = np.random.default_rng(5)
    plank = 103
    yy, xx = np.mgrid[0:N, 0:N]
    row = yy // plank
    off = (rng.random(20) * N).astype(int)[row]
    grain = ndimage.gaussian_filter(rng.random((N, N)), (1.2, 60), mode='wrap')
    grain = (grain - grain.min()) / (grain.max() - grain.min())
    rings = np.sin((yy + 18 * fbm(rng, 60)) * .55 + off * .01) * .5 + .5
    tone = np.array([hexrgb(x) for x in ('#6e5034', '#5e432b', '#7a5a3a', '#654a30', '#715436')])[row % 5]
    col = tone * (0.7 + .45 * grain)[..., None] * (0.9 + .15 * rings)[..., None]
    gap = (yy % plank) < 3
    col[gap] *= .35
    gray = fbm(rng, 100)
    col = col * (1 - .35 * gray[..., None]) + hexrgb('#8a8070') * .35 * gray[..., None]
    h = .6 * grain + .2 * rings - gap * .8
    save('wood', col, h, .78 - .1 * grain, 4)


def charred():
    """Legno carbonizzato delle porte bruciate, 2 m x 2 m."""
    rng = np.random.default_rng(6)
    pts = rng.random((260, 2)) * N
    allp = np.concatenate([pts + [dx * N, dy * N] for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    yy, xx = np.mgrid[0:N, 0:N]
    q = np.stack([xx.ravel() * 1.0, yy.ravel() * 2.2], 1)
    allp2 = allp * [1, 2.2]
    d, _ = cKDTree(allp2).query(q, k=2)
    e = (d[:, 1] - d[:, 0]).reshape(N, N)
    crack = e < 5
    f = fbm(rng, 10, 5)
    col = hexrgb('#2a211b') * (0.6 + .7 * f)[..., None]
    col[crack] = hexrgb('#0c0907')
    glow = np.clip((fbm(rng, 60) - .7) * 4, 0, 1) * crack
    col += glow[..., None] * hexrgb('#6a2a10') * .4
    h = np.clip(e / 20, 0, 1) ** .6 * (.7 + .3 * f)
    save('charred', col, h, .95 - .2 * (1 - crack), 8)


if __name__ == '__main__':
    for f in (ashlar, rubble, earth, mudplaster, wood, charred):
        f()
