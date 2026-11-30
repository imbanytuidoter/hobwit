import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
d = open(src, "rb").read()
jl = struct.unpack("<I", d[12:16])[0]
j = json.loads(d[20:20 + jl])
bo = 20 + jl + 8
bin_ = d[bo:]

def view(i):
    v = j["bufferViews"][i]
    return bin_[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]], v.get("byteStride")

DT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
DIV = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}

def acc(i):
    a = j["accessors"][i]
    buf, stride = view(a["bufferView"])
    dt = np.dtype(DT[a["componentType"]])
    n = NC[a["type"]]
    off = a.get("byteOffset", 0)
    step = stride or dt.itemsize * n
    raw = np.frombuffer(buf, dtype=np.uint8)[off:off + step * a["count"]]
    raw = np.lib.stride_tricks.as_strided(np.frombuffer(raw.tobytes(), dtype=dt), shape=(a["count"], n), strides=(step, dt.itemsize)).astype(np.float64)
    if a.get("normalized"):
        raw = np.maximum(raw / DIV[a["componentType"]], -1.0)
    return raw

prim = j["meshes"][0]["primitives"][0]
node = j["nodes"][0]
pos = acc(prim["attributes"]["POSITION"]) * np.array(node.get("scale", [1, 1, 1])) + np.array(node.get("translation", [0, 0, 0]))
uv = acc(prim["attributes"]["TEXCOORD_0"])
idx = acc(prim["indices"]).astype(np.int64).reshape(-1, 3)
mat = j["materials"][prim["material"]]
tex = j["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
img_i = tex.get("source", tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
img = np.asarray(Image.open(io.BytesIO(view(j["images"][img_i]["bufferView"])[0])).convert("RGB")).astype(np.float64) / 255.0
H, W = img.shape[:2]

P = np.full((H, W, 3), np.nan)
px = uv * [W, H] - 0.5
for t in idx:
    a, b, c = px[t]
    x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
    x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W - 1), min(y1, H - 1)
    if x1 < x0 or y1 < y0:
        continue
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-12:
        continue
    l1 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / den
    l2 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / den
    l3 = 1 - l1 - l2
    ins = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
    if not ins.any():
        continue
    p = l1[..., None] * pos[t[0]] + l2[..., None] * pos[t[1]] + l3[..., None] * pos[t[2]]
    P[gy[ins], gx[ins]] = p[ins]

cov = ~np.isnan(P[..., 0])
blur = np.stack([ndimage.gaussian_filter(img[..., k] * cov, 2.0) for k in range(3)], -1)
wsum = ndimage.gaussian_filter(cov.astype(float), 2.0)[..., None]
sm = np.where(wsum > 1e-3, blur / np.maximum(wsum, 1e-3), img)

mx, mn = sm.max(-1), sm.min(-1)
v = mx
s = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0)
r, g, b = sm[..., 0], sm[..., 1], sm[..., 2]
dd = np.maximum(mx - mn, 1e-6)
h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60.0
gap = lambda a0: np.minimum(np.abs(h - a0), 360 - np.abs(h - a0))
x, y, z = P[..., 0], P[..., 1], P[..., 2]
y = np.nan_to_num(y, nan=-9)
z = np.nan_to_num(z, nan=-9)

skin = (gap(15) < 22) & (s > 0.2) & (v > 0.45)
face = (z > 0.06) & (y < 0.14) & (y > -0.02)
hat = (y > 0.11) & (gap(348) < 40) & (s > 0.18) & ~(face & skin)
coat = (y < 0.11) & (y > -0.42) & (gap(64) < 22) & (s > 0.15) & (v < 0.55)
boot = (y < -0.36) & (gap(28) < 20) & (v < 0.45) & ~coat

inner = ndimage.binary_erosion(cov, iterations=2)

def clean(m, k):
    m = m & inner
    m = ndimage.binary_closing(m, iterations=k) & cov
    m = ndimage.binary_opening(m, iterations=1)
    lab, n = ndimage.label(~m & cov)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    small = np.isin(lab, np.nonzero(sizes < 60)[0] + 1)
    m = m | small
    m = ndimage.binary_dilation(m, iterations=2, mask=cov) | m
    return m

def hsv_of(c):
    mx, mn = c.max(-1), c.min(-1)
    dd = np.maximum(mx - mn, 1e-6)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    hh = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60.0
    return hh, np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0), mx

rh, rs, rv = hsv_of(img)
rgap = lambda a0: np.minimum(np.abs(rh - a0), 360 - np.abs(rh - a0))
loose = [
    (y > 0.1) & (rgap(348) < 60) & (rs > 0.12) & ~(face & (rgap(15) < 20)),
    (y < 0.12) & (rgap(64) < 40) & (rs > 0.08) & (rv < 0.6),
    (y < -0.34) & (rgap(28) < 35) & (rv < 0.5),
]

def grow(m, l):
    for _ in range(6):
        m = m | (ndimage.binary_dilation(m) & cov & l)
    return m

masks = [grow(clean(hat, 3), loose[0]), grow(clean(coat, 4), loose[1]), grow(clean(boot, 3), loose[2])]
outimg = np.zeros((H, W, 4), np.uint8)
for k, m in enumerate(masks):
    f = ndimage.gaussian_filter(m.astype(float), 0.8)
    dist, (iy, ix) = ndimage.distance_transform_edt(~cov, return_indices=True)
    f = f[iy, ix]
    outimg[..., k] = np.clip(f * 255, 0, 255).astype(np.uint8)
outimg[..., 3] = 255
Image.fromarray(outimg, "RGBA").save(out, optimize=True)
print(W, H, "coverage", cov.mean().round(3), "hat", masks[0].mean().round(3), "coat", masks[1].mean().round(3), "boot", masks[2].mean().round(3))
