"""match=N[:old|:eco[-o'chirilgan taktika]] natijalari (tests/output/*.log).
Eski AI ga qarshi g'alabalar kamida 65% bo'lishi kerak. eco: 10-daqiqadagi mulk ustunligi (log2, tomonlar juftlangan) va uning xatosi."""
import glob, re, statistics as st, sys
r = [float(m) for f in glob.glob('godot/tests/output/match=*.log') if re.search(r'match=\d+\.log$', f) for m in re.findall(r'natija ([\d.]+)', open(f).read())]
g = {}
for f in glob.glob('godot/tests/output/match=*:eco*.log'):
    v = [float(m) for m in re.findall(r'ustunlik ([-+\d.]+)', open(f).read())]
    if len(v) == 2: g.setdefault(re.search(r'eco-?([\w,]*)', f).group(1), []).append(sum(v) / 2)
for k, v in sorted(g.items()):
    print(f'taktikasiz AI ga qarshi{", " + k + " siz" if k else ""}: ustunlik {st.mean(v):+.2f} ± {st.stdev(v) / len(v) ** .5 if len(v) > 1 else 0:.2f} ({len(v)} juft)')
if r: print(f'eski AI ga qarshi: {sum(r):g} / {len(r)} = {sum(r) / len(r):.0%}')
sys.exit(bool(r) and sum(r) / len(r) < 0.65)
