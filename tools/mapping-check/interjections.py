import sys
sys.path.insert(0, r"xiaohe-shuangpin/tools/mapping-check/.pylib")
from pypinyin import pinyin, Style
base = r"xiaohe-shuangpin/tools/mapping-check/research"
def load(path):
    rows=[]
    for line in open(path, encoding='utf-8'):
        line=line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('---') or '\t' not in line: continue
        rows.append(line.split('\t'))
    return rows
luna=load(base+'/luna_pinyin.dict.yaml'); prim=load(base+'/official-10.9c-primary.dict.yaml'); full=load(base+'/official-10.9c-full-char.dict.yaml'); xh=load(base+'/xhup-lookup-flypy_chars.dict.yaml')
for ch in '呣呒嗯唔哼噷诶欸鞥咯哟唷':
    print(ch, '| pyp:', pinyin(ch, style=Style.NORMAL, heteronym=True)[0], '| luna:', [r[1] for r in luna if r[0]==ch], '| prim:', [r[1] for r in prim if r[0]==ch], '| full:', [r[1] for r in full if r[0]==ch], '| xhup:', [r[1] for r in xh if r[0]==ch])
