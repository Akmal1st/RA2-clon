#!/usr/bin/env python3
"""Yer belgilari (ötloq, gul, tosh, yoriq): 7x4 piksel-art -> terrain.gdshader dagi STAMP massivi.
l: yorug', d: to'q, f: gul rangi. Ishlatish: python3 tools/godot-stamps.py (shaderni joyida yangilaydi)"""
import re, pathlib
ART = [
    # 0-3 maysa va o'rmon
    "..l..l. l.ldl.. dllld.. .dddd..", ".l...l. .ld.l.. .dlld.. ..ddd..", "....... .l.l... .dld... ..dd...", "....... .f...f. .d.f.d. ...d...",
    # 4-7 qum
    "....... ..ll... .lldd.. ..ddd..", "....... .l..... .d..ll. ....dd.", "....... l.l.l.. .lll... ..d....", "....... ..l.... ..d..l. .....d.",
    # 8-11 shag'al
    "d...... .dd.... ...d... ...ldd.", "..lll.. .llldd. .llddd. ..ddd..", "....... .ll.... .dd.ll. ....dd.", "....d.. ..dd... .d..... .l.....",
    # 12-15 ötloq, ikkinçi qatlam: beda, baland ot, uç gul, toşça
    ".l..l.. ldlldl. .d..d.. .......", "...l... .l.l.l. .l.d.l. .dddd..", ".f..... .d.f.f. .d.d.d. ..ddd..", "....... ..ll... .lldd.. ..dd...",
    # 16-19 qum: şox, suyak rangli toş, iz, quruq ot
    "l....l. .dll.d. ...ddd. .......", "....... .l..ll. .d..dd. .......", "....... .dd..dd ....... .......", "l..l..l .l.l.l. ..dld.. ...d...",
    # 20-23 şağal: mayda toşlar, uçli toş, moxli toş, yoriq
    ".ll..l. .dd..d. ...l... ...d...", "...l... ..lld.. .lldd.. .dddd..", "..ff... .flld.. .lldd.. ..ddd..", "d...... .d...d. ..ddd.. ....d..",
    # 24-27 örmon: paporotnik, qöziqorin, şox, yaproqlar
    "l..l..l .ldldl. ..ldl.. ...d...", "..fff.. .fffff. ...l... ...d...", "....... d....l. .ddddd. ...d...", ".l...f. .....d. ..f.... l.d..l.",
]
rows = []
for a in ART:
    r = a.split()
    assert len(r) == 4 and all(len(x) == 7 for x in r), a
    s = "".join(r)
    rows.append(", ".join("0x%07x" % sum(1 << i for i, c in enumerate(s) if c == ch) for ch in "ldf"))
p = pathlib.Path(__file__).parent.parent / "godot/shaders/terrain.gdshader"
t = p.read_text()
new = "const int STAMP[%d] = {\n\t%s\n};" % (len(ART) * 3, ",\n\t".join(rows))
t, n = re.subn(r"const int STAMP\[\d+\] = \{.*?\};", new, t, flags=re.S)
assert n == 1
p.write_text(t)
