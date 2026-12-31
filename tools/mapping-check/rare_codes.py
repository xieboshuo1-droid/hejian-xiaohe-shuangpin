import sys, re, collections
sys.path.insert(0, r"xiaohe-shuangpin/tools/mapping-check")
sys.path.insert(0, r"xiaohe-shuangpin/tools/mapping-check/.pylib")
from xiaohe_map import normalize_pinyin, code_of, split_syllable
from pypinyin.pinyin_dict import pinyin_dict
base = r"xiaohe-shuangpin/tools/mapping-check/research"
def load(path):
    rows=[]
    for line in open(path, encoding='utf-8'):
        line=line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('---') or '\t' not in line: continue
        rows.append(line.split('\t'))
    return rows
prim=load(base+'/official-10.9c-primary.dict.yaml'); full=load(base+'/official-10.9c-full-char.dict.yaml')
off=set()
for rows in (prim, full):
    for r in rows:
        if len(r[0])==1 and len(r[1])>=2: off.add(r[1][:2])
syls=set()
for cp, py in pinyin_dict.items():
    for part in py.split(','):
        s=normalize_pinyin(part)
        if s and re.fullmatch(r'[a-z]+', s) and len(s)<=7 and code_of(s): syls.add(s)
for r in load(base+'/luna_pinyin.dict.yaml'):
    if len(r[0])==1:
        for x in r[1].split(' '):
            s=normalize_pinyin(x)
            if s and code_of(s): syls.add(s)
bycode=collections.defaultdict(set)
for s in syls: bycode[code_of(s)].add(s)
missing = sorted(set(bycode)-off)
for c in missing:
    print(c, '->', sorted(bycode[c]))
print('official-only:', sorted(off-set(bycode)))
