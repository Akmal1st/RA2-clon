#!/usr/bin/env python3
"""Musiqani yozadi va sintez qiladi: godot/data/sounds/music_*.ogg (stereo; ffmpeg kerak). Kuylar original, tashqi yozuv yo'q.

python3 tools/godot-music.py            — hammasi (~1 daqiqa)
python3 tools/godot-music.py menu       — faqat shu kuy (menu, a, b)

menu — bosh menyu marshi; a (4/4 marsh) va b (tez 7/8) — o'yin kuylari, har biri uch qatlam: *_calm doim (jang oldi sergakligi),
*_fight otishma boshlanganda (zarblar, bas, torli cholg'ular yugurishi), *_peak katta jangda (mis cholg'ular mavzusi, xor, karnay).
Qatlamlar uzunligi aynan bir xil; takt uzunligi snd.gd dagi BAR bilan bir xil bo'lsin. Hamma narsa aylana bo'ylab yoziladi (oxirgi notalarning dumi boshiga o'tadi), shuning uchun takror ulanishi bilinmaydi.
"""
import subprocess, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'godot/data/sounds'
LEVEL = -20.0   # hamma faylning umumiy darajasi (RMS dB); o'yindagi balandligi snd.gd da
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR


def band(x, lo, hi, soft=0.3):
    o = np.log2(np.fft.rfftfreq(len(x), 1 / SR) + 1e-9)
    with np.errstate(over='ignore'): g = 1 / (1 + np.exp(-(o - np.log2(max(lo, 1))) / soft * 2)) / (1 + np.exp((o - np.log2(hi)) / soft * 2))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def saw(f, d, bright, det=0.0, ph=0.0):
    """Arra to'lqin: garmonikalari bright (Hz) atrofida so'nadi"""
    t = T(d); y = np.zeros(len(t))
    for n in range(1, 40):
        if n * f > min(bright * 4, 15000): break
        y += np.sin(2 * np.pi * n * f * (1 + det) * t + ph * n) / n / (1 + (n * f / bright) ** 2)
    return y
def shape(d, a, r, hold=1.0):
    """Ko'tarilish a, so'nish r soniya"""
    t = T(d); return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, d - t) / r) ** 1.5 * hold

# ---------- Cholg'ular ----------
@lru_cache(None)
def pluck(m, d=1.8, bright=5200):
    """Dutor/rubob torga o'xshash: Karplus-Strong"""
    f = hz(m); P = max(8, int(round(SR / f - 0.5))); n = int(d * SR * 1.03); r = np.random.default_rng(m)
    x = band(r.standard_normal(P * 8), 60, bright)[:P]; x = x - x.mean(); x = x - np.roll(x, max(1, P // 7)) * 0.8   # chertish joyi
    y = np.zeros(n + P + 1); y[1:P + 1] = x; keep = 0.996 if m < 60 else 0.994
    for i in range(P + 1, n + P + 1, P): k = min(P, n + P + 1 - i); y[i:i + k] = keep * 0.5 * (y[i - P:i - P + k] + y[i - P - 1:i - P - 1 + k])
    y = np.interp(np.arange(int(d * SR)) * f * (P + 0.5) / SR, np.arange(n), y[1:n + 1])   # davr butun son: ohangi aniq bo'lishi uchun qayta o'qiladi
    y = y + band(y, 180, 420) * 0.5; y *= np.minimum(1, (d - T(d)) / 0.2); return y / (np.abs(y).max() + 1e-9)
def pad(m, d, bright=900):
    y = sum(saw(hz(m), d, bright, det, i) for i, det in enumerate([-0.004, 0.0, 0.0045])); return y * shape(d, min(1.2, d * 0.4), min(1.4, d * 0.4)) * (1 + 0.12 * np.sin(2 * np.pi * 0.31 * T(d) + m)) / 3
def nay(m, d, slide=0.0):
    t = T(d); vib = 1 + 0.006 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.25) / 0.4, 0, 1); f = hz(m) * 2 ** (slide / 12 * np.exp(-t / 0.045)) * vib; p = 2 * np.pi * np.cumsum(f) / SR
    breath = band(rng.standard_normal(len(t)), hz(m) * 0.9, hz(m) * 3.2); breath *= 0.10 / (np.std(breath) + 1e-9)
    return (np.sin(p) + 0.34 * np.sin(2 * p + 0.4) + 0.12 * np.sin(3 * p) + breath) * shape(d, 0.07, min(0.22, d * 0.4)) * 0.6
def bass(m, d, bright=420, k=1.6): return np.tanh((saw(hz(m), d, bright) + 0.7 * np.sin(2 * np.pi * hz(m) * T(d))) * k) * shape(d, 0.006, min(0.09, d * 0.4)) * np.exp(-T(d) / 0.9) * 0.7
def brass(m, d):
    t = T(d); lo = saw(hz(m), d, 500, 0.002) + saw(hz(m), d, 500, -0.003); hi = saw(hz(m), d, 2400, 0.002) + saw(hz(m), d, 2400, -0.003); o = np.exp(-t / 0.16)
    return np.tanh((lo * (1 - o) + hi * o) * 0.8) * shape(d, 0.02, min(0.2, d * 0.5)) * 0.6
def bell(m, d=2.5): t = T(d); f = hz(m); return sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t / (d * q)) * g for r, q, g in [(1, 0.3, 1), (2.76, 0.16, 0.5), (5.4, 0.08, 0.25), (0.5, 0.35, 0.3)]) * np.minimum(1, t / 0.003) * 0.5
def dum(v=0): t = T(0.5); return (np.sin(2 * np.pi * np.cumsum(72 + 60 * np.exp(-t / 0.018)) / SR) * np.exp(-t / 0.13) + band(rng.standard_normal(len(t)), 150, 900) * np.exp(-t / 0.012) * 1.2)
def tak(v=0): t = T(0.22); return band(rng.standard_normal(len(t)), 700, 5200) * np.exp(-t / 0.022) * 1.5 + np.sin(2 * np.pi * (395 + v * 25) * t) * np.exp(-t / 0.035) * 0.6
def jing(v=0): t = T(0.18); return band(rng.standard_normal(len(t)), 6500, 13000) * np.exp(-t / 0.04)
def kick(): t = T(0.45); return np.tanh((np.sin(2 * np.pi * np.cumsum(46 + 130 * np.exp(-t / 0.022)) / SR) * np.exp(-t / 0.14) + band(rng.standard_normal(len(t)), 1200, 5000) * np.exp(-t / 0.004)) * 1.6)
def anvil(v=0): t = T(0.9); return sum(np.sin(2 * np.pi * f * (1 + v * 0.03) * t) * np.exp(-t / q) for f, q in [(523, 0.12), (1187, 0.16), (1741, 0.1), (2630, 0.07), (3910, 0.04)]) * 0.22 + band(rng.standard_normal(len(t)), 900, 6000) * np.exp(-t / 0.02) * 0.7
def toms(m): t = T(0.7); return np.tanh((np.sin(2 * np.pi * np.cumsum(hz(m) * (1 + 0.7 * np.exp(-t / 0.03))) / SR) * np.exp(-t / 0.2) + band(rng.standard_normal(len(t)), 200, 1800) * np.exp(-t / 0.025) * 0.7) * 1.5)
def rise(d): t = T(d); x = rng.standard_normal(len(t)); k = t / d; return (band(x, 300, 1500) * (1 - k) + band(x, 1500, 7000) * k) * k ** 2.5


class Loop:
    """Aylana yozuv: chap/o'ng kanal va aks-sadoga ketadigan ulush"""
    def __init__(self, beat, beats):
        self.beat = beat; self.n = int(round(beat * beats * SR)); self.dry = np.zeros((2, self.n)); self.wet = np.zeros((2, self.n))
    def put(self, at, x, gain=1.0, pan=0.0, wet=0.2, human=0.004):
        i = int((at * self.beat + rng.normal(0, human)) * SR); idx = np.arange(i, i + len(x)) % self.n; a = (pan + 1) * np.pi / 4
        for c, g in enumerate((np.cos(a), np.sin(a))): np.add.at(self.dry[c], idx, x * gain * g) if len(x) > self.n else self._add(self.dry[c], i, x * gain * g); self._add(self.wet[c], i, x * gain * g * wet)
    def _add(self, b, i, x):
        i %= self.n; k = min(len(x), self.n - i); b[i:i + k] += x[:k]
        if k < len(x): b[:len(x) - k] += x[k:]
    def echo(self, beats, back=0.35):
        """Torlar uchun chap-o'ng aks (faqat ho'l ulushdan)"""
        d = int(beats * self.beat * SR); w = self.wet; self.dry[0] += np.roll(w[1], d) * back + np.roll(w[0], 2 * d) * back ** 2; self.dry[1] += np.roll(w[0], d) * back + np.roll(w[1], 2 * d) * back ** 2
    def done(self, room=1.0, size=2.4):
        t = T(size * 1.5); out = []
        for c in range(2):
            r = np.random.default_rng(40 + c); ir = band(r.standard_normal(len(t)), 180, 4200) * np.exp(-t / (size / 5)) * np.minimum(1, t / 0.012); ir /= np.sqrt(np.sum(ir ** 2)); full = np.zeros(self.n); full[:len(ir)] = ir
            out.append(self.dry[c] + np.fft.irfft(np.fft.rfft(self.wet[c]) * np.fft.rfft(full), self.n) * room)
        return np.array(out)


# Jang cholg'ulari
@lru_cache(None)
def horn(m, d, bright=1500):
    """Mis cholg'ular guruhi: har ijrochi biroz boshqacha, zarb boshida yorqin"""
    t = T(d); lo = sum(saw(hz(m), d, bright * 0.35, q, i * 1.7) for i, q in enumerate((-0.004, 0.0015, 0.005))); hi = sum(saw(hz(m), d, bright * 1.6, q, i * 1.7) for i, q in enumerate((-0.003, 0.004)))
    o = np.exp(-t / 0.22) * np.minimum(1, t / 0.03); return np.tanh((lo * 0.6 + hi * o * 0.7) * 0.9) * shape(d, 0.025, min(0.14, d * 0.4)) * 0.6
@lru_cache(None)
def karnay(m, d):
    """Karnay: pastdan sirpanib chiqadigan, bo'g'iq guldirak"""
    t = T(d); f = hz(m) * 2 ** (-1.5 / 12 * np.exp(-t / 0.07)) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t)); p = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(n * p) / n ** 0.75 / (1 + (n * hz(m) / 1300) ** 2) for n in range(1, 14)); return np.tanh(y * (1 + 0.25 * np.sin(2 * np.pi * 31 * t)) * 0.9) * shape(d, 0.06, min(0.3, d * 0.4)) * 0.6
@lru_cache(None)
def spic(m, d=0.2, bright=2600):
    """Torlilar guruhi, qisqa sakrama zarb"""
    t = T(d); y = sum(saw(hz(m), d, bright, q, i * 2.1) for i, q in enumerate((-0.006, -0.002, 0.003, 0.007))) / 3; r = np.random.default_rng(m)
    return (y * np.exp(-t / 0.075) + band(r.standard_normal(len(t)), 1500, 6000) * np.exp(-t / 0.012) * 0.12) * shape(d, 0.006, 0.05)
@lru_cache(None)
def choir(m, d):
    """Xor "a": arra to'lqin nutq formantlaridan o'tadi"""
    y = sum(saw(hz(m), d, 5000, q, i * 1.3) for i, q in enumerate((-0.007, -0.0025, 0.002, 0.006))); f = np.fft.rfftfreq(len(y), 1 / SR); g = sum(a * np.exp(-((f - c) / w) ** 2) for c, w, a in ((650, 160, 1), (1080, 180, 0.6), (2600, 350, 0.2))) + 0.12 * (f < 500)
    return np.fft.irfft(np.fft.rfft(y) * g, len(y)) * shape(d, min(0.18, d * 0.3), min(0.4, d * 0.4)) * 0.7
@lru_cache(None)
def chug(m, d=0.2):
    """Bo'g'iq, buzilgan past tor: kvinta bilan"""
    n = int(d * SR); x = pluck(m, 0.6, 3000)[:n] + 0.8 * pluck(m + 7, 0.6, 3000)[:n]; return band(np.tanh(x * 7), 70, 2600) * np.exp(-T(d) / 0.1) * shape(d, 0.002, 0.03)
@lru_cache(None)
def taiko(v=0): t = T(0.9); r = np.random.default_rng(50 + v); return np.tanh((np.sin(2 * np.pi * np.cumsum((58 + v * 9) * (1 + 0.9 * np.exp(-t / 0.02))) / SR) * np.exp(-t / 0.24) * 1.2 + band(r.standard_normal(len(t)), 90, 900) * np.exp(-t / 0.03) + band(r.standard_normal(len(t)), 1500, 5000) * np.exp(-t / 0.005) * 0.6) * 1.5)
@lru_cache(None)
def timp(m, d=1.4): t = T(d); return (np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m) * 1.5 * t) * np.exp(-t / 0.2) + 0.3 * np.sin(2 * np.pi * hz(m) * 1.99 * t) * np.exp(-t / 0.15)) * np.exp(-t / 0.45) * shape(d, 0.003, 0.3) + band(np.random.default_rng(m).standard_normal(len(t)), 80, 700) * np.exp(-t / 0.02) * 0.8
@lru_cache(None)
def snare(v=0): t = T(0.26); r = np.random.default_rng(60 + v); return band(r.standard_normal(len(t)), 900, 9000) * np.exp(-t / (0.055 + 0.01 * v)) * 1.1 + np.sin(2 * np.pi * np.cumsum(185 + 90 * np.exp(-t / 0.01)) / SR) * np.exp(-t / 0.045)
@lru_cache(None)
def crash(d=2.6): t = T(d); r = np.random.default_rng(70); return band(r.standard_normal(len(t)), 2800, 15000) * (np.exp(-t / 0.55) + 0.8 * np.exp(-t / 0.05)) * shape(d, 0.002, 0.5)


# ---------- Kuylar ----------
# "Temir yurish": re minor marsh, 8 takt — (zarb, nota, davomi). Menyuda ham shu mavzu
THEME = [[(0, 62, 1), (1, 62, .5), (1.5, 64, .5), (2, 65, 1.5), (3.5, 64, .5)], [(0, 62, 1), (1, 57, 1), (2, 62, 2)], [(0, 65, 1), (1, 65, .5), (1.5, 67, .5), (2, 69, 1.5), (3.5, 67, .5)], [(0, 67, 1), (1, 64, 1), (2, 60, 2)],
         [(0, 70, 1.5), (1.5, 69, .5), (2, 67, 1), (3, 70, 1)], [(0, 69, 1.5), (1.5, 67, .5), (2, 65, 1), (3, 62, 1)], [(0, 63, 1), (1, 65, .5), (1.5, 67, .5), (2, 70, 1), (3, 67, 1)], [(0, 69, 1), (1, 61, 1), (2, 64, 1), (3, 57, 1)]]
CHORDS = [(38, (50, 57, 62, 65)), (38, (50, 57, 62, 65)), (41, (53, 57, 60, 65)), (36, (52, 55, 60, 67)), (43, (50, 55, 58, 62)), (38, (50, 57, 62, 65)), (39, (51, 55, 58, 63)), (33, (49, 52, 57, 64))]
# "Qamal": lya, sharqona lad, 7/8 (3+2+2), o'lchov — nimchorak
THEME7 = [[(0, 69, 2), (2, 69, 1), (3, 70, 2), (5, 73, 2)], [(0, 74, 3), (3, 72, 2), (5, 70, 2)], [(0, 70, 2), (2, 69, 1), (3, 65, 2), (5, 70, 2)], [(0, 69, 5), (5, 64, 2)],
          [(0, 74, 2), (2, 76, 1), (3, 77, 2), (5, 74, 2)], [(0, 74, 3), (3, 70, 2), (5, 67, 2)], [(0, 70, 2), (2, 72, 1), (3, 74, 2), (5, 70, 2)], [(0, 73, 3), (3, 76, 2), (5, 69, 2)]]
CHORDS7 = [(33, (52, 57, 61, 64)), (31, (50, 55, 58, 62)), (34, (50, 53, 58, 65)), (33, (52, 57, 61, 64)), (38, (50, 57, 62, 65)), (31, (50, 55, 58, 62)), (34, (50, 53, 58, 65)), (33, (52, 57, 61, 64))]


def tremolo(L, at, m, d, gain, pan, step=0.25):
    """Dutor zarbi: uzun nota tez takrorlanadi"""
    k = 0
    while k * step < d - 0.01: L.put(at + k * step, pluck(m, 0.7), gain * (1.0 if k == 0 else 0.5 + 0.12 * (k % 2)), pan, 0.25); k += 1
def roll(L, at, d, step, f, g0, g1, pan=0.0):
    n = int(round(d / step))
    for i in range(n): L.put(at + i * step, f(i % 2), g0 + (g1 - g0) * i / max(1, n - 1), pan, 0.3)


def menu():
    # og'ir marsh: karnay chaqirig'i -> torlilar bilan mavzu -> butun orkestr
    beat = 60 / 88; L = Loop(beat, 24 * 4)
    for b in range(24):
        root, ch = CHORDS[b % 8]; at = b * 4; part = b // 8
        for i, m in enumerate(ch): L.put(at, pad(m, beat * 4.6, 600 + 200 * part), 0.13, (i - 1.5) * 0.4, 0.5)
        L.put(at, bass(root, beat * 1.8, 320, 1.2), 0.34, 0, 0.05); L.put(at + 2, bass(root, beat * 1.8, 320, 1.2), 0.26, 0, 0.05)
        L.put(at, taiko(), 0.42, 0, 0.35); L.put(at + 2, taiko(1), 0.26, 0.15, 0.35)
        for t, g in ((0, .7), (.5, .3), (.75, .35), (1, .8), (2, .7), (2.5, .3), (2.75, .35), (3, .8), (3.25, .3), (3.5, .4), (3.75, .45)): L.put(at + t, snare(int(t * 4) % 2), g * (0.10 + 0.06 * part), 0.2, 0.3)
        if part == 0:
            if b % 4 == 0: L.put(at, karnay(38, beat * 3), 0.30, -0.3, 0.6); L.put(at + 3, karnay(45, beat * 4), 0.30, -0.2, 0.6)
            for i, k in enumerate([0, 2, 1, 3, 2, 1, 3, 2]): L.put(at + i * 0.5, pluck(ch[k]), 0.22 + 0.08 * (i % 4 == 0), 0.3, 0.4)
        else:
            for i in range(8): L.put(at + i * 0.5, spic(ch[(0, 2, 1, 2)[i % 4]], 0.24), 0.17, -0.35, 0.3)
            for t, m, d in THEME[b % 8]:
                L.put(at + t, horn(m, d * beat * 0.97), 0.26, 0.15, 0.5)
                if part == 2: L.put(at + t, horn(m + 12, d * beat * 0.95, 2200), 0.10, 0.35, 0.5); L.put(at + t, horn(m - 12, d * beat * 0.97, 900), 0.20, -0.3, 0.4)
        if part == 2:
            for i, m in enumerate(ch[1:]): L.put(at, choir(m, beat * 4.1), 0.26, (i - 1) * 0.6, 0.6)
            for t in (0, 1.5, 2): L.put(at + t, timp(root + 12 * (root < 38)), 0.24, -0.1, 0.4)
        if b % 8 == 0 and part: L.put(at, crash(), 0.16, 0.2, 0.4)
        if b % 8 == 7: roll(L, at + 2, 2, 0.125, snare, 0.04, 0.22); L.put(at, rise(beat * 4), 0.07, 0, 0.4)
    L.echo(0.75, 0.25); return {'menu': L.done(1.0, 3.0)}


def a():
    beat = 60 / 118; C, F, P = (Loop(beat, 128) for _ in range(3))
    for b in range(32):
        root, ch = CHORDS[b % 8]; at = b * 4; part = b // 8; low = root + 12 * (root < 36)
        # sergak: past torlilar nabzi, uzoqdagi baraban, bo'g'iq karnay; dutor mavzuni eslatadi
        for i, m in enumerate(ch[:3]): C.put(at, pad(m, beat * 4.5, 480), 0.13, (i - 1) * 0.5, 0.45)
        for i, k in enumerate([0, 0, 7, 0, 0, 7, 0, 12]): C.put(at + i * 0.5, spic(root + 12 + k, 0.22, 1300), 0.26 + 0.10 * (i in (0, 3, 6)), -0.25, 0.25)
        C.put(at, bass(root, beat * 1.4, 260, 1.1), 0.34, 0, 0.05); C.put(at + 2.5, bass(root, beat * 0.9, 260, 1.1), 0.22, 0, 0.05)
        for t, g in ((0, .34), (2.5, .16), (3, .22)): C.put(at + t, timp(low, 1.2), g, 0.1, 0.4)
        for t, g in ((1, .6), (1.75, .25), (2, .35), (3, .6), (3.5, .3), (3.75, .35)): C.put(at + t, snare(int(t) % 2), g * 0.10, 0.4, 0.45)
        if part % 2:
            for t, m, d in THEME[b % 8]:
                if d >= 1.5: tremolo(C, at + t, m, d, 0.26, 0.3)
                else: C.put(at + t, pluck(m), 0.27, 0.3, 0.35)
        elif b % 4 == 0: C.put(at, karnay(38 if b % 8 == 0 else 43, beat * 3.4), 0.17, -0.45, 0.9)
        if b % 8 == 7: roll(C, at + 2, 2, 0.25, snare, 0.02, 0.08, 0.4)
        # otishma: og'ir zarblar, chopayotgan past tor, torlilar yugurishi
        for t in ((0, .75, 1.5, 2, 2.75, 3.5) if part % 2 else (0, 1.5, 2, 3.5)): F.put(at + t, kick(), 0.60, 0, 0.04, 0.001)
        for t in (0, 2.5): F.put(at + t, taiko(), 0.34, -0.2, 0.3)
        for t in (1, 3): F.put(at + t, snare(1), 0.52, 0.08, 0.3, 0.002)
        for t, g in ((.75, .12), (1.75, .16), (2.25, .10), (3.25, .12), (3.75, .20)): F.put(at + t, snare(), g, 0.15, 0.25, 0.002)
        for i in range(4):   # ot chopishi: nimchorak va ikki o'n oltitalik
            for t, g in ((0, 1), (.5, .7), (.75, .8)): F.put(at + i + t, chug(root + 12 * (root < 36) + (12 if i == 3 and t == .75 else 0), 0.24 if t == 0 else 0.13), 0.30 * g, 0, 0.05, 0.002)
        F.put(at, bass(low, beat * 1.9, 600, 2.2), 0.22, 0, 0.03); F.put(at + 2, bass(low, beat * 1.9, 600, 2.2), 0.20, 0, 0.03)
        for i in range(16): F.put(at + i * 0.25, spic((ch[0], ch[2], ch[1], ch[2])[i % 4] + 12 * (i % 8 == 7), 0.16), 0.15 + 0.08 * (i % 4 == 0), 0.4, 0.2, 0.003); (i % 2) and F.put(at + i * 0.25, jing(), 0.05, -0.35, 0.1, 0.002)
        if b % 4 == 3:
            for i in range(8): F.put(at + 2 + i * 0.25, toms(52 - i * 2), 0.20 + i * 0.03, -0.5 + i * 0.14, 0.3)
        # katta jang: mis cholg'ular mavzusi, xor, sandon, karnay
        for t, m, d in THEME[b % 8]:
            P.put(at + t, horn(m, d * beat * 0.95), 0.32, -0.15, 0.4); P.put(at + t, horn(m - 12, d * beat * 0.95, 1000), 0.22, 0.2, 0.3)
            if part % 2: P.put(at + t, horn(m + 12, d * beat * 0.9, 2600), 0.13, 0.4, 0.45)
        for i, m in enumerate(ch[1:]): P.put(at, choir(m + 12 * (part == 3 and i == 0), beat * 4.1), 0.24, (i - 1) * 0.7, 0.55)
        for t, d in ((0, .4), (.75, .25), (1.5, .4), (2.5, .25), (3, .6)):
            for i, m in enumerate((low, low + 7, low + 12)): P.put(at + t, horn(m, d * beat, 1100), 0.13, (i - 1) * 0.5, 0.25)
        for t in (1, 3): P.put(at + t, anvil(b % 2), 0.13, -0.3, 0.4)
        for t in (0, 1.5, 3): P.put(at + t, timp(low), 0.26, 0, 0.3)
        if b % 4 == 0: P.put(at, crash(), 0.24, 0.3 if b % 8 else -0.3, 0.3); P.put(at, karnay(38, beat * 3), 0.20, -0.5, 0.6)
        if b % 8 == 7: P.put(at, rise(beat * 4), 0.13, 0, 0.3); roll(P, at + 3, 1, 0.125, snare, 0.08, 0.30)
    C.echo(0.75, 0.25); return {'a_calm': C.done(1.0, 2.6), 'a_fight': F.done(0.7, 1.3), 'a_peak': P.done(0.9, 1.8)}


def b():
    e = 60 / 140 / 2; C, F, P = (Loop(e, 48 * 7) for _ in range(3))   # zarb — nimchorak
    for b_ in range(48):
        root, ch = CHORDS7[b_ % 8]; at = b_ * 7; part = b_ // 8; low = root + 12 * (root < 36)
        for i, m in enumerate(ch[:3]): C.put(at, pad(m, e * 7.8, 480), 0.12, (i - 1) * 0.5, 0.45)
        for i, k in enumerate([0, 0, 1, 0, 7, 0, 1]): C.put(at + i, spic(low + k, 0.18, 1300), 0.24 + 0.12 * (i in (0, 3, 5)), 0.25, 0.25)
        for t, g in ((0, .34), (3, .20)): C.put(at + t, bass(low, e * 2, 260, 1.1), g, 0, 0.05)
        for t, f, g in ((0, dum, .42), (2, tak, .09), (3, dum, .26), (4, tak, .07), (5, dum, .22), (6, tak, .13)): C.put(at + t, f(), g, -0.15, 0.3)
        if b_ % 2 == 0: C.put(at, timp(low, 1.4), 0.26, 0, 0.4)
        if part in (1, 4):
            for t, m, d in THEME7[b_ % 8]:
                if d >= 3: tremolo(C, at + t, m, d, 0.27, -0.3, 0.5)
                else: C.put(at + t, pluck(m), 0.28, -0.3, 0.35)
        if part in (2, 5):
            for t, m, d in THEME7[b_ % 8]: C.put(at + t, nay(m, d * e * 1.05, -1 if d > 1 else 0), 0.20, 0.25, 0.6)
        if part in (0, 3) and b_ % 4 == 0: C.put(at, karnay(33 + 12, e * 6.5), 0.16, 0.45, 0.9)
        # otishma
        for t in ((0, 3, 5) if part % 2 == 0 else (0, 1, 3, 5, 6)): F.put(at + t, kick(), 0.60, 0, 0.04, 0.001)
        F.put(at, taiko(), 0.34, 0.2, 0.3); F.put(at + 5, taiko(1), 0.24, -0.2, 0.3)
        for t, g in ((2, .50), (4, .22), (6, .52)): F.put(at + t, snare(1), g, 0.08, 0.3, 0.002)
        for t, g in ((2.5, .10), (4.5, .14), (6.5, .18)): F.put(at + t, snare(), g, 0.15, 0.25, 0.002)
        for i, k in enumerate([0, 0, 0, 1, 0, 7, 1]): F.put(at + i, chug(low + k, 0.2), 0.32 if i in (0, 3, 5) else 0.22, 0, 0.05, 0.002)
        F.put(at, bass(low, e * 2.8, 600, 2.2), 0.24, 0, 0.03); F.put(at + 3, bass(low, e * 3.6, 600, 2.2), 0.22, 0, 0.03)
        for i in range(14): F.put(at + i * 0.5, spic((ch[1], ch[2], ch[3], ch[2])[i % 4], 0.13), 0.13 + 0.09 * (i in (0, 6, 10)), -0.4, 0.2, 0.003); (i % 2) and F.put(at + i * 0.5, jing(), 0.06, 0.35, 0.1, 0.002)
        if b_ % 4 == 3:
            for i in range(8): F.put(at + 3 + i * 0.5, toms(52 - i * 2), 0.20 + i * 0.03, 0.5 - i * 0.14, 0.3)
        # katta jang
        for t, m, d in THEME7[b_ % 8]:
            P.put(at + t, horn(m - 12, d * e * 0.95), 0.34, 0.15, 0.4)
            if part % 2: P.put(at + t, horn(m, d * e * 0.95, 2200), 0.22, -0.25, 0.4)
        for i, m in enumerate(ch[1:]): P.put(at, choir(m, e * 7.1), 0.24, (i - 1) * 0.7, 0.55)
        for t, d in ((0, 1), (3, 1), (5, .6), (6, .8)):
            for i, m in enumerate((low, low + 7, low + 12)): P.put(at + t, horn(m, d * e, 1100), 0.14, (i - 1) * 0.5, 0.25)
        P.put(at + 5, anvil(b_ % 2), 0.14, 0.3, 0.4)
        for t in (0, 3): P.put(at + t, timp(low), 0.26, 0, 0.3)
        if b_ % 4 == 0: P.put(at, crash(), 0.22, 0.3 if b_ % 8 else -0.3, 0.3); P.put(at, karnay(45, e * 6), 0.18, 0.5, 0.6)
        if b_ % 8 == 7: P.put(at, rise(e * 7), 0.13, 0, 0.3); roll(P, at + 5, 2, 0.25, snare, 0.08, 0.30)
    C.echo(1, 0.25); return {'b_calm': C.done(1.0, 2.6), 'b_fight': F.done(0.7, 1.3), 'b_peak': P.done(0.9, 1.8)}


def make(song):
    global rng
    rng = np.random.default_rng(zlib.crc32(song.encode())); log = []
    for name, x in globals()[song]().items():
        x = np.array([np.fft.irfft(np.fft.rfft(c) * (np.fft.rfftfreq(len(c), 1 / SR) > 28), len(c)) for c in x]); x *= 10 ** (LEVEL / 20) / np.sqrt(np.mean(x ** 2)); k = 0.6; q = np.abs(x)
        x = np.where(q > k, np.sign(x) * (k + 0.35 * np.tanh((q - k) / 0.35)), x)   # cho'qqilar yumshoq cheklanadi
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '4', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', str(OUT / f'music_{name}.ogg')], input=(x.T * 32767).astype('<i2').tobytes(), check=True)
        jump = np.abs(x[:, 0] - x[:, -1]).max(); step = np.abs(np.diff(x)).max()
        log.append(f'{name}: {x.shape[1] / SR:.2f} s ({x.shape[1]} nuqta), cho\'qqi {np.abs(x).max():.2f}, ulanish sakrashi {jump:.3f} (ichidagi eng kattasi {step:.3f})')
    return log


if __name__ == '__main__':
    with ProcessPoolExecutor(3) as pool:
        for log in pool.map(make, sys.argv[1:] or ['menu', 'a', 'b']): print('\n'.join(log), flush=True)
