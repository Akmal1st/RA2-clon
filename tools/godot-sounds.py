#!/usr/bin/env python3
"""Ovoz effektlarini sintez qiladi: godot/data/sounds/*.wav (44.1 kHz, mono). Tashqi yozuv ishlatilmaydi.

python3 tools/godot-sounds.py            — hammasi
python3 tools/godot-sounds.py mg boom    — faqat shular

Bir ovozning bir necha varianti bor (mg.wav, mg_2.wav, ...): soni godot/scripts/snd.gd dagi SOUNDS bilan bir xil bo'lsin.
Balandlik quloq sezgirligi bo'yicha (A-egri) LEVEL dagi qiymatga keltiriladi. Musiqa — godot-music.py da.
"""
import sys, wave, zlib
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'godot/data/sounds'
rng = np.random.default_rng(1)


def T(d): return np.arange(int(d * SR)) / SR
def env(d, decay, attack=0.002, hold=0.0):
    t = T(d); return np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - attack - hold) / decay)
def sweep(d, f0, f1, tau=None, shape='sin', vib=0.0):
    """f0 dan f1 ga tushadigan (ko'tariladigan) ton; tau — qancha vaqtda"""
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t / (tau or d / 3)); f = f * (1 + vib * np.sin(2 * np.pi * 27 * t)); p = np.cumsum(f) / SR
    if shape == 'sin': return np.sin(2 * np.pi * p)
    # arra va kvadrat: garmonikalar yig'indisi (chegaradan oshmasin, aks holda shovqin beradi)
    y = np.zeros_like(t); top = max(f0, f1)
    for n in range(1, 24, 1 if shape == 'saw' else 2):
        if n * top > SR * 0.45: break
        y += np.sin(2 * np.pi * n * p) / n
    return y * 0.6
def band(x, lo, hi, soft=0.35):
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; o = np.log2(f)
    g = 1 / (1 + np.exp(-(o - np.log2(max(lo, 1))) / soft * 2)) / (1 + np.exp((o - np.log2(hi)) / soft * 2))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def noise(d, lo=20, hi=20000): x = band(rng.standard_normal(int(d * SR)), lo, hi); return x / (np.std(x) + 1e-9) * 0.35
def dark(d, tops, tau):
    """Vaqt o'tgan sari bo'g'iqlashadigan shovqin: tops — yuqori chegaralar, tau — har biri qancha turadi"""
    t = T(d); src = rng.standard_normal(len(t)); y = np.zeros(len(t)); pos = np.minimum(t / tau, len(tops) - 1)
    for i, hi in enumerate(tops): x = band(src, 25, hi); y += x / (np.std(x) + 1e-9) * 0.35 * np.clip(1 - np.abs(pos - i), 0, 1)
    return y
def mix(d, *parts):
    y = np.zeros(int(d * SR))
    for at, gain, x in parts: i = int(at * SR); n = min(len(x), len(y) - i); y[i:i + n] += x[:n] * gain
    return y
def drive(x, k): return np.tanh(x * k) / np.tanh(k)
def room(x, d=0.35, wet=0.25, hi=3500):
    """Ochiq maydon aks-sadosi"""
    t = T(d); ir = band(rng.standard_normal(len(t)), 120, hi) * np.exp(-t / (d / 4)); ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    n = len(x) + len(ir); return np.concatenate([x, np.zeros(len(ir))]) + np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n) * wet
def metal(d, base, decay, n=6):
    t = T(d); y = np.zeros(len(t))
    for i in range(n): f = base * (1 + i * 1.37 + rng.random() * 0.4); y += np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t / (decay / (1 + i * 0.5))) / (1 + i * 0.6)
    return y * 0.4
def crumbs(d, n, lo, hi, late=0.6):
    """Sochilayotgan parchalar: tasodifiy mayda taqillashlar"""
    y = np.zeros(int(d * SR))
    for _ in range(n):
        at = rng.random() ** 1.5 * d * late + 0.05; k = 0.02 + rng.random() * 0.05; x = noise(k * 3, lo, hi) * env(k * 3, k, 0.001); i = int(at * SR); m = min(len(x), len(y) - i)
        if m > 0: y[i:i + m] += x[:m] * (1 - at / d) * (0.4 + rng.random())
    return y
def note(f, d, decay, bright=0.35): t = T(d); return (np.sin(2 * np.pi * f * t) + bright * np.sin(4 * np.pi * f * t) * np.exp(-t / decay * 2) + bright * 0.4 * np.sin(6 * np.pi * f * t) * np.exp(-t / decay * 4)) * env(d, decay, 0.004)

def slap(x, *echo):
    """Ochiq joydagi otish: bo'g'iq qaytgan aks-sadolar (kechikish s, kuchi, yuqori chegara)"""
    n = len(x) + int((max(e[0] for e in echo) + 0.05) * SR); y = np.zeros(n); y[:len(x)] = x
    for at, g, hi in echo: i = int(at * SR); q = band(x, 60, hi); y[i:i + len(x)] += q[:n - i] * g
    return y
def fade(d, up, down): t = T(d); return np.minimum(1, t / up) * np.minimum(1, (d - t) / down)
def line(d, *pts):
    """Siniq chiziq: (vaqt, qiymat) nuqtalari"""
    return np.interp(T(d), [q[0] for q in pts], [q[1] for q in pts])
def motor(d, f, tone=75, rough=0.5):
    """Ichki yonuv dvigateli: har bir portlash — bo'g'iq zarba; f — soniyadagi zarbalar (egri chiziq)"""
    n = int(d * SR); p = np.cumsum(f) / SR; at = np.nonzero(np.diff(np.floor(p), prepend=-1) > 0)[0]; imp = np.zeros(n)
    imp[at] = 0.75 + 0.5 * rng.random(len(at)); imp[at[1::2]] *= 0.75
    t = T(0.07); ir = sum(np.sin(2 * np.pi * tone * m * t) * np.exp(-t / tau) * g for m, tau, g in ((1, 0.022, 1), (2.1, 0.012, 0.7), (4.7, 0.006, 0.5))) + noise(0.07, 200, 3500) * np.exp(-t / 0.006) * rough
    return drive(np.fft.irfft(np.fft.rfft(imp, n + len(t)) * np.fft.rfft(ir, n + len(t)), n + len(t))[:n], 1.3)
def servo(d, f0, f1, n=1):
    """Elektr yuritma: tezlashadi va to'xtaydi (n marta)"""
    t = T(d); u = (t / d * n) % 1; v = np.minimum(1, np.minimum(u / 0.2, (1 - u) / 0.25)); p = np.cumsum(f0 + (f1 - f0) * v) / SR
    return (np.sin(2 * np.pi * p) + 0.5 * np.sin(4 * np.pi * p + 1) + 0.35 * np.sin(2 * np.pi * p * 5.3)) * v ** 0.6 * 0.4
def turbine(d, f, air=1.0): p = np.cumsum(f) / SR; return (np.sin(2 * np.pi * p) + 0.5 * np.sin(2 * np.pi * p * 1.51) + 0.3 * np.sin(2 * np.pi * p * 2.02)) * 0.3 + noise(d, 400, 6000) * air
def clank(d, base, k=0.05): return mix(d, (0, 0.8, metal(d, base, k)), (0, 0.6, noise(0.03, 800, 6000) * env(0.03, 0.006, 0.0004)), (0, 0.6, sweep(min(d, 0.12), base * 0.5, base * 0.2, 0.02) * env(min(d, 0.12), 0.025)))
def thump(d, f0, f1, k): return sweep(d, f0, f1, k / 3) * env(d, k, 0.002)
def step(p=1.0): return mix(0.16, (0, 1.0, thump(0.15, 130 * p, 55, 0.03)), (0, 0.4, clank(0.12, 900 * p, 0.02)), (0, 0.5, noise(0.06, 150, 1800) * env(0.06, 0.015, 0.001)))
def tick(f=2500): return mix(0.03, (0, 1.0, noise(0.03, f * 0.6, f * 3) * env(0.03, 0.003, 0.0003)), (0, 0.5, sweep(0.03, f * 0.5, f * 0.3) * env(0.03, 0.006)))
def coin(f): return note(f, 0.3, 0.07, 0.2) + 0.5 * note(f * 2.76, 0.3, 0.035, 0) + 0.25 * note(f * 5.4, 0.3, 0.015, 0)


# ---------- Qurollar: ovozi otish tezligi va o'qiga mos ----------
def crack(p, body, tail): return drive(mix(tail, (0, 1.2, noise(0.015, 1800, 15000) * env(0.015, 0.003, 0.0002)), (0, 0.9, dark(tail, [7000, 2400, 900], 0.018) * env(tail, body, 0.0004)), (0, 0.9, thump(tail, 280 * p, 80 * p, body))), 2.6)
def mg(v): p = 1 + (v - 2) * 0.06; return slap(mix(0.2, (0, 1.0, crack(p, 0.026, 0.14)), (0.05, 0.14, clank(0.1, 2300 * p, 0.015))), (0.09, 0.22, 1800), (0.17, 0.12, 1000))
def burst(v): p = 1 + (v - 1) * 0.07; return slap(mix(0.3, *[(i * 0.062, 0.8 + 0.2 * (i == 0), crack(p * 1.25, 0.014, 0.08)) for i in range(3)]), (0.1, 0.18, 1800))
def mini(v):
    # aylanuvchi stvollar: 0.2-0.3 s da bir otadi, shuning uchun har ovozda uch o'q, ketma-ket kelganda uzluksiz bo'ladi
    p = 1 + (v - 2) * 0.05; return slap(mix(0.32, *[(i * 0.072, 1.0, crack(p, 0.013, 0.07)) for i in range(3)], (0, 0.22, servo(0.3, 500, 640) * fade(0.3, 0.03, 0.1))), (0.08, 0.15, 1600))
def hush(v): return mix(0.22, (0, 0.8, noise(0.12, 500, 3800) * env(0.12, 0.022, 0.001)), (0, 0.6, thump(0.12, 210, 90, 0.02)), (0.05, 0.35, clank(0.12, 2600 + v * 150, 0.014)), (0.085, 0.25, tick(2200)))
def sniper(v):
    # qarsak, uzoqqa dumalagan aks-sado, so'ng zatvor
    x = slap(drive(mix(0.45, (0, 1.5, noise(0.02, 2500, 17000) * env(0.02, 0.004, 0.0002)), (0, 1.0, dark(0.45, [8000, 2600, 900, 400], 0.04) * env(0.45, 0.06, 0.0004)), (0, 1.1, thump(0.4, 300, 55, 0.07))), 3), (0.13, 0.35, 1700), (0.29, 0.25, 1000), (0.5, 0.15, 650))
    return mix(1.25, (0, 1.0, x), (0.72, 0.10, clank(0.1, 1700 + v * 90, 0.02)), (0.86, 0.13, clank(0.12, 1250 + v * 90, 0.025)))
def gun(p, k, d): return drive(mix(d, (0, 1.2, noise(0.03, 800, 9000) * env(0.03, 0.006, 0.0003)), (0, 1.0, dark(d, [3500 * p, 1200 * p, 480, 240], 0.05) * env(d, k, 0.001)), (0, 1.5, thump(d, 180 * p, 42 * p, k * 1.3))), 2.6)
def shell(v): p = 1 + (v - 2) * 0.08; return mix(0.95, (0, 1.0, slap(gun(p, 0.08, 0.45), (0.14, 0.3, 1100), (0.3, 0.16, 600))), (0.42, 0.12, clank(0.25, 640 * p, 0.05)))
def twin(v): p = 0.9 + (v - 1) * 0.06; return slap(mix(0.7, (0, 1.0, gun(p, 0.085, 0.45)), (0.09, 1.0, gun(p * 0.93, 0.095, 0.5))), (0.17, 0.3, 950), (0.36, 0.17, 550))
def cannon(v): p = 0.75 + (v - 1) * 0.07; return mix(1.5, (0, 1.0, slap(gun(p, 0.15, 0.9), (0.19, 0.35, 850), (0.42, 0.22, 480))), (0.75, 0.10, clank(0.35, 430 * p, 0.08)))
def arty(v):
    # gaubitsa: og'ir zarba, uzoqlashayotgan snaryad hushtagi
    p = 1 + (v - 2) * 0.07; fly = (sweep(1.0, 1500 * p, 520, 0.5) * 0.4 + noise(1.0, 700, 2200) * 0.6) * fade(1.0, 0.1, 0.7)
    return mix(1.6, (0, 1.0, slap(gun(0.62 * p, 0.17, 0.9), (0.24, 0.32, 700), (0.5, 0.2, 400))), (0.16, 0.09, fly))
def quake(v): t = T(1.1); return room(mix(1.1, (0, 1.3, drive(thump(1.1, 90, 24, 0.3), 2)), (0, 0.7, clank(0.4, 150, 0.12)), (0.08, 0.9, band(rng.standard_normal(len(t)), 25, 130) * 0.9 * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t)) * env(1.1, 0.35, 0.08)), (0.15, 0.25, crumbs(0.9, 25, 300, 2500))), 0.4, 0.2, 900)
def whoosh(d, peak, tail):
    t = T(d); a = np.minimum(1, t / 0.025) * np.exp(-np.maximum(0, t - peak) / tail); return mix(d, (0, 1.1, noise(0.05, 400, 5000) * env(0.05, 0.014, 0.0005)), (0, 1.0, dark(d, [2500, 6500, 4500, 2200, 900], d / 5) * a), (0, 0.7, noise(d, 60, 260) * a))
def rocket(v): return room(whoosh(0.8 + v * 0.05, 0.1, 0.2), 0.4, 0.2, 2600)
def salvo(v): return whoosh(0.38, 0.05, 0.08) + 0.12 * sweep(0.38, 900 + v * 120, 2100, 0.2) * env(0.38, 0.08, 0.02)
def torpedo(v): return mix(1.0, (0, 0.9, noise(0.12, 300, 2500) * env(0.12, 0.03, 0.002)), (0.05, 1.0, dark(0.8, [600, 2600, 1500, 500], 0.12) * env(0.8, 0.2, 0.03)), (0.1, 0.5, motor(0.8, line(0.8, (0, 60), (0.8, 95)), 110) * fade(0.8, 0.1, 0.5)), *[(0.12 + rng.random() * 0.6, 0.22, sweep(0.08, 350 + rng.random() * 350, 1100, 0.05) * env(0.08, 0.02)) for _ in range(12)])
def nade(v): return mix(0.4, (0, 1.0, thump(0.25, 340 + v * 25, 105, 0.045)), (0, 0.8, noise(0.2, 200, 1800) * env(0.2, 0.028, 0.001)), (0.13, 0.2, clank(0.15, 1300, 0.02)), (0.21, 0.18, tick(1900)))
def laser(v):
    # nur yonib turgan 0.35 s davomida g'uvillaydi
    p = 1 + (v - 1) * 0.07; d = 0.55; t = T(d); hum = (sweep(d, 620 * p, 420 * p, shape='saw') + sweep(d, 627 * p, 424 * p, shape='saw')) * (0.75 + 0.25 * np.sin(2 * np.pi * 60 * t)) * np.minimum(1, t / 0.01) * np.exp(-np.maximum(0, t - 0.25) / 0.06)
    return room(mix(d, (0, 0.5, sweep(0.12, 4200, 900, 0.03) * env(0.12, 0.03)), (0, 0.7, hum), (0, 0.35, noise(d, 3000, 11000) * env(d, 0.08, 0.004, 0.18))), 0.3, 0.2, 5000)
def zap(v):
    t = T(0.3); arc = (rng.random(len(t) // 300 + 1) > 0.45).repeat(300)[:len(t)]
    return mix(0.3, (0, 1.0, noise(0.3, 1500, 11000) * arc * env(0.3, 0.07, 0.001)), (0, 0.5, sweep(0.3, 120 + v * 12, 100, shape='sq') * env(0.3, 0.08)), (0, 0.5, noise(0.012, 2000, 14000) * env(0.012, 0.004, 0.0002)))
def rail(v): return mix(1.3, (0, 0.25, sweep(0.12, 400, 3200, 0.08) * fade(0.12, 0.08, 0.005)), (0.11, 1.0, slap(drive(mix(0.7, (0, 1.6, noise(0.02, 2500, 16000) * env(0.02, 0.004, 0.0002)), (0, 1.3, thump(0.7, 210, 36, 0.13)), (0, 0.7, noise(0.5, 1500, 9000) * env(0.5, 0.05, 0.0005))), 2.6), (0.16, 0.28, 1300), (0.34, 0.16, 700))), (0.13, 0.12, sweep(1.0, 1350 + v * 70, 1220) * env(1.0, 0.25, 0.01)))
def cryo(v): return mix(0.5, (0, 1.0, noise(0.5, 3000, 12000) * fade(0.5, 0.05, 0.3)), (0, 0.3, noise(0.5, 500, 1400) * fade(0.5, 0.08, 0.35)), *[(0.05 + rng.random() * 0.35, 0.16, note(2600 + rng.random() * 3200, 0.08, 0.015, 0)) for _ in range(9)])
def flame(v): d = 0.55; t = T(d); u = np.clip(0.75 + band(rng.standard_normal(len(t)), 7, 35) * 5, 0.25, 1.5); return mix(d, (0, 1.0, noise(d, 90, 1300) * u * fade(d, 0.06, 0.3)), (0, 0.4, noise(d, 1300, 5000) * u[::-1] * fade(d, 0.04, 0.35)), (0, 0.5, noise(d, 40, 130) * fade(d, 0.08, 0.3)))
def bomb(v): return mix(0.6, (0, 0.35, clank(0.1, 700, 0.03)), (0.03, 0.6, sweep(0.5, 1900, 650, 0.4) * fade(0.5, 0.05, 0.1)), (0.03, 0.4, noise(0.5, 700, 2600) * fade(0.5, 0.2, 0.08)))
def pulse(v): d = 0.9; return room(mix(d, (0, 1.0, sweep(d, 45, 180, 0.4) * fade(d, 0.1, 0.3)), (0, 0.4, dark(d, [400, 1500, 3000, 900], 0.2) * fade(d, 0.3, 0.3)), (0.45, 0.8, thump(0.45, 140, 40, 0.12))), 0.5, 0.3, 2000)

# ---------- Zarba va portlash ----------
def hit(v): return mix(0.6, (0, 1.0, drive(mix(0.3, (0, 1.2, noise(0.02, 1200, 10000) * env(0.02, 0.004, 0.0003)), (0, 0.8, dark(0.3, [3200, 1200, 450], 0.03) * env(0.3, 0.045, 0.001)), (0, 0.9, thump(0.3, 190, 65, 0.05))), 2.4)), (0.004, 1.0, metal(0.55, 480 + v * 130, 0.11)))
def dirt(v): return mix(0.7, (0, 1.0, drive(mix(0.4, (0, 0.6, noise(0.02, 500, 4000) * env(0.02, 0.006, 0.0005)), (0, 1.2, dark(0.4, [1500, 700, 300], 0.05) * env(0.4, 0.07, 0.002)), (0, 1.0, thump(0.4, 120 + v * 8, 45, 0.07))), 2)), (0.06, 0.5, crumbs(0.6, 26, 500, 3500)))
def blast(p, k, d): return drive(mix(d, (0, 1.2, noise(0.04, 500, 9000) * env(0.04, 0.009, 0.0004)), (0, 1.3, dark(d, [3200, 1200, 520, 260, 140], k * 0.45) * env(d, k, 0.002)), (0, 1.5, thump(d, 125 * p, 30 * p, k * 1.1))), 2.6)
def boom(v): p = 1 + (v - 2) * 0.1; return mix(1.7, (0, 1.0, slap(blast(p, 0.22, 1.2), (0.22, 0.25, 700), (0.45, 0.14, 400))), (0.12, 0.3, crumbs(1.2, 30, 500, 4000)))
def wreck(v): p = 0.92 + (v - 1) * 0.1; return mix(2.0, (0, 1.0, slap(blast(p, 0.26, 1.3), (0.25, 0.22, 600))), (0.02, 0.35, metal(1.0, 230 * p, 0.2)), *[(0.35 + i * 0.17 + rng.random() * 0.1, 0.3 - i * 0.05, clank(0.3, 500 + rng.random() * 700, 0.06)) for i in range(5)], (0.3, 0.3, noise(1.5, 200, 1500) * env(1.5, 0.4, 0.3)))
def bigboom(v):
    # bino: portlash, so'ng qavatlar qulashi va parchalar yog'ilishi
    return mix(3.0, (0, 1.0, slap(blast(0.75, 0.4, 2.0), (0.3, 0.25, 500))), (0.25, 0.8, dark(2.2, [1400, 600, 260], 0.5) * fade(2.2, 0.35, 1.3)), *[(0.3 + i * 0.22, 0.7, thump(0.4, 100 - i * 8, 32, 0.09)) for i in range(4 + v)], (0.3, 0.7, crumbs(2.5, 110, 250, 3500, 0.85)), (0.5, 0.15, metal(1.2, 180, 0.3)))
def crumble(v): return mix(1.1, (0, 1.0, drive(mix(0.4, (0, 1.0, noise(0.03, 500, 6000) * env(0.03, 0.008, 0.0004)), (0, 1.0, thump(0.4, 150, 55, 0.07))), 2)), (0.03, 1.0, crumbs(1.0, 45, 300, 3000)), *[(0.1 + rng.random() * 0.5, 0.4, thump(0.12, 200 + rng.random() * 150, 90, 0.02)) for _ in range(6)])
def nuke(v):
    d = 4.2; t = T(d); roll = 0.75 + 0.25 * np.sin(2 * np.pi * 5.5 * t + np.sin(t * 9))
    return drive(mix(d, (0, 1.4, noise(0.08, 300, 9000) * env(0.08, 0.03, 0.0005)), (0, 1.4, dark(d, [3500, 1100, 480, 230, 130, 90], 0.4) * env(d, 0.95, 0.004) * roll), (0, 1.7, thump(d, 85, 22, 0.9)), (0.4, 1.0, dark(3.4, [900, 300, 140], 0.6) * env(3.4, 0.8, 0.2)), (0.6, 0.35, crumbs(3.4, 80, 150, 1800, 0.8))), 2.6)
def splash(v): return mix(1.1, (0, 0.9, thump(0.3, 190, 55, 0.06)), (0.01, 1.0, dark(0.6, [1200, 5000, 7000, 4000], 0.1) * env(0.6, 0.13, 0.03)), (0.35, 0.5, dark(0.7, [6000, 4500, 2500], 0.2) * env(0.7, 0.15, 0.08)), *[(0.3 + rng.random() * 0.6, 0.16, sweep(0.07, 600 + rng.random() * 900, 1900, 0.04) * env(0.07, 0.02)) for _ in range(12)])
def crash(v):
    # qulash 0.8 s (Combat.kill dagi fall): pasayuvchi motor uvillashi, so'ng yerga urilish
    fall = mix(0.85, (0, 0.9, dark(0.4, [2500, 900, 400], 0.1) * env(0.4, 0.09, 0.001)), (0, 0.6, (sweep(0.85, 1000, 260, 0.6, 'saw', 0.03) + sweep(0.85, 1013, 250, 0.6, 'saw')) * 0.5 * fade(0.85, 0.15, 0.03)), (0, 0.5, noise(0.85, 500, 3000) * line(0.85, (0, 0), (0.8, 1), (0.85, 0))))
    b = wreck(v); return mix(0.8 + len(b) / SR, (0, 0.45, fall), (0.8, 1.0, b))
def botdie(v): return mix(1.0, (0, 0.8, zap(v)), (0.02, 0.45, sweep(0.45, 900 + v * 80, 60, 0.15, 'saw', 0.05) * env(0.45, 0.16)), (0.36, 0.9, step(0.8)), (0.36, 0.5, clank(0.4, 420 + v * 50, 0.08)), (0.5, 0.35, clank(0.3, 700 + v * 60, 0.05)), (0.62, 0.2, clank(0.25, 950, 0.04)))
def timber(v): return mix(1.5, *[(at, g, noise(0.05, 700, 5000) * env(0.05, 0.007, 0.0004) + 0.7 * thump(0.05, 420, 220, 0.01)) for at, g in ((0, 0.9), (0.07, 0.5), (0.19, 0.7), (0.3, 0.6), (0.36, 1.0))], (0.25, 0.4, sweep(0.4, 260, 130 + v * 15, 0.2, 'saw', 0.08) * fade(0.4, 0.1, 0.2)), (0.45, 0.6, noise(0.45, 1500, 7000) * fade(0.45, 0.3, 0.1)), (0.72, 1.2, thump(0.5, 110, 42, 0.1)), (0.72, 0.8, noise(0.6, 600, 5000) * env(0.6, 0.11, 0.004)))
def ram(v): return mix(0.9, (0, 1.2, thump(0.4, 130, 45, 0.09)), (0, 0.9, clank(0.7, 260, 0.14)), (0.03, 0.6, noise(0.35, 700, 5000) * (rng.random(int(0.35 * SR) // 250 + 1) > 0.4).repeat(250)[:int(0.35 * SR)] * env(0.35, 0.09, 0.002)), (0.12, 0.4, clank(0.5, 430, 0.09)))

# ---------- Superqurol ----------
def orbital(v):   # 2.2 s: sun'iy yo'ldosh quvvat yig'adi, so'ng nur tushadi
    d = 2.2; return mix(d, (0, 0.4, note(1319, 0.2, 0.05)), (0.25, 0.4, note(1319, 0.2, 0.05)), (0, 0.6, sweep(d, 90, 900, 1.6, 'saw', 0.01) * line(d, (0, 0), (2.0, 1), (2.2, 0.2))), (0.4, 0.5, noise(1.8, 2000, 9000) * line(1.8, (0, 0), (1.6, 1), (1.8, 0))))
def launch(v):   # 3.5 s: start gumburlashi, uzoqlashish, tushayotgan hushtak
    d = 3.5; return mix(d, (0, 0.6, clank(0.4, 240, 0.1)), (0.1, 1.0, dark(2.4, [900, 3000, 5000, 2200, 700], 0.45) * fade(2.4, 0.15, 1.7)), (0.1, 1.0, noise(2.4, 30, 160) * fade(2.4, 0.2, 1.6)), (2.0, 0.35, sweep(1.45, 2300, 500, 0.9) * line(1.45, (0, 0), (1.3, 1), (1.45, 0))), (2.0, 0.4, noise(1.45, 600, 2500) * line(1.45, (0, 0), (1.35, 1), (1.45, 0))))
def armed(v): return room(mix(1.7, *[(i * 0.5, 0.6, (sweep(0.45, 440, 880, 0.3, 'sq')) * fade(0.45, 0.05, 0.1)) for i in range(3)], (0, 0.6, clank(0.4, 200, 0.12))), 0.5, 0.25, 3000)

# ---------- Baza ishlari ----------
def ratchet(n, f, gap): return mix(n * gap + 0.05, *[(i * gap, 0.8 + 0.2 * (i % 2), tick(f * (1 + 0.04 * (i % 3)))) for i in range(n)])
def build(v):
    # bino 1.5 s da ko'tariladi: poydevor tushadi, bolg'a, gaykaburagich, payvand, oxirida qulflanish
    weld = noise(0.4, 2500, 11000) * (rng.random(int(0.4 * SR) // 400 + 1) > 0.35).repeat(400)[:int(0.4 * SR)] * fade(0.4, 0.02, 0.1)
    return mix(1.75, (0, 1.3, thump(0.5, 115, 38, 0.12)), (0, 0.8, noise(0.3, 150, 1500) * env(0.3, 0.05, 0.002)), *[(at, 0.55, clank(0.25, f, 0.05)) for at, f in ((0.3, 620), (0.47, 590), (0.64, 640))], (0.75, 0.55, servo(0.35, 180, 420) + ratchet(7, 1500, 0.045)[:int(0.35 * SR)] * 0.6), (0.95, 0.35, weld), (1.45, 0.9, clank(0.3, 330, 0.09)), (1.45, 0.7, thump(0.25, 110, 50, 0.05)))
def wall(v): return mix(0.6, *[(at, g, mix(0.25, (0, 1.0, thump(0.2, 170 * p, 65, 0.035)), (0, 0.8, noise(0.12, 300, 2600) * env(0.12, 0.02, 0.001)), (0.03, 0.3, noise(0.2, 1500, 5000) * env(0.2, 0.04, 0.02)))) for at, g, p in ((0, 1.0, 1), (0.14, 0.8, 1.15), (0.27, 0.9, 0.92))])
def deploy(v):
    # köchma shtab yoyiladi: bug', gidravlika, plitalar joyiga tushadi
    return mix(1.8, (0, 0.7, noise(0.35, 2000, 9000) * env(0.35, 0.1, 0.01)), (0.1, 0.8, servo(0.9, 90, 260)), (0.1, 0.4, noise(0.9, 300, 1500) * fade(0.9, 0.1, 0.3)), (0.55, 0.7, clank(0.4, 380, 0.08)), (0.85, 0.8, clank(0.4, 320, 0.09)), (1.15, 1.3, thump(0.5, 105, 36, 0.12)), (1.15, 0.9, clank(0.5, 240, 0.13)), (1.2, 0.5, noise(0.45, 1800, 8000) * env(0.45, 0.12, 0.01)))
def bridge(v): return mix(1.3, *[(i * 0.17, 0.8, mix(0.15, (0, 1.0, thump(0.12, 420 + 40 * (i % 2), 230, 0.018)), (0, 0.5, noise(0.04, 900, 5000) * env(0.04, 0.006, 0.0004)))) for i in range(5)], (0.9, 1.0, thump(0.3, 160, 70, 0.06)), (0.9, 0.5, noise(0.3, 300, 1800) * env(0.3, 0.06, 0.003)))
def repair(v): return mix(0.75, (0, 0.8, ratchet(6, 1700, 0.05)), (0.36, 0.8, ratchet(5, 1900, 0.045)), (0.6, 0.6, clank(0.15, 1400, 0.03)))
def sell(v):
    # bino yig'ishtirib olinadi, keyin tangalar
    return mix(1.3, (0, 0.6, servo(0.4, 380, 120)), (0.05, 0.6, clank(0.3, 420, 0.06)), (0.2, 0.6, clank(0.3, 340, 0.06)), (0.3, 1.0, thump(0.3, 120, 50, 0.06)), (0.3, 0.5, crumbs(0.4, 14, 400, 3000)), *[(0.6 + i * 0.085, 0.4, coin(f)) for i, f in enumerate([2100, 2500, 2250, 2800])])
def cash(v): return mix(0.45, (0, 0.6, coin(2300)), (0.07, 0.8, coin(2750)))
def unload(v): return mix(0.3, (0, 1.0, crumbs(0.3, 16, 700 + v * 100, 5000, 0.9)), (0, 0.35, noise(0.3, 250, 1800) * fade(0.3, 0.03, 0.2)), (rng.random() * 0.1, 0.3, thump(0.08, 260 + v * 30, 130, 0.02)))
def capture(v):
    # eshik buzib kiriladi: raqamli kod terish, qulf ochilishi, yangi bayroq signali
    return mix(1.15, *[(i * 0.06, 0.35, note(f, 0.07, 0.018, 0.8)) for i, f in enumerate([1480, 1109, 1760, 1319, 1976, 1175])], (0.42, 0.8, clank(0.25, 520, 0.05)), (0.46, 0.7, servo(0.25, 160, 380)), (0.72, 0.5, note(784, 0.4, 0.11)), (0.82, 0.55, note(1175, 0.33, 0.12)))
def enter(v): return mix(0.75, (0, 0.6, servo(0.2, 200, 420)), (0.12, 0.7, step(1.1)), (0.28, 0.7, step(1.0)), (0.48, 0.9, clank(0.25, 360, 0.06)), (0.48, 0.8, thump(0.2, 140, 60, 0.04)))
def leave(v): return mix(0.75, (0, 0.7, clank(0.2, 460, 0.04)), (0.03, 0.6, servo(0.2, 420, 200)), (0.25, 0.8, step(1.0)), (0.4, 0.8, step(1.1)), (0.55, 0.7, step(1.05)))
def takeoff(v): d = 1.5; return mix(d, (0, 0.8, turbine(d, line(d, (0, 350), (0.9, 1500), (1.5, 1700)), 0.9) * line(d, (0, 0.05), (0.7, 1), (1.5, 0))), (0, 0.5, noise(d, 60, 400) * line(d, (0, 0), (0.6, 1), (1.5, 0))))
def land(v): d = 1.2; return mix(d + 0.2, (0, 0.6, turbine(d, line(d, (0, 1300), (1.2, 300)), 0.8) * line(d, (0, 0.8), (0.5, 0.7), (1.2, 0))), (0.45, 0.5, sweep(0.12, 1500, 900) * env(0.12, 0.03) + noise(0.12, 1500, 6000) * env(0.12, 0.03)), (0.47, 0.8, thump(0.2, 140, 60, 0.04)), (0.75, 0.4, noise(0.5, 2500, 9000) * env(0.5, 0.12, 0.01)))
def cloak(v): d = 0.7; return room(mix(d, (0, 0.5, sweep(d, 1600, 300, 0.4, vib=0.03) * fade(d, 0.05, 0.5)), (0, 0.4, noise(d, 2500, 9000) * line(d, (0, 0), (0.15, 1), (0.7, 0)))), 0.3, 0.3, 5000)
def rank(v): return room(mix(0.8, (0, 0.5, chord([392, 494], 0.15)), (0.13, 0.5, chord([494, 587], 0.15)), (0.26, 0.7, chord([587, 784], 0.5))), 0.4, 0.25, 5000)
def research(v): return room(mix(0.8, (0, 0.5, sweep(0.6, 200, 700, 0.4, vib=0.02) * fade(0.6, 0.05, 0.25)), *[(0.1 + i * 0.09, 0.25, note(f, 0.1, 0.025)) for i, f in enumerate([1047, 1319, 1047, 1568, 1319])]), 0.3, 0.2, 6000)
def upgrade(v): return room(mix(1.3, (0, 0.5, sweep(0.5, 220, 880, 0.3, vib=0.01) * fade(0.5, 0.05, 0.1)), (0.42, 0.7, clank(0.3, 480, 0.06)), *[(0.45 + i * 0.07, 0.45, note(f, 0.6, 0.16, 0.4)) for i, f in enumerate([659, 988, 1319])]), 0.6, 0.3, 6000)
def ready(v): return room(mix(1.1, (0, 0.7, noise(0.2, 1500, 7000) * env(0.2, 0.05, 0.004)), (0.08, 0.8, clank(0.3, 340, 0.07)), (0.2, 0.6, note(784, 0.7, 0.2, 0.5)), (0.36, 0.7, note(1047, 0.7, 0.22, 0.5))), 0.5, 0.25, 6000)
def goal(v): return room(mix(1.2, *[(i * 0.12, 0.55, note(f, 0.8, 0.2, 0.45)) for i, f in enumerate([523, 659, 784, 1047])]), 0.7, 0.3, 6000)
def new_bot(v): return mix(0.85, (0, 0.6, servo(0.3, 150, 700)), (0.28, 0.35, note(988, 0.12, 0.03, 0.6)), (0.37, 0.4, note(1480, 0.14, 0.04, 0.6)), (0.5, 0.8, step(1.0)), (0.66, 0.8, step(1.1)))
def new_veh(v): d = 1.15; return mix(d, *[(i * 0.09, 0.45, servo(0.09, 180, 260)) for i in range(4)], (0.36, 1.0, motor(0.79, line(0.79, (0, 22), (0.2, 62), (0.79, 30)), 80) * fade(0.79, 0.03, 0.4)))
def horn(d, f): return (sweep(d, f, f * 0.99, shape='saw') + sweep(d, f * 1.498, f * 1.49, shape='saw') * 0.7 + sweep(d, f * 0.5, f * 0.5, shape='saw') * 0.6) * fade(d, 0.06, 0.18)
def new_ship(v): return room(mix(1.4, (0, 0.6, horn(0.35, 156)), (0.45, 0.7, horn(0.8, 156)), (0, 0.3, noise(1.3, 300, 2500) * fade(1.3, 0.4, 0.6))), 0.8, 0.3, 1800)
def new_air(v): d = 1.0; return mix(d, (0, 0.7, turbine(d, line(d, (0, 250), (1.0, 1250)), 0.5) * line(d, (0, 0.1), (0.7, 1), (1.0, 0))), (0.05, 0.25, noise(0.05, 1500, 5000) * env(0.05, 0.015, 0.001)))

# ---------- Interfeys ----------
def click(v): return mix(0.09, (0, 1.0, tick(2300)), (0.045, 0.5, tick(1700)))
def tab(v): return mix(0.1, (0, 0.7, noise(0.05, 600, 3000) * fade(0.05, 0.02, 0.02)), (0.045, 0.9, tick(1500)))
def talk(v): return mix(0.24, (0, 0.6, noise(0.07, 900, 3600) * fade(0.07, 0.004, 0.03)), (0.05, 0.35, note(1320, 0.07, 0.03, 0.3)), (0.1, 0.5, noise(0.13, 700, 2600) * fade(0.13, 0.02, 0.1)))   # ratsiya ochildi
def queue(v): return mix(0.26, (0, 0.9, tick(1900)), (0.03, 0.5, servo(0.14, 240, 620)), (0.15, 0.7, clank(0.1, 900, 0.018)))
def cancel(v): return mix(0.26, (0, 0.9, tick(1900)), (0.03, 0.5, servo(0.18, 560, 180)), (0.17, 0.5, thump(0.08, 190, 90, 0.02)))
def plan(v): return mix(0.3, (0, 0.8, noise(0.16, 1800, 7000) * fade(0.16, 0.09, 0.05)), (0.15, 0.6, note(1175, 0.14, 0.03, 0.2)))
def error(v): return mix(0.36, *[(i * 0.16, 0.8, sweep(0.13, 165, 150, shape='sq') * fade(0.13, 0.004, 0.02)) for i in range(2)])
def aim(v): return mix(0.3, (0, 0.5, servo(0.14, 500, 900)), *[(0.12 + i * 0.07, 0.6, note(1760, 0.05, 0.015, 0.2)) for i in range(2)])
def stop(v): return mix(0.5, (0, 0.7, sweep(0.28, 1100, 620, 0.12, 'saw', 0.04) * fade(0.28, 0.02, 0.1) * 0.5), (0, 0.4, noise(0.28, 1200, 5000) * fade(0.28, 0.02, 0.1)), (0.24, 0.8, noise(0.22, 2500, 9000) * env(0.22, 0.05, 0.002)), (0.24, 0.7, thump(0.15, 130, 60, 0.03)))
def hold(v): return mix(0.45, (0, 0.6, servo(0.14, 420, 180)), (0.13, 1.0, clank(0.28, 300, 0.06)), (0.13, 1.0, thump(0.2, 125, 48, 0.045)))
def safety(v): return mix(0.24, (0, 0.8, tick(3000)), (0.09, 1.0, clank(0.12, 2100, 0.016)))
def march(v): return mix(0.75, *[(i * 0.19, 0.9, step(1.0 + 0.08 * (i % 2)) + 0.5 * step(0.95)) for i in range(3)])
def alert(v): return room(mix(1.15, *[(i * 0.37, 0.7, sweep(0.34, 520, 980, 0.13, 'sq') * fade(0.34, 0.02, 0.05)) for i in range(3)]), 0.3, 0.15)

# ---------- Tanlash, yurish va hujum javobi: har tur o'z mexanizmi bilan ----------
def sel_bot(v): return mix(0.36, (0, 0.6, servo(0.15, 260, 560 + v * 60)), (0.13, 0.45, note([880, 988][v - 1], 0.09, 0.025, 0.6)), (0.2, 0.5, note([1319, 1175][v - 1], 0.12, 0.035, 0.6)))
def sel_veh(v): d = 0.6; return motor(d, line(d, (0, 28), (0.15, 58 + v * 7), (0.6, 30)), [82, 72][v - 1]) * fade(d, 0.02, 0.3)
def sel_ship(v): return room(horn(0.4, 156), 0.5, 0.3, 1800)
def sel_air(v): d = 0.5; return mix(d, (0, 0.5, noise(0.04, 1500, 5000) * env(0.04, 0.012, 0.001)), (0, 0.7, turbine(d, line(d, (0, 700), (0.25, 1000), (0.5, 800)), 0.45) * fade(d, 0.08, 0.3)))
def go_bot(v): return mix(0.6, (0, 0.5, servo(0.14, 300, 620)), *[(0.1 + i * 0.15, 0.9, step(1 + 0.07 * (i % 2) + v * 0.03)) for i in range(3)])
def go_veh(v): d = 0.95; return mix(d, (0, 0.35, clank(0.12, 520, 0.025)), (0.04, 1.0, motor(0.9, line(0.9, (0, 28), (0.55, 92 + v * 8), (0.9, 70)), [82, 72][v - 1]) * fade(0.9, 0.03, 0.4)), (0.15, 0.3, ratchet(9, 1300, 0.075)[:int(0.7 * SR)]))
def go_ship(v): return room(mix(1.0, (0, 0.6, note(1245, 0.35, 0.09, 0.6)), (0.17, 0.6, note(1245, 0.35, 0.1, 0.6)), (0.2, 0.7, motor(0.8, line(0.8, (0, 14), (0.8, 30)), 55) * fade(0.8, 0.15, 0.4)), (0.2, 0.45, noise(0.8, 300, 2500) * fade(0.8, 0.3, 0.4))), 0.3, 0.15, 3000)
def go_air(v): d = 0.85; return turbine(d, line(d, (0, 700), (0.55, 1700), (0.85, 1750)), 0.9) * line(d, (0, 0.1), (0.4, 1), (0.85, 0))
def att_bot(v): return mix(0.42, (0, 0.9, clank(0.12, 1500, 0.02)), (0.02, 0.4, noise(0.07, 900, 4000) * fade(0.07, 0.02, 0.02)), (0.12, 1.0, clank(0.16, 1050, 0.03)), (0.24, 0.45, note(1760, 0.1, 0.03, 0.4)))
def att_veh(v): return mix(0.75, (0, 0.7, servo(0.38, 110, 270)), (0, 0.4, motor(0.7, line(0.7, (0, 30), (0.7, 48)), 75) * fade(0.7, 0.05, 0.3)), (0.38, 1.0, clank(0.3, 360, 0.06)), (0.38, 0.9, thump(0.2, 120, 50, 0.04)))
def att_ship(v): return mix(0.8, *[(i * 0.26, 0.7, sweep(0.22, 300, 390, 0.08, 'saw') * fade(0.22, 0.015, 0.04)) for i in range(2)], (0.5, 0.7, clank(0.28, 300, 0.07)))
def att_air(v): return mix(0.6, *[(i * 0.08, 0.5, note(1865, 0.05, 0.02, 0.2)) for i in range(4)], (0.33, 0.55, sweep(0.24, 1865, 1865) * fade(0.24, 0.005, 0.05)))
# binolar: ishiga qarab
def sel_bld(v): return mix(0.45, (0, 0.8, clank(0.25, 420, 0.05)), (0.05, 0.6, servo(0.3, 130, 240)))
def sel_power(v): d = 0.75; t = T(d); return (sweep(d, 100, 100, shape='saw') + 0.6 * sweep(d, 200, 200, shape='sq') + 0.25 * noise(d, 2500, 8000) * (np.sin(2 * np.pi * 100 * t) > 0.6)) * fade(d, 0.12, 0.35)
def sel_prod(v): return mix(0.7, (0, 0.5, servo(0.22, 130, 300)), (0.2, 1.1, thump(0.25, 120, 45, 0.05)), (0.2, 0.8, clank(0.3, 300, 0.07)), (0.32, 0.6, noise(0.35, 2500, 9000) * env(0.35, 0.09, 0.01)))
def sel_ore(v): return mix(0.75, (0, 1.0, crumbs(0.7, 34, 500, 4000, 0.9)), (0, 0.6, motor(0.7, line(0.7, (0, 18), (0.7, 18)), 65) * fade(0.7, 0.08, 0.3)))
def sel_radar(v): return room(mix(0.9, (0, 0.8, note(1245, 0.8, 0.16, 0.1)), (0, 0.25, servo(0.7, 90, 150))), 0.7, 0.5, 4000)
def sel_guard(v): return mix(0.5, (0, 0.8, servo(0.34, 160, 330)), (0.33, 0.8, clank(0.16, 800, 0.03)))
def chord(fs, d): return sum(note(f, d, d / 3, 0.5) + 0.3 * sweep(d, f, f, shape='saw') * env(d, d / 4, 0.03) for f in fs) / len(fs)
def win(v): return room(mix(2.9, (0, 0.7, chord([261.6, 392, 523], 0.4)), (0.2, 0.7, chord([349, 440, 698], 0.4)), (0.4, 0.8, chord([392, 494, 784], 0.45)), (0.65, 1.0, chord([261.6, 523, 659, 784, 1047], 2.2)), *[(at, 0.8, thump(0.8, 105, 45, 0.18)) for at in (0, 0.4, 0.65)], (0.65, 0.3, noise(2.0, 4000, 12000) * env(2.0, 0.5, 0.005))), 1.2, 0.35, 5000)
def lose(v): return room(mix(3.2, (0, 0.8, chord([220, 261.6, 330], 0.6)), (0.42, 0.8, chord([196, 233, 294], 0.6)), (0.84, 0.8, chord([174.6, 207.6, 261.6], 0.7)), (1.3, 1.0, chord([110, 130.8, 164.8, 220], 1.8)), (1.3, 1.0, thump(1.5, 80, 34, 0.4)), (1.3, 0.4, sweep(1.8, 330, 70, 0.8) * fade(1.8, 0.1, 1.0))), 1.2, 0.35, 2500)


GAIN = -10   # hammasiga umumiy: musiqa va eski ovozlarga nisbatan muvozanat
# nomi -> (variantlar soni, balandligi dB: A-egri bo'yicha eng baland 60 ms)
LEVEL = {
    'mg': (3, -27), 'burst': (2, -29), 'mini': (3, -29), 'hush': (2, -32), 'sniper': (2, -21), 'shell': (3, -23), 'twin': (2, -22), 'cannon': (2, -20), 'arty': (3, -21), 'quake': (1, -22),
    'rocket': (3, -24), 'salvo': (3, -27), 'torpedo': (1, -25), 'nade': (2, -26), 'laser': (2, -25), 'zap': (2, -27), 'rail': (2, -20), 'cryo': (2, -30), 'flame': (3, -27), 'bomb': (1, -27), 'pulse': (1, -24),
    'hit': (3, -26), 'dirt': (3, -26), 'boom': (3, -20), 'wreck': (3, -19), 'bigboom': (2, -17), 'crumble': (2, -23), 'nuke': (1, -14), 'splash': (2, -24), 'crash': (2, -20), 'botdie': (3, -24), 'timber': (2, -25), 'ram': (1, -21),
    'orbital': (1, -20), 'launch': (1, -18), 'armed': (1, -21),
    'build': (1, -22), 'wall': (1, -24), 'deploy': (1, -21), 'bridge': (1, -23), 'repair': (1, -26), 'sell': (1, -23), 'cash': (1, -28), 'unload': (3, -31), 'capture': (1, -23), 'enter': (1, -25), 'leave': (1, -25), 'takeoff': (1, -24), 'land': (1, -26), 'cloak': (1, -28),
    'rank': (1, -24), 'research': (1, -25), 'upgrade': (1, -22), 'ready': (1, -22), 'goal': (1, -21), 'new_bot': (1, -27), 'new_veh': (1, -27), 'new_ship': (1, -27), 'new_air': (1, -28),
    'click': (1, -30), 'tab': (1, -31), 'talk': (1, -30), 'queue': (1, -28), 'cancel': (1, -28), 'plan': (1, -29), 'error': (1, -26), 'aim': (1, -27), 'stop': (1, -26), 'hold': (1, -25), 'safety': (1, -27), 'march': (1, -26), 'alert': (1, -21), 'win': (1, -18), 'lose': (1, -18),
    'sel_bot': (2, -27), 'sel_veh': (2, -26), 'sel_ship': (1, -26), 'sel_air': (1, -28), 'go_bot': (2, -26), 'go_veh': (2, -25), 'go_ship': (1, -26), 'go_air': (1, -27), 'att_bot': (1, -26), 'att_veh': (1, -25), 'att_ship': (1, -25), 'att_air': (1, -27),
    'sel_bld': (1, -27), 'sel_power': (1, -28), 'sel_prod': (1, -26), 'sel_ore': (1, -28), 'sel_radar': (1, -27), 'sel_guard': (1, -27),
}


def loud(x):
    f2 = np.fft.rfftfreq(len(x), 1 / SR) ** 2 + 1e-9
    a = 1.2589 * 12194 ** 2 * f2 ** 2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2))
    y = np.fft.irfft(np.fft.rfft(x) * a, len(x)) ** 2; n = int(0.06 * SR); c = np.cumsum(np.concatenate([np.zeros(1), y, np.zeros(n)]))
    return 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)


def finish(x, level):
    x = band(x, 24, 19000); x = x * 10 ** ((level + GAIN - loud(x)) / 20)
    k = 0.7; a = np.abs(x); x = np.where(a > k, np.sign(x) * (k + (0.97 - k) * np.tanh((a - k) / (0.97 - k))), x)   # cho'qqilar yumshoq cheklanadi
    big = np.nonzero(np.abs(x) > 0.0008)[0]; x = x[:big[-1] + 1]; n = min(len(x) // 4, int(0.03 * SR)); x[-n:] *= np.linspace(1, 0, n); x[:24] *= np.linspace(0, 1, 24); return x


def main():
    global rng
    only = sys.argv[1:]
    for name, (n, level) in LEVEL.items():
        if only and name not in only: continue
        for v in range(1, n + 1):
            rng = np.random.default_rng(zlib.crc32(f'{name}{v}'.encode())); x = finish(globals()[name](v), level)
            with wave.open(str(OUT / (name + ('' if v == 1 else f'_{v}') + '.wav')), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
            s = np.abs(np.fft.rfft(x)); f = np.fft.rfftfreq(len(x), 1 / SR); print(f'{name}_{v}: {len(x) / SR:.2f} s, {loud(x):.0f} dB, cho\'qqi {np.abs(x).max():.2f}, markaz {np.sum(s * f) / np.sum(s):.0f} Hz')


if __name__ == '__main__': main()
