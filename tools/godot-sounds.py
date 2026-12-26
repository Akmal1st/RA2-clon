#!/usr/bin/env python3
"""Ovoz effektlari: godot/data/sounds/*.wav (mono). Sintez va CC0 yozuvlar (tools/yozuvlar) qatlamlari. ffmpeg kerak.

python3 tools/godot-sounds.py            — hammasi
python3 tools/godot-sounds.py mg boom    — faqat shular

Bir ovozning bir necha varianti bor (mg.wav, mg_2.wav, ...): soni godot/scripts/snd.gd dagi SOUNDS bilan bir xil bo'lsin.
Balandlik quloq sezgirligi bo'yicha (A-egri) LEVEL dagi qiymatga keltiriladi. Musiqa — godot-music.py da.
"""
import sys, wave, zlib
from pathlib import Path
import subprocess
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

def hiss(d, lo=2000, hi=9000, k=None): return noise(d, lo, hi) * env(d, k or d / 4, 0.008)

# ---------- Yozib olingan qatlamlar (tools/yozuvlar, CC0) ----------
# Yuqoridagi sintez "asboblari" shu yerda haqiqiy yozuv bilan boyitiladi: metall, otishma, portlash, motor, olov, tosh, yog'och
REC = Path(__file__).resolve().parent / 'yozuvlar'
_rec = {}
def raw(n):
    """Yozuv: boshidagi jimlik kesilgan, cho'qqisi 1"""
    if n not in _rec:
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(REC / (n + '.ogg')), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
        a = np.abs(x); x = x[max(0, int(np.argmax(a > a.max() * 0.08)) - 40):]; _rec[n] = x / np.abs(x).max()
    return _rec[n]
def rec(n, d=None, sp=1.0, k=None, at=0.0):
    """sp — tezligi (balandligi), d — uzunligi, k — so'nishi, at — qayeridan boshlab"""
    x = raw(n)[int(at * SR):]; y = np.interp(np.arange(0, len(x) - 1, sp), np.arange(len(x)), x)
    if d: y = y[:int(d * SR)]
    if k: y = y * np.exp(-np.arange(len(y)) / SR / k)
    m = min(len(y) // 3, int(0.02 * SR)); y = y.copy(); y[len(y) - m:] *= np.linspace(1, 0, m); return y
def loop(n, d, f=1.0, seam=0.25):
    """Uzluksiz yozuv (motor, alanga): f — tezligi, son yoki egri chiziq; ulanish joyi silliq"""
    x = raw(n); m = int(seam * SR); body = x[:-m].copy(); body[:m] = body[:m] * np.linspace(0, 1, m) + x[-m:] * np.linspace(1, 0, m)
    p = np.cumsum(np.broadcast_to(f, (int(d * SR),))) + rng.random() * len(body); i = p.astype(int); g = p - i; y = body[i % len(body)] * (1 - g) + body[(i + 1) % len(body)] * g; return y / (np.std(y) + 1e-9) * 0.35
def pick(*n): return n[int(rng.integers(len(n)))]

_clank, _tick, _step, _crumbs, _crack, _gun, _blast, _motor, _turbine, _coin, _timber, _splash, _flame, _laser, _whoosh, _hiss, _crumble = clank, tick, step, crumbs, crack, gun, blast, motor, turbine, coin, timber, splash, flame, laser, whoosh, hiss, crumble
def clank(d, base, k=0.05):
    L, c = (('a_slam_02', 'b_metal_slam_01', 'k_impactMetal_003', 'a_metal_08', 'v_hit_02'), 230) if base < 330 else (('b_metal_hit_03', 'b_metal_sheet_03', 'v_metal_hit_01', 'a_metal_10', 'a_slam_07'), 520) if base < 850 else (('b_metal_hit_01', 'v_metal_02', 'v_metal_05', 'b_metal_sheet_01', 'a_slam_05'), 1300)
    return mix(d, (0, 0.9, rec(L[int(base * 7) % len(L)], d, np.clip((base / c) ** 0.6, 0.6, 1.8), max(0.035, k * 2.6))), (0, 0.35, _clank(d, base, k)))
def tick(f=2500): return mix(0.05, (0, 0.8, rec('v_metal_hit_02', 0.05, np.clip((f / 2500) ** 0.7, 0.6, 1.5), 0.012)), (0, 0.45, _tick(f)))
def step(p=1.0): return mix(0.22, (0, 0.8, _step(p)), (0, 0.65, rec(pick('a_hit_03', 'a_metal_04', 'k_impactMetal_004'), 0.2, np.clip(p, 0.55, 1.5), 0.05)), (0.012, 0.3, rec('v_stones_01', 0.16, 1.1, 0.045)))
def crumbs(d, n, lo, hi, late=0.6): return mix(d, (0, 0.7, rec(pick('c_stones_01', 'c_stones_03', 'v_stones_03'), d, 0.9 + 0.2 * rng.random())), (0, 0.45, _crumbs(d, n, lo, hi, late)))
def crack(p, body, tail): return drive(mix(tail, (0, 1.0, _crack(p, body, tail)), (0, 0.9, rec('a_shot_02', tail, np.clip(p, 0.6, 1.5), body * 2.6 + 0.02)), (0, 0.35, rec('a_shot_01', tail, 1.0, body * 3 + 0.02))), 1.6)
def gun(p, k, d): return drive(mix(d, (0, 0.8, _gun(p, k, d)), (0, 1.0, rec(pick('k_explosionCrunch_000', 'k_explosionCrunch_001'), d, 0.75 + 0.45 * p, k * 3)), (0, 0.6, rec('a_shot_01', min(d, 0.4), 0.55 + 0.25 * p, k)), (0, 0.5, rec('a_explosion', d, 0.6 + 0.4 * p, k * 2.4))), 1.7)
def blast(p, k, d): return drive(mix(d, (0, 0.6, _blast(p, k, d)), (0, 1.0, rec(pick('k_explosionCrunch_002', 'k_explosionCrunch_001', 'k_explosionCrunch_003'), d, 0.65 + 0.3 * p, k * 3.2)), (0, 0.6, rec('a_explosion', d, 0.55 + 0.3 * p, k * 2.5)), (0.01, 0.5, rec('k_lowFrequency_explosion_001', d, 0.9 * p, k * 3)), (0.05, 0.3, rec('c_spell_fire_07', d, 0.8, k * 3))), 1.6)
def motor(d, f, tone=75, rough=0.5):
    q = np.broadcast_to(f, (int(d * SR),)); return 0.55 * _motor(d, f, tone, rough) + 1.0 * loop('v_loop_machine_01' if tone < 72 else 'v_loop_machine_04', d, np.clip((q / q.mean()) ** 0.7 * (tone / (55 if tone < 72 else 85)) ** 0.8, 0.4, 2.5)) + 0.35 * loop('k_spaceEngineLow_001', d, (q / q.mean()) ** 0.5)
def turbine(d, f, air=1.0): q = np.asarray(f) * np.ones(int(d * SR)); return 0.6 * _turbine(d, f, air) + (0.4 + 0.5 * air) * loop('k_thrusterFire_002', d, np.clip((q / 900) ** 0.35, 0.6, 1.7)) + 0.3 * loop('k_thrusterFire_000', d, 1.2)
def coin(f): return mix(0.45, (0, 0.8, rec(pick('c_item_coins_01', 'c_item_coins_02', 'c_item_coins_03'), 0.4, (f / 2400) ** 0.5, 0.15)), (0, 0.35, _coin(f)))
def timber(v): return mix(1.7, (0, 0.8, rec(('b_wood_cracking_02', 'b_wood_cracking_03', 'b_wood_cracking_04')[v % 3])), (0.14, 0.9, rec('b_wood_breaking_01', None, 0.85 + 0.1 * v)), (0.6, 0.9, rec('b_wood_falling_01', 1.0, 0.85)), (0, 0.4, _timber(v)))
def splash(v): return mix(1.1, (0, 1.0, rec(('a_splash_01', 'a_splash_02')[v % 2], None, 0.75)), (0, 0.5, _splash(v)))
def flame(v): return mix(0.6, (0, 1.0, rec(('c_spell_fire_01', 'c_spell_fire_02', 'c_spell_fire_04')[v % 3], 0.55, 0.9, at=0.1)), (0, 0.45, _flame(v)))
def laser(v): return mix(0.8, (0, 0.8, rec(('k_laserLarge_000', 'k_laserLarge_002', 'k_laserLarge_004')[v % 3], 0.7, 0.9, 0.25)), (0, 0.6, _laser(v)))
def whoosh(d, peak, tail): return mix(d, (0, 0.8, _whoosh(d, peak, tail)), (0, 0.7, loop('k_thrusterFire_002', d, 1.1) * fade(d, min(peak, d / 3), d * 0.55)), (0, 0.6, rec('c_spell_fire_06', d, 1.1, tail * 1.6)))
def hiss(d, lo=2000, hi=9000, k=None): return mix(d, (0, 0.6, _hiss(d, lo, hi, k)), (0, 0.8, rec('v_air_02', d, np.clip((lo + hi) / 11000, 0.5, 1.3), (k or d / 4) * 1.5)))
def crumble(v): return mix(1.3, (0, 0.8, _crumble(v)), (0, 0.8, rec('c_stones_02', 0.9, 0.7 + 0.1 * v)), (0.05, 0.7, rec('c_stones_03', 1.2, 0.8)))
_wreck, _bigboom, _crash, _deploy, _build, _botdie = wreck, bigboom, crash, deploy, build, botdie
def wreck(v): return mix(2.4, (0, 1.0, _wreck(v)), (0.28, 0.5, rec(('b_metal_falling_01', 'b_metal_falling_02')[v % 2], 1.7, 0.8)), (0.1, 0.35, rec('c_spell_fire_04', 1.4, 0.7)))
def bigboom(v): return mix(3.0, (0, 1.0, _bigboom(v)), (0, 0.8, rec('k_lowFrequency_explosion_000', 2.0, 0.9)), (0.35, 0.45, rec('c_stones_02', 0.9, 0.6)), (0.6, 0.35, rec('b_metal_falling_01', 1.7, 0.65)))
def crash(v): return mix(2.6, (0, 1.0, _crash(v)), (0.95, 0.5, rec('b_metal_falling_01', 1.6, 0.75)))
def deploy(v): x = _deploy(v); return mix(len(x) / SR, (0, 0.8, x), (0.02, 0.6, rec('b_metal_open_01', 1.1, 0.75)))
def build(v): x = _build(v); return mix(len(x) / SR + 0.3, (0, 0.8, x), (0.05, 0.6, rec('b_hammer_01', 0.5, 0.9)), (0.4, 0.6, rec('b_hammer_02', 0.5, 0.85)))
def botdie(v): return mix(1.2, (0, 0.9, _botdie(v)), (0.25, 0.7, rec(('b_metal_falling_02', 'a_metal_12')[v % 2], 0.9, 1.1)))


# ---------- Obyekt ovozlari: har birlik, bino va qurol o'z mexanizmi bilan ----------
VSR = 32000   # javob ovozlari shu chastotada yoziladi (hajmi kichikroq)
def horn(d, f): return (sweep(d, f, f * 0.99, shape='saw') + sweep(d, f * 1.498, f * 1.49, shape='saw') * 0.7 + sweep(d, f * 0.5, f * 0.5, shape='saw') * 0.6) * fade(d, 0.06, 0.18)
def rotor(d, f, tone, air=0.8):
    """Parrak: f — soniyadagi qanot zarbalari (egri chiziq), tone — motor g'uvillashi"""
    p = np.cumsum(np.broadcast_to(f, (int(d * SR),))) / SR; chop = 0.45 + 0.55 * np.maximum(0, np.sin(2 * np.pi * p)) ** 2
    return noise(d, 250, 3200) * chop * air + 0.35 * np.sin(2 * np.pi * p * tone) * (0.7 + 0.3 * chop) + 0.2 * np.sin(2 * np.pi * p * tone * 2.01)
def tracks(d, f, gap): n = int(d / gap); return mix(d + 0.1, *[(i * gap, 0.7 + 0.3 * (i % 2), clank(0.06, f * (1 + 0.05 * (i % 3)), 0.01)) for i in range(n)])
def bubbles(d, n): return mix(d + 0.1, *[(rng.random() * d * 0.9, 0.35, sweep(0.08, 300 + rng.random() * 400, 1100, 0.04) * env(0.08, 0.025, 0.01)) for _ in range(n)])
def sonar(f, d=0.8): return room(note(f, d, 0.16, 0.05), 0.9, 0.6, 3500)
def steps(n, gap, p): return mix(n * gap + 0.2, *[(i * gap, 0.9, step(p * (1 + 0.07 * (i % 2)))) for i in range(n)])
def skitter(n, gap, f): return mix(n * gap + 0.1, *[(i * gap, 0.6 + 0.4 * (i % 3 == 0), tick(f * (1 + 0.08 * (i % 3)))) for i in range(n)])
def cocked(f, k=0.03): return mix(0.4, (0, 0.8, clank(0.12, f * 1.35, 0.018)), (0.12, 1.0, clank(0.25, f, k)))
def spark(d, f): t = T(d); return noise(d, 1500, 9000) * (rng.random(len(t) // 260 + 1) > 0.5).repeat(260)[:len(t)] * env(d, d / 4, 0.002) + 0.5 * sweep(d, f, f * 1.8, d / 2, 'saw') * fade(d, 0.02, d / 3)

def robot(lo, hi, tones, p, n, gap, ready, wake=0.15):
    """Piyoda robot: yuritmasi (lo..hi), ikki-uch tonli signali, qadami (p — og'irligi) va quroli (ready)"""
    beeps = [(wake + i * 0.075, 0.45, note(f, 0.11, 0.03, 0.6)) for i, f in enumerate(tones)]
    return dict(sel=lambda: mix(wake + 0.32, (0, 0.7, servo(wake + 0.02, lo, hi)), *beeps),
                go=lambda: mix(n * gap + 0.3, (0, 0.5, servo(0.14, lo, hi * 1.1)), (0.09, 1.0, steps(n, gap, p))),
                att=lambda: mix(0.85, (0, 0.35, note(tones[-1] * 1.12, 0.07, 0.02, 0.4)), (0.06, 1.0, ready())))
def car(tone, idle, top, extra, ready, track=0, d=1.0):
    """Mashina: motor ohangi (tone), salt va eng yuqori aylanishi, o'ziga xos jihozi (extra) va quroli (ready)"""
    tr = lambda: [(0.12, 0.3, tracks(d - 0.25, track, 0.055 + 12 / track))] if track else []
    return dict(sel=lambda: mix(0.8, (0, 0.8, motor(0.65, line(0.65, (0, idle), (0.16, idle + (top - idle) * 0.45), (0.65, idle * 1.1)), tone) * fade(0.65, 0.02, 0.3)), (0.12, 0.6, extra())),
                go=lambda: mix(d + 0.1, (0, 0.3, clank(0.12, 480, 0.025)), (0.03, 1.0, motor(d, line(d, (0, idle), (d * 0.6, top), (d, top * 0.8)), tone) * fade(d, 0.03, 0.4)), *tr()),
                att=lambda: mix(1.0, (0, 0.3, motor(0.7, line(0.7, (0, idle), (0.7, idle * 1.4)), tone) * fade(0.7, 0.05, 0.35)), (0, 1.0, ready())))
def ship(hornf, tone, top, extra, ready):
    return dict(sel=lambda: room(mix(0.8, (0, 0.7, horn(0.34, hornf)), (0.3, 0.6, extra())), 0.5, 0.25, 2200),
                go=lambda: room(mix(1.1, (0, 0.5, note(1245 * hornf / 156, 0.3, 0.08, 0.6)), (0.14, 0.8, motor(0.9, line(0.9, (0, top * 0.4), (0.9, top)), tone) * fade(0.9, 0.15, 0.4)), (0.14, 0.5, noise(0.9, 300, 2600) * fade(0.9, 0.3, 0.4))), 0.3, 0.15, 3000),
                att=lambda: mix(1.0, *[(i * 0.2, 0.55, sweep(0.17, hornf * 2, hornf * 2.6, 0.06, 'saw') * fade(0.17, 0.012, 0.04)) for i in range(2)], (0.36, 1.0, ready())))
def turret(f, k=0.06, d=0.38): return mix(d + 0.4, (0, 0.8, servo(d, f * 0.35, f * 0.85)), (d, 1.0, clank(0.3, f, k)), (d, 0.8, thump(0.2, 120, 50, 0.04)))
def crewed(pilot, p, walk):
    """Robot boshqaradigan mashina: shar g'ildirak g'uvillashi (p — og'irligi) ustida o'sha robotning signali va quroli"""
    q = UNIT[pilot]; whirr = lambda d, a, b: servo(d, a * p, b * p) + 0.3 * noise(d, 300 * p, 1800 * p) * fade(d, 0.05, d / 3)
    return dict(sel=lambda: mix(0.85, (0, 0.35, whirr(0.3, 240, 760)), (0.14, 1.0, q['sel']())), go=lambda: mix(1.05, (0, 0.8, whirr(0.9, 260, 1150)), (0.05, 0.8, walk())),
                att=lambda: mix(1.0, (0, 0.4, whirr(0.25, 300, 620)), (0.1, 1.0, q['att']())))

rack = lambda f=520: mix(0.6, (0, 0.7, servo(0.22, 140, 420)), (0.2, 0.9, clank(0.2, f, 0.04)), (0.26, 0.6, hiss(0.25)))           # raketa quvuriga joylandi
belt = lambda: mix(0.5, (0, 0.8, ratchet(7, 1500, 0.04)), (0.3, 0.8, clank(0.15, 1000, 0.03)))                                      # o'q tasmasi
spin = lambda: mix(0.7, (0, 0.8, servo(0.6, 160, 1050) * line(0.6, (0, 0.3), (0.5, 1), (0.6, 1))), (0, 0.5, ratchet(12, 1200, 0.045)))   # minigun aylanadi
charge = lambda f, d=0.6: mix(d + 0.1, (0, 0.8, sweep(d, f, f * 3.2, d * 0.7, 'saw', 0.01) * line(d, (0, 0.1), (d * 0.85, 1), (d, 0))), (d - 0.08, 0.5, note(f * 6, 0.12, 0.03, 0.2)))
ice = lambda n=7: mix(0.6, (0, 0.6, noise(0.5, 3500, 12000) * fade(0.5, 0.08, 0.3)), *[(rng.random() * 0.45, 0.3, note(2400 + rng.random() * 3000, 0.1, 0.02, 0)) for _ in range(n)])
load = lambda f: mix(0.8, (0, 0.6, servo(0.25, 90, 240)), (0.22, 0.8, thump(0.2, 160, 70, 0.04)), (0.24, 0.5, noise(0.2, 300, 1600) * fade(0.2, 0.05, 0.05)), (0.42, 1.0, clank(0.35, f, 0.07)))   # snaryad va qulf

UNIT = {
    # piyoda robotlar
    'rifle': robot(260, 600, (988, 1319), 1.0, 3, 0.15, lambda: cocked(1100)),
    'rocket': robot(170, 420, (659, 880), 0.78, 3, 0.19, rack),
    'sniper': robot(420, 820, (1568, 1568), 1.5, 6, 0.085, lambda: mix(0.6, (0, 0.4, servo(0.2, 900, 1500)), (0.2, 0.4, note(2093, 0.06, 0.02, 0.1)), (0.28, 1.0, cocked(1650, 0.02)))),
    'grenad': robot(210, 480, (784, 698), 0.85, 3, 0.17, lambda: mix(0.55, (0, 0.9, thump(0.15, 260, 120, 0.03)), (0.04, 0.5, noise(0.16, 500, 1800) * fade(0.16, 0.04, 0.03)), (0.2, 1.0, clank(0.2, 760, 0.04)))),
    'shadow': dict(sel=lambda: mix(0.6, (0, 0.6, noise(0.35, 1800, 7000) * fade(0.35, 0.12, 0.15)), (0.2, 0.3, note(1760, 0.25, 0.05, 0.05)), (0.3, 0.3, note(1661, 0.25, 0.06, 0.05))),
                   go=lambda: mix(0.75, *[(i * 0.14, 0.5, noise(0.09, 250, 1400) * fade(0.09, 0.02, 0.05)) for i in range(4)], (0, 0.5, noise(0.7, 2500, 8000) * fade(0.7, 0.2, 0.4))),
                   att=lambda: mix(0.5, (0, 0.6, ratchet(4, 2600, 0.055)), (0.26, 0.8, tick(3000)), (0.3, 0.4, note(1661, 0.15, 0.03, 0.05)))),
    'guard': robot(80, 230, (392, 523), 0.5, 3, 0.24, spin, 0.24),
    'engineer': dict(sel=lambda: mix(0.6, (0, 0.6, servo(0.3, 420, 900)), *[(0.14 + i * 0.07, 0.45, note(f, 0.12, 0.03, 0.4)) for i, f in enumerate([1047, 1319, 1568])]),
                     go=lambda: mix(0.9, (0, 1.0, servo(0.8, 260, 980)), (0.05, 0.5, noise(0.7, 200, 1400) * fade(0.7, 0.1, 0.3))),   # shar bo'lib dumalaydi
                     att=lambda: mix(0.7, (0, 0.9, ratchet(6, 1800, 0.045)), (0.3, 0.6, spark(0.25, 300)), (0.55, 0.5, note(1568, 0.12, 0.03, 0.4)))),
    'medic': dict(sel=lambda: mix(0.65, (0, 0.8, rotor(0.6, 46, 9, 0.5) * fade(0.6, 0.08, 0.25)), (0.18, 0.5, note(1175, 0.2, 0.05, 0.3)), (0.3, 0.5, note(1568, 0.25, 0.07, 0.3))),
                  go=lambda: rotor(0.9, line(0.9, (0, 40), (0.5, 66), (0.9, 62)), 9, 0.6) * fade(0.9, 0.08, 0.4),
                  att=lambda: mix(0.6, (0, 0.7, rotor(0.5, 56, 9, 0.4) * fade(0.5, 0.05, 0.2)), (0.1, 0.5, chord([1175, 1480], 0.35)))),
    'scorpion': dict(sel=lambda: mix(0.6, (0, 0.8, skitter(7, 0.045, 2100)), (0.28, 0.5, sweep(0.22, 587, 520, 0.1, 'saw', 0.05) * fade(0.22, 0.01, 0.12))),
                     go=lambda: mix(0.95, (0, 1.0, skitter(15, 0.05, 1800)), (0, 0.45, servo(0.8, 160, 420))),
                     att=lambda: mix(0.75, (0, 0.6, servo(0.25, 200, 700)), (0.2, 0.9, spark(0.45, 420)))),
    # texnika
    'scout': dict(sel=lambda: mix(0.55, (0, 0.8, servo(0.45, 260, 900)), (0.25, 0.4, note(1397, 0.1, 0.03, 0.4))), go=lambda: mix(0.95, (0, 1.0, servo(0.85, 280, 1300)), (0.05, 0.5, noise(0.8, 300, 2200) * fade(0.8, 0.2, 0.35))),
                  att=lambda: mix(0.7, (0, 0.5, servo(0.2, 400, 900)), (0.16, 1.0, belt()))),
    'ltank': car(86, 30, 98, lambda: servo(0.25, 220, 460), lambda: turret(420, 0.05), 900),
    'htank': car(54, 17, 52, lambda: clank(0.4, 230, 0.1), lambda: mix(1.0, (0, 1.0, turret(260, 0.08)), (0.5, 0.8, clank(0.3, 235, 0.08))), 480, 1.15),
    'arty': dict(sel=lambda: mix(0.7, (0, 0.8, servo(0.4, 100, 260)), (0.36, 1.0, step(0.5))), go=lambda: mix(1.15, (0, 0.6, servo(0.9, 110, 300, 3)), (0.1, 1.0, steps(4, 0.23, 0.55))),
                 att=lambda: mix(1.1, (0, 0.6, servo(0.45, 90, 210)), (0.3, 1.0, load(300)))),
    'harvester': car(64, 18, 50, lambda: crumbs(0.6, 26, 500, 3800, 0.9), lambda: crumbs(0.7, 34, 500, 4000, 0.9), 560, 1.1),
    'mcv': car(42, 13, 34, lambda: hiss(0.5, 1200, 7000), lambda: mix(0.9, *[(i * 0.3, 0.5, note(880, 0.18, 0.08, 0.6)) for i in range(3)]), 380, 1.25),
    'laser': dict(sel=lambda: mix(0.8, (0, 0.7, turbine(0.7, line(0.7, (0, 180), (0.35, 330), (0.7, 260)), 0.2) * fade(0.7, 0.08, 0.3)), (0.2, 0.4, chord([523, 784], 0.4))),
                  go=lambda: mix(1.1, (0, 0.9, turbine(1.0, line(1.0, (0, 170), (0.6, 520), (1.0, 480)), 0.3) * fade(1.0, 0.08, 0.4)), (0.1, 0.3, tracks(0.8, 760, 0.07))),
                  att=lambda: mix(0.9, (0, 0.5, servo(0.3, 150, 360)), (0.18, 0.9, charge(330)))),
    'flame': car(60, 20, 62, lambda: hiss(0.4, 700, 4000), lambda: mix(0.9, (0, 0.6, hiss(0.4, 900, 5000)), (0.2, 0.5, ratchet(3, 2200, 0.05)), (0.36, 0.9, noise(0.5, 90, 1300) * fade(0.5, 0.03, 0.35))), 520),
    'cryo': dict(sel=lambda: mix(0.8, (0, 0.6, motor(0.6, line(0.6, (0, 24), (0.2, 46), (0.6, 26)), 74) * fade(0.6, 0.02, 0.3)), (0.12, 0.7, ice(5))), go=lambda: mix(1.1, (0, 1.0, motor(1.0, line(1.0, (0, 24), (0.6, 74), (1.0, 60)), 74) * fade(1.0, 0.03, 0.4)), (0.3, 0.35, ice(4))),
                 att=lambda: mix(0.9, (0, 0.6, servo(0.3, 130, 320)), (0.22, 1.0, ice(12)))),
    'rtruck': car(98, 24, 84, lambda: hiss(0.3, 2500, 10000, 0.05), lambda: mix(1.0, (0, 0.8, servo(0.35, 90, 300)), *[(0.3 + i * 0.09, 0.8, clank(0.12, 620 + i * 40, 0.025)) for i in range(5)])),
    'aegis': dict(sel=lambda: mix(0.85, (0, 0.6, motor(0.6, line(0.6, (0, 22), (0.2, 44), (0.6, 24)), 70) * fade(0.6, 0.02, 0.3)), (0.15, 0.6, room(sweep(0.5, 220, 440, 0.3, vib=0.02) * fade(0.5, 0.1, 0.25), 0.4, 0.4))),
                  go=lambda: mix(1.1, (0, 0.9, motor(1.0, line(1.0, (0, 22), (0.6, 70), (1.0, 58)), 70) * fade(1.0, 0.03, 0.4)), (0.1, 0.35, sweep(0.9, 220, 330, 0.5, vib=0.02) * fade(0.9, 0.2, 0.4))),
                  att=lambda: mix(0.85, (0, 0.5, sweep(0.4, 220, 660, 0.3, vib=0.02) * fade(0.4, 0.05, 0.1)), (0.25, 1.0, belt()))),
    'seismic': car(48, 15, 44, lambda: noise(0.6, 45, 180) * fade(0.6, 0.1, 0.3) * 0.8, lambda: mix(1.0, (0, 0.7, servo(0.4, 60, 170)), (0.3, 1.2, thump(0.5, 75, 28, 0.13)), (0.32, 0.6, clank(0.4, 170, 0.1))), 420, 1.15),
    # havo
    'heli': dict(sel=lambda: rotor(0.6, 24, 7) * fade(0.6, 0.08, 0.3), go=lambda: rotor(0.95, line(0.95, (0, 18), (0.6, 34), (0.95, 32)), 7) * fade(0.95, 0.08, 0.4),
                 att=lambda: mix(0.8, (0, 0.5, rotor(0.75, 28, 7) * fade(0.75, 0.05, 0.3)), *[(i * 0.08, 0.5, note(1865, 0.05, 0.02, 0.2)) for i in range(3)], (0.28, 0.8, clank(0.2, 560, 0.04)))),
    'jet': dict(sel=lambda: turbine(0.55, line(0.55, (0, 900), (0.25, 1350), (0.55, 1050)), 0.45) * fade(0.55, 0.07, 0.3), go=lambda: turbine(0.9, line(0.9, (0, 900), (0.5, 2300), (0.9, 2350)), 1.1) * line(0.9, (0, 0.1), (0.4, 1), (0.9, 0)),
                att=lambda: mix(0.7, *[(i * 0.07, 0.5, note(2093, 0.045, 0.018, 0.2)) for i in range(4)], (0.3, 0.6, note(2093, 0.3, 0.2, 0.1)))),
    'bomber': dict(sel=lambda: turbine(0.8, line(0.8, (0, 260), (0.35, 380), (0.8, 300)), 0.6) * fade(0.8, 0.1, 0.35), go=lambda: mix(1.2, (0, 1.0, turbine(1.15, line(1.15, (0, 240), (0.7, 620), (1.15, 640)), 0.9) * line(1.15, (0, 0.1), (0.5, 1), (1.15, 0))), (0, 0.7, noise(1.15, 40, 220) * fade(1.15, 0.3, 0.5))),
                   att=lambda: mix(0.95, (0, 0.7, servo(0.45, 90, 230)), (0.42, 1.0, clank(0.35, 280, 0.08)), (0.5, 0.4, noise(0.4, 300, 1800) * fade(0.4, 0.08, 0.2)))),   # bomba lyuki ochiladi
    'drone': dict(sel=lambda: mix(0.55, *[(i * 0.05, 0.6, rotor(0.42, 78 + i * 9, 6, 0.25) * fade(0.42, 0.04, 0.2)) for i in range(3)]), go=lambda: mix(0.85, *[(i * 0.05, 0.6, rotor(0.7, line(0.7, (0, 70 + i * 9), (0.7, 118 + i * 11)), 6, 0.3) * fade(0.7, 0.05, 0.35)) for i in range(3)]),
                  att=lambda: mix(0.6, *[(i * 0.1, 0.6, mix(0.2, (0, 0.8, tick(2600 + i * 200)), (0.03, 0.5, note(1568 + i * 220, 0.08, 0.025, 0.2)))) for i in range(3)])),
    # kemalar
    'gunboat': ship(233, 88, 64, lambda: motor(0.4, line(0.4, (0, 24), (0.4, 40)), 88) * fade(0.4, 0.05, 0.2), belt),
    'destroyer': ship(117, 52, 30, lambda: note(1480, 0.4, 0.12, 0.7), lambda: load(260)),
    'cruiser': ship(147, 60, 36, lambda: mix(0.6, *[(i * 0.16, 0.7, note(1865, 0.2, 0.05, 0.05)) for i in range(2)]), lambda: rack(420)),
    'sub': dict(sel=lambda: sonar(880), go=lambda: mix(1.1, (0, 0.8, motor(1.0, line(1.0, (0, 9), (1.0, 20)), 48) * fade(1.0, 0.2, 0.4)), (0.1, 0.8, bubbles(0.9, 14)), (0, 0.4, hiss(0.6, 500, 3000))),
                att=lambda: mix(0.95, (0, 0.6, sonar(1175, 0.4)[:int(0.6 * SR)]), (0.3, 0.6, bubbles(0.4, 8)), (0.42, 1.0, clank(0.4, 330, 0.08)))),
}
for _k, _p, _w in (('rifle', 1.0, lambda: ratchet(8, 1300, 0.1)), ('rocket', 0.75, lambda: hiss(0.7, 1500, 8000)), ('grenad', 0.62, lambda: mix(0.8, *[(i * 0.25, 1.0, clank(0.2, 420, 0.05)) for i in range(3)])), ('sniper', 1.5, lambda: note(2093, 0.5, 0.12, 0.1)),
                   ('shadow', 1.2, lambda: 1.6 * noise(0.9, 2500, 8000) * fade(0.9, 0.3, 0.4)), ('guard', 0.42, lambda: 1.2 * motor(0.9, line(0.9, (0, 20), (0.9, 48)), 60) * fade(0.9, 0.05, 0.4)), ('engineer', 1.0, lambda: mix(0.8, *[(i * 0.13, 0.7, note(f, 0.12, 0.03, 0.4)) for i, f in enumerate([1047, 1319, 1568, 1319])]))): UNIT['scout_' + _k] = crewed(_k, _p, _w)

_bot = ('rifle', 'rocket', 'sniper', 'grenad', 'shadow', 'guard', 'engineer', 'medic', 'scorpion')
_air = ('heli', 'jet', 'bomber', 'drone'); _sea = ('gunboat', 'destroyer', 'cruiser', 'sub')
def born(k):
    """Zavoddan chiqishi: eshik (dok, angar) ovozi, keyin obyektning o'z javobi"""
    gate = mix(0.4, (0, 0.6, servo(0.28, 150, 520)), (0.26, 0.6, note(988, 0.1, 0.03, 0.5))) if k in _bot else \
        mix(0.5, (0, 0.6, note(784, 0.12, 0.05, 0.4)), (0.12, 0.6, note(1175, 0.2, 0.07, 0.4)), (0, 0.4, hiss(0.3))) if k in _air else \
        mix(0.6, (0, 0.8, noise(0.5, 300, 2600) * fade(0.5, 0.15, 0.25)), (0.05, 0.4, bubbles(0.4, 6))) if k in _sea else \
        mix(0.5, *[(i * 0.08, 0.5, servo(0.08, 170, 260)) for i in range(4)], (0.32, 0.7, clank(0.2, 330, 0.05)))
    return mix(1.5, (0, 0.8, gate), (0.4, 1.0, UNIT[k]['sel']()))

SITE = {   # bino tanlanganda: ichidagi ish ovozi
    'hq': lambda: room(mix(0.9, (0, 0.6, chord([262, 392], 0.5)), (0, 0.7, clank(0.3, 260, 0.08)), (0.25, 0.35, talk(1))), 0.4, 0.25),
    'power': lambda: (sweep(0.75, 100, 100, shape='saw') + 0.6 * sweep(0.75, 200, 200, shape='sq') + 0.25 * noise(0.75, 2500, 8000) * (np.sin(2 * np.pi * 100 * T(0.75)) > 0.6)) * fade(0.75, 0.12, 0.35),
    'geotherm': lambda: mix(0.95, (0, 0.9, dark(0.9, [500, 3500, 6000, 2500], 0.2) * fade(0.9, 0.15, 0.4)), (0, 0.7, noise(0.9, 30, 140) * fade(0.9, 0.1, 0.4)), (0.1, 0.5, bubbles(0.6, 10))),   # bug' otiladi
    'refinery': lambda: mix(0.8, (0, 1.0, crumbs(0.7, 34, 500, 4000, 0.9)), (0, 0.7, motor(0.7, line(0.7, (0, 18), (0.7, 18)), 62) * fade(0.7, 0.08, 0.3)), (0.1, 0.4, noise(0.6, 60, 500) * fade(0.6, 0.1, 0.3))),
    'barracks': lambda: mix(0.8, (0, 0.6, servo(0.2, 260, 640)), (0.18, 0.7, step(1.0)), (0.33, 0.7, step(1.05)), (0.45, 0.45, note(1319, 0.15, 0.04, 0.5))),
    'factory': lambda: mix(0.85, (0, 0.6, servo(0.25, 110, 280)), (0.22, 1.1, thump(0.3, 110, 42, 0.06)), (0.22, 0.9, clank(0.35, 260, 0.08)), (0.4, 0.6, spark(0.35, 160))),
    'airfield': lambda: mix(0.9, (0, 0.6, turbine(0.8, line(0.8, (0, 500), (0.4, 900), (0.8, 600)), 0.6) * fade(0.8, 0.15, 0.4)), (0.1, 0.4, talk(1)), (0.4, 0.4, note(1397, 0.15, 0.05, 0.3))),
    'shipyard': lambda: room(mix(0.9, (0, 0.6, horn(0.3, 175)), (0.1, 0.5, noise(0.7, 250, 2200) * fade(0.7, 0.25, 0.3)), (0.42, 0.7, clank(0.35, 300, 0.09))), 0.5, 0.3, 2000),
    'radar': lambda: room(mix(0.9, (0, 0.8, note(1245, 0.8, 0.16, 0.1)), (0, 0.3, servo(0.7, 90, 150))), 0.7, 0.5, 4000),
    'superradar': lambda: room(mix(1.1, (0, 0.7, note(830, 0.8, 0.2, 0.1)), (0.16, 0.7, note(1245, 0.8, 0.2, 0.1)), (0.32, 0.7, note(1661, 0.7, 0.2, 0.1)), (0, 0.3, servo(0.9, 60, 120))), 0.9, 0.55, 4500),
    'tech': lambda: room(mix(0.8, (0, 0.4, sweep(0.6, 200, 520, 0.4, vib=0.02) * fade(0.6, 0.08, 0.25)), *[(0.06 + i * 0.075, 0.35, note(f, 0.1, 0.025)) for i, f in enumerate([1568, 1175, 1760, 1319, 1976])]), 0.3, 0.2, 6000),
    'depot': lambda: mix(0.75, (0, 0.9, ratchet(6, 1650, 0.05)), (0.32, 0.7, spark(0.25, 260)), (0.55, 0.5, clank(0.15, 900, 0.03))),
    'workshop': lambda: mix(0.85, (0, 0.8, servo(0.4, 90, 260)), (0.36, 0.9, clank(0.3, 420, 0.06)), (0.45, 0.5, ratchet(5, 1500, 0.05))),   # Temir qo'l
    'orbital': lambda: room(mix(0.95, (0, 0.6, note(1319, 0.3, 0.06)), (0.2, 0.5, sweep(0.6, 140, 420, 0.4, 'saw', 0.01) * fade(0.6, 0.1, 0.25))), 0.5, 0.4, 5000),
    'missile': lambda: mix(0.95, (0, 0.8, servo(0.4, 60, 150)), (0.3, 1.0, clank(0.45, 190, 0.12)), (0.35, 0.6, hiss(0.5, 900, 6000))),
    'forcegen': lambda: room(sweep(0.75, 165, 330, 0.4, vib=0.03) * fade(0.75, 0.12, 0.35) + 0.4 * sweep(0.75, 247, 495, 0.4, vib=0.03) * fade(0.75, 0.2, 0.3), 0.5, 0.45, 3000),
    'bazaar': lambda: mix(0.6, *[(i * 0.07, 0.6, coin(f)) for i, f in enumerate([2100, 2500, 2250, 2800])]),
    'derrick': lambda: mix(0.95, (0, 0.6, servo(0.8, 70, 170, 2)), (0.12, 0.7, clank(0.3, 300, 0.07)), (0.5, 0.7, clank(0.3, 270, 0.07)), (0.2, 0.5, bubbles(0.6, 8))),
    'watchtower': lambda: mix(0.8, (0, 0.4, servo(0.3, 300, 480)), (0.2, 0.7, note(1047, 0.4, 0.12, 0.4)), (0.34, 0.4, talk(1))),
    'house': lambda: mix(0.5, (0, 0.8, thump(0.08, 420, 260, 0.015)), (0.1, 0.8, thump(0.08, 420, 260, 0.015)), (0.22, 0.6, clank(0.2, 700, 0.03))),   # eshik taqillaydi
    'bridge': lambda: mix(0.55, *[(i * 0.11, 0.8, thump(0.12, 420 + 40 * (i % 2), 230, 0.018)) for i in range(3)], (0.3, 0.3, sweep(0.2, 300, 240, 0.1, 'saw', 0.08) * fade(0.2, 0.05, 0.1))),
    'wall': lambda: mix(0.35, (0, 1.0, thump(0.2, 170, 65, 0.035)), (0, 0.7, noise(0.12, 300, 2600) * env(0.12, 0.02, 0.001))),
    # minoralar: burilishi va quroliga xos o'qlanishi
    'turret': lambda: mix(0.7, (0, 0.7, servo(0.2, 240, 480)), (0.16, 1.0, belt())),
    'cannon': lambda: turret(330, 0.07, 0.3),
    'railgun': lambda: mix(0.9, (0, 0.6, servo(0.3, 120, 260)), (0.15, 0.8, charge(180, 0.6))),
    'vortex': lambda: mix(0.9, (0, 1.0, noise(0.85, 400, 3500) * (0.6 + 0.4 * np.sin(2 * np.pi * 5 * T(0.85))) * fade(0.85, 0.2, 0.35)), (0, 0.6, noise(0.85, 40, 160) * fade(0.85, 0.2, 0.35))),
    'howitzer': lambda: mix(1.1, (0, 0.6, servo(0.4, 60, 140)), (0.25, 1.0, load(210))),
    'seafort': lambda: mix(0.95, (0, 0.6, noise(0.8, 250, 2000) * fade(0.8, 0.25, 0.4)), (0.05, 1.0, turret(280, 0.09, 0.3))),
    'ironshield': lambda: mix(0.8, (0, 1.0, rack(460)), (0.45, 0.45, note(1760, 0.12, 0.04, 0.1)), (0.58, 0.45, note(1760, 0.12, 0.04, 0.1))),
    'flak': lambda: mix(0.8, (0, 0.8, servo(0.35, 200, 620)), (0.3, 0.9, ratchet(8, 1250, 0.038))),
}

def shotgun(p, k, tail, *echo): return lambda: slap(crack(p, k, tail), *(echo or ((0.09, 0.22, 1800), (0.17, 0.12, 1000))))
def rounds(n, gap, p, k): return lambda: slap(mix(n * gap + 0.12, *[(i * gap, 1.0 - 0.1 * (i % 2), crack(p * (1 + rng.random() * 0.03), k, 0.09)) for i in range(n)]), (0.09, 0.18, 1700))
def heavy(p, k, d, *echo): return lambda: slap(gun(p, k, d), *echo)
def fly(d, peak, tail, lid=0, f=400): return lambda: room(mix(d + 0.1, *([(0, 0.5, clank(0.25, f, 0.05))] if lid else []), (0.04 if lid else 0, 1.0, whoosh(d, peak, tail))), 0.4, 0.2, 2600)
SHOT = {   # quroli bor har obyektning otishi: [ovozi, balandligi dB]
    'rifle': (shotgun(1.15, 0.02, 0.12), -28), 'scout': (rounds(2, 0.075, 1.35, 0.013), -29), 'gunboat': (rounds(2, 0.11, 0.72, 0.03), -26), 'turret': (lambda: mix(0.35, (0, 1.0, rounds(2, 0.09, 0.88, 0.024)()), (0.12, 0.2, clank(0.12, 1900, 0.02))), -27),
    'aegis': (lambda: mix(0.35, (0, 0.8, rounds(3, 0.08, 1.5, 0.01)()), (0, 0.7, sweep(0.3, 660, 330, 0.1) * env(0.3, 0.1))), -29), 'flak': (lambda: slap(mix(0.4, *[(i * 0.08, 1.0, mix(0.1, (0, 0.8, crack(0.62, 0.02, 0.09)), (0, 0.8, thump(0.1, 240, 90, 0.025)))) for i in range(3)]), (0.12, 0.25, 1200)), -28),
    'guard': (lambda: slap(mix(0.32, *[(i * 0.05, 1.0, crack(0.9, 0.013, 0.07)) for i in range(4)], (0, 0.3, servo(0.3, 420, 560) * fade(0.3, 0.03, 0.1))), (0.08, 0.15, 1600)), -29), 'drone': (rounds(3, 0.055, 1.6, 0.009), -30),
    'scout_rifle': (rounds(3, 0.07, 1.12, 0.017), -28), 'shadow': (lambda: hush(1), -32), 'scout_shadow': (lambda: mix(0.3, (0, 1.0, hush(2)), (0.03, 0.35, note(1661, 0.15, 0.03, 0))), -31),
    'sniper': (lambda: sniper(1), -21), 'scout_sniper': (lambda: mix(0.9, (0, 1.0, slap(crack(1.3, 0.035, 0.3), (0.11, 0.4, 2600), (0.24, 0.25, 1500))), (0.4, 0.15, clank(0.12, 1900, 0.02))), -22), 'scout_guard': (lambda: slap(mix(0.4, *[(i * 0.045, 1.0, crack(0.78, 0.015, 0.08)) for i in range(5)], (0, 0.3, servo(0.3, 300, 440) * fade(0.3, 0.03, 0.1))), (0.08, 0.15, 1400)), -28),
    'ltank': (heavy(1.12, 0.07, 0.45, (0.14, 0.28, 1200), (0.3, 0.14, 600)), -23), 'htank': (lambda: twin(1), -21), 'cannon': (lambda: cannon(1), -20), 'seafort': (lambda: mix(1.4, (0, 1.0, heavy(0.66, 0.16, 0.9, (0.22, 0.4, 750), (0.5, 0.26, 450))()), (0.1, 0.25, noise(1.0, 400, 3000) * fade(1.0, 0.3, 0.6))), -20),
    'arty': (lambda: arty(2), -21), 'destroyer': (lambda: slap(mix(1.0, (0, 1.0, gun(0.9, 0.09, 0.5)), (0.16, 0.9, gun(0.82, 0.11, 0.6)), (0.2, 0.3, noise(0.7, 400, 3000) * fade(0.7, 0.2, 0.4))), (0.24, 0.35, 800)), -21), 'howitzer': (lambda: mix(1.8, (0, 1.0, heavy(0.48, 0.24, 1.2, (0.28, 0.35, 520), (0.6, 0.25, 320))()), (0.9, 0.12, clank(0.5, 230, 0.12))), -18), 'seismic': (lambda: quake(1), -21),
    'rocket': (fly(0.8, 0.1, 0.2), -24), 'scout_rocket': (fly(0.7, 0.08, 0.16, 1, 620), -24), 'heli': (fly(0.6, 0.06, 0.13), -25), 'jet': (lambda: mix(0.8, (0, 1.0, whoosh(0.7, 0.05, 0.16)), (0, 0.2, sweep(0.6, 2600, 900, 0.3) * fade(0.6, 0.02, 0.4))), -23),
    'cruiser': (fly(1.0, 0.16, 0.26, 1, 300), -23), 'ironshield': (fly(1.05, 0.2, 0.28, 1, 230), -22), 'rtruck': (lambda: salvo(2), -26),
    'grenad': (lambda: nade(1), -26), 'scout_grenad': (lambda: mix(0.45, (0, 1.0, thump(0.3, 250, 80, 0.06)), (0, 0.8, noise(0.2, 200, 1500) * env(0.2, 0.035, 0.001)), (0.16, 0.25, clank(0.15, 900, 0.03))), -25),
    'laser': (lambda: laser(1), -25), 'scorpion': (lambda: zap(2), -27), 'railgun': (lambda: rail(1), -20), 'cryo': (lambda: cryo(1), -30), 'flame': (lambda: flame(1), -27), 'sub': (lambda: torpedo(1), -25), 'bomber': (lambda: bomb(1), -27),
}
OBJ = {}   # ovoz fayli nomi -> yasovchisi
for _k, _q in UNIT.items():
    for _m in ('sel', 'go', 'att'): OBJ[f'{_m}_{_k}'] = _q[_m]
    OBJ[f'new_{_k}'] = lambda k=_k: born(k)
for _k, _q in SITE.items(): OBJ[f'sel_{_k}'] = _q
for _k, _q in SHOT.items(): OBJ[f'shot_{_k}'] = _q[0]
def chord(fs, d): return sum(note(f, d, d / 3, 0.5) + 0.3 * sweep(d, f, f, shape='saw') * env(d, d / 4, 0.03) for f in fs) / len(fs)
def win(v): return room(mix(2.9, (0, 0.7, chord([261.6, 392, 523], 0.4)), (0.2, 0.7, chord([349, 440, 698], 0.4)), (0.4, 0.8, chord([392, 494, 784], 0.45)), (0.65, 1.0, chord([261.6, 523, 659, 784, 1047], 2.2)), *[(at, 0.8, thump(0.8, 105, 45, 0.18)) for at in (0, 0.4, 0.65)], (0.65, 0.3, noise(2.0, 4000, 12000) * env(2.0, 0.5, 0.005))), 1.2, 0.35, 5000)
def lose(v): return room(mix(3.2, (0, 0.8, chord([220, 261.6, 330], 0.6)), (0.42, 0.8, chord([196, 233, 294], 0.6)), (0.84, 0.8, chord([174.6, 207.6, 261.6], 0.7)), (1.3, 1.0, chord([110, 130.8, 164.8, 220], 1.8)), (1.3, 1.0, thump(1.5, 80, 34, 0.4)), (1.3, 0.4, sweep(1.8, 330, 70, 0.8) * fade(1.8, 0.1, 1.0))), 1.2, 0.35, 2500)


GAIN = -10   # hammasiga umumiy: musiqa va eski ovozlarga nisbatan muvozanat
# nomi -> (variantlar soni, balandligi dB: A-egri bo'yicha eng baland 60 ms)
LEVEL = {
    'quake': (1, -22),
    'pulse': (1, -24),
    'hit': (3, -26), 'dirt': (3, -26), 'boom': (3, -20), 'wreck': (3, -19), 'bigboom': (2, -17), 'crumble': (2, -23), 'nuke': (1, -14), 'splash': (2, -24), 'crash': (2, -20), 'botdie': (3, -24), 'timber': (2, -25), 'ram': (1, -21),
    'orbital': (1, -20), 'launch': (1, -18), 'armed': (1, -21),
    'build': (1, -22), 'wall': (1, -24), 'deploy': (1, -21), 'bridge': (1, -23), 'repair': (1, -26), 'sell': (1, -23), 'cash': (1, -28), 'unload': (3, -31), 'capture': (1, -23), 'enter': (1, -25), 'leave': (1, -25), 'takeoff': (1, -24), 'land': (1, -26), 'cloak': (1, -28),
    'rank': (1, -24), 'research': (1, -25), 'upgrade': (1, -22), 'ready': (1, -22), 'goal': (1, -21),
    'click': (1, -30), 'tab': (1, -31), 'talk': (1, -30), 'queue': (1, -28), 'cancel': (1, -28), 'plan': (1, -29), 'error': (1, -26), 'aim': (1, -27), 'stop': (1, -26), 'hold': (1, -25), 'safety': (1, -27), 'march': (1, -26), 'alert': (1, -21), 'win': (1, -18), 'lose': (1, -18),
}
MODE = {'sel': -27, 'go': -26, 'att': -25, 'new': -27}
for _n in OBJ:
    _m, _k = _n.split('_', 1); LEVEL[_n] = (2, SHOT[_k][1]) if _m == 'shot' else (1, MODE[_m])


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
            rng = np.random.default_rng(zlib.crc32(f'{name}{v}'.encode())); x = finish(OBJ[name]() if name in OBJ else globals()[name](v), level)
            if name in OBJ and v > 1: x = np.interp(np.arange(0, len(x) - 1, 1.05), np.arange(len(x)), x)   # ikkinchi varianti sal ingichkaroq
            sr = VSR if name in OBJ and not name.startswith('shot') else SR
            if sr != SR: x = np.fft.irfft(np.fft.rfft(x)[:int(len(x) * sr / SR) // 2 + 1], int(len(x) * sr / SR)) * sr / SR
            with wave.open(str(OUT / (name + ('' if v == 1 else f'_{v}') + '.wav')), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
            s = np.abs(np.fft.rfft(x)); f = np.fft.rfftfreq(len(x), 1 / sr); print(f'{name}_{v}: {len(x) / sr:.2f} s, cho\'qqi {np.abs(x).max():.2f}, markaz {np.sum(s * f) / np.sum(s):.0f} Hz')


if __name__ == '__main__': main()
