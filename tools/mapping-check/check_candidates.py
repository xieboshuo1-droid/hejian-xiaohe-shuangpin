# -*- coding: utf-8 -*-
"""Check every curated (pinyin, char) candidate against independent data."""
import sys, os, re, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
sys.path.insert(0, HERE)
from xiaohe_map import normalize_pinyin, code_of, split_syllable, ZERO_INITIALS, SYLLABIC_NASALS
from candidates import CANDIDATES
from pypinyin import pinyin, Style
from pypinyin.pinyin_dict import pinyin_dict

BASE = os.path.join(HERE, 'research')

def load_dict(path):
    rows = []
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('---') or '\t' not in line:
            continue
        rows.append(line.split('\t'))
    return rows

prim = load_dict(os.path.join(BASE, 'official-10.9c-primary.dict.yaml'))
full = load_dict(os.path.join(BASE, 'official-10.9c-full-char.dict.yaml'))
xhup = load_dict(os.path.join(BASE, 'xhup-lookup-flypy_chars.dict.yaml'))
luna = load_dict(os.path.join(BASE, 'luna_pinyin.dict.yaml'))

off = collections.defaultdict(set)
for rows in (prim, full):
    for r in rows:
        if len(r[0]) == 1 and len(r[1]) >= 2:
            off[r[0]].add(r[1][:2])
xh = collections.defaultdict(set)
for r in xhup:
    if '~' in r[1]:
        xh[r[0]].add(r[1].split('~')[0])
luna_r = collections.defaultdict(set)
for r in luna:
    if len(r[0]) == 1:
        for s in r[1].split(' '):
            luna_r[r[0]].add(normalize_pinyin(s))

def pyp_readings(ch):
    try:
        return {normalize_pinyin(a) for a in pinyin(ch, style=Style.NORMAL, heteronym=True)[0]}
    except Exception:
        return set()

problems = []
rows = []
for pinyin_in, ch in CANDIDATES:
    norm = normalize_pinyin(pinyin_in)
    code = code_of(norm)
    if not code or len(code) != 2:
        problems.append(('UNENCODABLE', pinyin_in, ch, norm, code))
        continue
    pyp = pyp_readings(ch)
    lr = luna_r.get(ch, set())
    o = off.get(ch, set())
    x = xh.get(ch, set())
    ok_pyp = norm in pyp
    ok_luna = norm in lr
    ok_off = code in o
    ok_xh = code in x
    rows.append((pinyin_in, norm, ch, code, ok_pyp, ok_luna, ok_off, ok_xh, sorted(o), sorted(x), sorted(pyp)))
    if not (ok_pyp or ok_luna):
        problems.append(('PINYIN-MISMATCH', pinyin_in, ch, norm, code, sorted(pyp), sorted(lr)))
    if not (ok_off or ok_xh):
        problems.append(('CODE-UNCORROBORATED', pinyin_in, ch, norm, code, sorted(o), sorted(x), sorted(pyp), sorted(lr)))

print('candidates:', len(CANDIDATES), '| encodable:', len(rows))
print('problems:', len(problems))
for p in problems:
    print(' ', p)
# coverage summary
both = sum(1 for r in rows if r[6] and r[7])
off_only = sum(1 for r in rows if r[6] and not r[7])
xh_only = sum(1 for r in rows if r[7] and not r[6])
print('corroboration: both official+xhup =', both, '| official only =', off_only, '| xhup only =', xh_only)
# show xhup-only and official-only
for r in rows:
    if r[7] and not r[6]:
        print('  XHUP-ONLY', r[0], r[2], r[3], 'off=', r[8], 'xh=', r[9])
    if r[6] and not r[7]:
        print('  OFFICIAL-ONLY', r[0], r[2], r[3], 'off=', r[8], 'xh=', r[9])
