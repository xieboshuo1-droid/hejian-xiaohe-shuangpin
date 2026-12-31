import collections
base = r"xiaohe-shuangpin/tools/mapping-check/research"
def load(path):
    rows=[]
    for line in open(path, encoding='utf-8'):
        line=line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('---') or '\t' not in line: continue
        p=line.split('\t'); rows.append(p)
    return rows
for name in ('xhup-lookup-flypy_chars.dict.yaml','xhup-lookup-flypy_chars_ext.dict.yaml'):
    rows=load(base+'/'+name)
    codes=collections.Counter()
    for r in rows:
        if '~' in r[1]: codes[r[1].split('~')[0]]+=1
    print(name, 'rows', len(rows), 'distinct codes', len(codes))
    print('  special:', {p:codes.get(p,0) for p in ('jv','qv','xv','yv','ad','aj','ac','ew','oz','ef','om','on','og','ng','lo','yo')})
    for ch in '鱼与雨玉语月元云用有外万王文翁要也女绿略决句去需学远运永又由':
        m=[r[1] for r in rows if r[0]==ch]
        if m: print(' ', ch, m[:4])
