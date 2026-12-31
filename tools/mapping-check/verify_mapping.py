# -*- coding: utf-8 -*-
"""Mechanical verification of the Xiaohe mapping against independent sources.

Sources compared:
  A. 小鹤音形 10.9c official code table (primary + full-char) - 官方码表
  B. xhup-lookup / rime-fast-xhup 2026-01 音形码表 (52k entries)
  C. Rime double_pinyin_flypy.schema.yaml speller algebra
  D. pypinyin 0.56 (independent pinyin readings)
  E. Rime luna_pinyin dictionary (independent pinyin readings)
"""
import sys, os, re, json, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
sys.path.insert(0, HERE)
from xiaohe_map import (normalize_pinyin, code_of, decompose, apply_rime_algebra,
                        INITIAL_KEYS, FINAL_KEYS, ZERO_INITIALS, SYLLABIC_NASALS)
from pypinyin import pinyin, Style
from pypinyin.pinyin_dict import pinyin_dict

BASE = os.path.join(HERE, 'research')
OUT = []
def P(*a):
    OUT.append(' '.join(str(x) for x in a))

def load_dict(path):
    rows = []
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('---') or '\t' not in line:
            continue
        p = line.split('\t')
        rows.append(p)
    return rows

prim = load_dict(os.path.join(BASE, 'official-10.9c-primary.dict.yaml'))
full = load_dict(os.path.join(BASE, 'official-10.9c-full-char.dict.yaml'))
xhup = load_dict(os.path.join(BASE, 'xhup-lookup-flypy_chars.dict.yaml'))
luna = load_dict(os.path.join(BASE, 'luna_pinyin.dict.yaml'))

# ---- pinyin readings ------------------------------------------------------
pyp_all = set()
for cp, py in pinyin_dict.items():
    for part in py.split(','):
        s = normalize_pinyin(part)
        if s and re.fullmatch(r'[a-z]+', s) and len(s) <= 7:
            pyp_all.add(s)

luna_char = collections.defaultdict(set)
luna_all = set()
for r in luna:
    w, c = r[0], r[1]
    if len(w) != 1:
        continue
    for syl in c.split(' '):
        s = normalize_pinyin(syl)
        if not s:
            continue
        luna_all.add(s)
        luna_char[w].add(s)

# valid canonical syls (encodable)
valid_all = set()
for s in pyp_all | luna_all:
    if code_of(s) is not None:
        valid_all.add(s)
# add official specials + known edge syllables
valid_all |= {'m', 'n', 'ng', 'yo', 'lo', 'er'}

# ---- official prefix inventory -------------------------------------------
off_entries = []   # (char, code, src)
for srcname, rows in (('primary', prim), ('full', full)):
    for r in rows:
        if len(r[0]) == 1 and len(r[1]) >= 2:
            off_entries.append((r[0], r[1], srcname))
off_pref = {c[:2] for _, c, _ in off_entries}
off_pref_ex = {}
for ch, c, _ in off_entries:
    off_pref_ex.setdefault(c[:2], (ch, c))

canon_codes = {code_of(s): s for s in valid_all if code_of(s)}
P('pypinyin unique syllables:', len(pyp_all), '| luna single-char syllables:', len(luna_all))
P('encodable canonical syllables:', len(valid_all))
P('official distinct prefixes:', len(off_pref), '| canonical distinct codes:', len(canon_codes))
P('official prefixes NOT in canonical set:', sorted(off_pref - set(canon_codes)))
P('canonical codes NOT in official:', sorted(set(canon_codes) - off_pref))

# ---- check official entries against pypinyin + luna -----------------------
def readings_for(ch):
    r = set()
    try:
        for a in pinyin(ch, style=Style.NORMAL, heteronym=True)[0]:
            s = normalize_pinyin(a)
            if s:
                r.add(s)
    except Exception:
        pass
    r |= luna_char.get(ch, set())
    return r

def codes_for_readings(readings):
    out = set()
    for s in readings:
        c = code_of(s)
        if c:
            out.add(c)
    return out

mismatch = []
for ch, code, src in off_entries:
    pref = code[:2]
    rd = readings_for(ch)
    cs = codes_for_readings(rd)
    if pref not in cs:
        mismatch.append((ch, code, sorted(rd), sorted(cs), src))
P('official single-char entries:', len(off_entries), '| unmatched to pypinyin+luna:', len(mismatch))
for m in mismatch[:80]:
    P('  MISMATCH', *m)

# ---- xhup table -----------------------------------------------------------
xhup_entries = []
for r in xhup:
    if '~' not in r[1]:
        continue
    yin = r[1].split('~')[0]
    xhup_entries.append((r[0], yin, r[1]))
xh_pref = {y for _, y, _ in xhup_entries}
P('xhup entries:', len(xhup_entries), '| distinct 音码:', len(xh_pref))
P('xhup 音码 NOT in canonical set:', sorted(xh_pref - set(canon_codes)))
P('xhup special prefixes jv/qv/xv/yv/ad/aj/ac/ew/oz/ef:',
  {p: sum(1 for _, y, _ in xhup_entries if y == p) for p in ('jv','qv','xv','yv','ad','aj','ac','ew','oz','ef')})
xm = []
for ch, yin, code in xhup_entries:
    rd = readings_for(ch)
    cs = codes_for_readings(rd)
    if yin not in cs:
        xm.append((ch, code, sorted(rd), sorted(cs)))
P('xhup entries unmatched to pypinyin+luna:', len(xm))
for m in xm[:60]:
    P('  XHUP-MISMATCH', *m)

# ---- Rime algebra alias analysis ------------------------------------------
alias_map = collections.defaultdict(list)
for s in sorted(valid_all):
    canon = code_of(s)
    accepted = apply_rime_algebra(s)
    extra = sorted(a for a in accepted if a != canon)
    if extra:
        alias_map[canon].append((s, extra))
P('Rime flypy aliases (canonical -> [syllable, extra accepted spellings]):')
for k in sorted(alias_map):
    P(' ', k, alias_map[k])

# ---- target character table ------------------------------------------------
targets = '鱼与雨玉语月元云用有外万王文翁要也夜眼样英为我五一女绿略决句去需学远运永又由鸭压牙呀挖蛙娃洼我握窝卧沃翁嗡问温稳闻王网往望忘万晚完碗湾外歪为位未味卫微威维五物无武务雾舞午误吴乌屋污呜吾梧约思'
target_set = set(targets)
# only keep CJK chars
target_set = {c for c in target_set if '\u4e00' <= c <= '\u9fff'}
P('target chars:', ''.join(sorted(target_set)))
for ch in targets:
    if ch not in target_set:
        continue
    off = [(c, src) for w, c, src in off_entries if w == ch]
    xh = [(c, r[1]) for r in xhup for c in [r[0]] if c == ch]
    rd = readings_for(ch)
    P('TARGET', ch, '| readings:', sorted(rd), '| codes:', sorted(codes_for_readings(rd)), '| official:', off[:8], '| xhup:', xh[:8])

open(os.path.join(BASE, 'report-verify.txt'), 'w', encoding='utf-8').write('\n'.join(OUT))
print('wrote', len(OUT), 'lines')
