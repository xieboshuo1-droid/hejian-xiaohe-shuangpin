import sys, collections
sys.path.insert(0, r"xiaohe-shuangpin/tools/mapping-check")
sys.path.insert(0, r"xiaohe-shuangpin/tools/mapping-check/.pylib")
from xiaohe_map import normalize_pinyin, code_of, split_syllable, ZERO_INITIALS
from candidates import CANDIDATES
finals = collections.Counter(); inits = collections.Counter(); zero = collections.Counter()
for py, ch in CANDIDATES:
    n = normalize_pinyin(py); c = code_of(n)
    if n in ZERO_INITIALS:
        zero[n]+=1
        finals[n]+=1
        inits['']+=1
    else:
        ini, fin = split_syllable(n)
        inits[ini]+=1
        # canonical final label
        f = fin
        if ini in 'jqxy' and fin=='u': f='u'
        finals[f]+=1
print('initials coverage:', len([k for k in inits if k!='']), sorted(inits.items()))
print('finals coverage (written):', len(finals), sorted(finals.items()))
print('zero:', sorted(zero.items()))
