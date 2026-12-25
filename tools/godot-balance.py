"""Balans jadvali: tests/output/matrix=*.log dagi teng pulli duellardan. Qator birlikning ustun ustidan natijasi (-1..+1).
Shart: hech kim hammani yengmaydi, har birining kamida bitta aniq kuchli raqibi va bitta aniq o'ljasi bor."""
import glob, json, os, sys
W = 0.25   # aniq ustunlik
r = {}
for f in sorted(glob.glob('godot/tests/output/matrix=*.log'), key=os.path.getmtime):
    for l in open(f):
        if l.startswith('juft '):
            _, a, b, v = l.split()
            r[a, b] = float(v); r[b, a] = -float(v)
order = ['rifle', 'rocket', 'grenad', 'sniper', 'shadow', 'guard', 'scout', 'ltank', 'htank', 'arty', 'laser', 'flame', 'cryo', 'rtruck', 'heli', 'scout_rifle', 'scout_rocket', 'scout_grenad', 'scout_sniper', 'scout_guard', 'aegis', 'seismic', 'scorpion']
n = len(order)
if len(r) != n * (n - 1): sys.exit(f'XATO: jadval to\'liq emas ({len(r)} / {n * (n - 1)})')
print(' ' * 13 + ''.join(f'{k.replace('scout_', '+')[:6]:>7}' for k in order) + '  yutadi yutqazadi')
bad = 0
SUPPORT = {'shadow', 'aegis'}   # ko'rinmas razvedkachi: nishonni belgilaydi; Gumbaz mashinasi boshqalarni yopadi: yakka jang uchun emas
bal = json.load(open('godot/data/balance.json'))
units = bal['UNITS'] | bal['CREWS']
for a in order:
    win = [b for b in order if b != a and r[a, b] > W]
    lose = [b for b in order if b != a and r[a, b] < -W]
    note = '' if win and lose or a in SUPPORT else '  XATO: ' + ('kuchli raqibi yo\'q' if win else 'hech kimni yengmaydi')
    # o'yinchiga ko'rsatiladigan 'Kuchli / Kuchsiz' yozuvi jadvalga mos bo'lsin
    lie = [b for b in units.get(a, {}).get('strong', []) if b not in win] + [b for b in units.get(a, {}).get('weak', []) if b not in lose]
    if lie: note += '  XATO: izoh noto\'g\'ri: ' + ', '.join(lie)
    bad += bool(note)
    print(f'{a:13}' + ''.join('      .' if a == b else f'{r[a, b]:+7.2f}' for b in order) + f'{len(win):8}{len(lose):10}{note}')
sys.exit(bad > 0)
