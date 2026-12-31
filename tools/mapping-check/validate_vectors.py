# -*- coding: utf-8 -*-
"""Independent structural + rule validator for tests/xiaohe-vectors.json.

Run: python tools/mapping-check/validate_vectors.py
(Does not rebuild the JSON; intended for CI / the engine team.)
"""
import sys, os, json, re, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from xiaohe_map import (normalize_pinyin, code_of, split_syllable, INITIAL_KEYS,
                        FINAL_KEYS, ZERO_INITIALS)

JSON_PATH = os.path.abspath(os.path.join(HERE, '..', '..', 'tests', 'xiaohe-vectors.json'))
d = json.load(open(JSON_PATH, encoding='utf-8'))
errs = []
def check(cond, msg):
    if not cond:
        errs.append(msg)

# required top-level keys
for k in ('scheme', 'finals', 'initialKeys', 'syllables', 'zeroInitials', 'tricky'):
    check(k in d, 'missing top-level key ' + k)
check(d.get('scheme') == 'xiaohe', 'scheme != xiaohe')
check(len(d['initialKeys']) == 23, 'initialKeys count != 23')
for ini in ('zh', 'ch', 'sh'):
    check(d['initialKeys'].get(ini) == {'zh': 'v', 'ch': 'i', 'sh': 'u'}[ini], 'initial key ' + ini)
check(d['initialKeys'].get('y') == 'y' and d['initialKeys'].get('w') == 'w', 'y/w must be initials')
check(len(d['finals']) == 35, 'finals count != 35 (34 keyed + er)')
final_names = [f['final'] for f in d['finals']]
check('er' in final_names and [f for f in d['finals'] if f['final'] == 'er'][0]['key'] is None, 'er special')
for f in d['finals']:
    check(len(f['examples']) >= 2, 'final %s has <2 examples' % f['final'])
    if f['key'] is not None:
        for ex in f['examples']:
            check(len(ex['code']) == 2 and ex['code'][1] == f['key'], 'final example key mismatch: %s %s' % (f['final'], ex))

# finals map
FKEY = {}
for f in d['finals']:
    if f['key']:
        FKEY[f['final']] = f['key']
check(FKEY.get('ü') == 'v' and FKEY.get('üe') == 't' and FKEY.get('üan') == 'r' and FKEY.get('ün') == 'y', 'ü finals keys')
check(FKEY.get('uang') == 'l' and FKEY.get('iang') == 'l' and FKEY.get('uai') == 'k' and FKEY.get('ing') == 'k', 'shared keys')

# syllables
syl = d['syllables']
check(len(syl) >= 120, 'syllables < 120')
seen = set()
init_cov = collections.Counter()
fin_cov = collections.Counter()
zero_cov = collections.Counter()
for e in syl:
    key = (e['pinyin'], e['char'])
    check(key not in seen, 'duplicate syllable vector ' + str(key))
    seen.add(key)
    check(e['code'] == e['initialKey'] + e['finalKey'], 'code != initialKey+finalKey: ' + str(key))
    check(e['pinyinAscii'] == normalize_pinyin(e['pinyin']), 'pinyinAscii mismatch: ' + str(key))
    if e['zeroInitial']:
        zero_cov[e['pinyin']] += 1
        check(e['initial'] == '', 'zero-initial must have initial "": ' + str(key))
        check(e['code'] == ZERO_INITIALS.get(e['pinyin']), 'zero code mismatch: ' + str(key))
        check(e['final'] == e['pinyin'], 'zero-initial final must be whole syllable: ' + str(key))
        check(e['initialKey'] == e['code'][0] and e['finalKey'] == e['code'][1], 'zero keys must be pressed keys: ' + str(key))
    else:
        init_cov[e['initial']] += 1
        fin_cov[e['final']] += 1
        check(e['finalKey'] == FKEY.get(e['final']), 'finalKey != finals table key: ' + str(key))
        check(e['finalKey'] == FINAL_KEYS.get(e['final']), 'finalKey != xiaohe_map FINAL_KEYS: ' + str(key))
        check(e['initialKey'] == INITIAL_KEYS.get(e['initial']), 'initialKey mismatch: ' + str(key))
        check(e['code'] == code_of(e['pinyinAscii']), 'code != rule code: ' + str(key))
        # writtenFinal check: normalize ü->v and strip initial from pinyinAscii
        ini, wr = split_syllable(e['pinyinAscii'])
        check(ini == e['initial'], 'initial split mismatch: ' + str(key))
        check(e['writtenFinal'].replace('ü', 'v') == wr, 'writtenFinal mismatch: ' + str(key))

check(set(init_cov) == set(INITIAL_KEYS), 'not all 23 initials covered: ' + str(set(INITIAL_KEYS) - set(init_cov)))
check(set(zero_cov) == set(ZERO_INITIALS), 'not all 12 zero initials covered: ' + str(set(ZERO_INITIALS) - set(zero_cov)))
for fn in final_names:
    if fn != 'er':
        check(fin_cov[fn] >= 2, 'final %s has <2 syllable examples (%d)' % (fn, fin_cov[fn]))
    else:
        check(zero_cov['er'] >= 2, 'er has <2 examples')

# zeroInitials
check(len(d['zeroInitials']) == 12, 'zeroInitials count != 12')
for z in d['zeroInitials']:
    check(z['code'] == ZERO_INITIALS.get(z['pinyin']), 'zeroInitials code mismatch: ' + z['pinyin'])
    check(z['code'] == z['initialKey'] + z['finalKey'], 'zeroInitials keys: ' + z['pinyin'])
    check(z['initial'] == '', 'zeroInitials initial must be "": ' + z['pinyin'])
    for ex in z['examples']:
        check(any(e['pinyin'] == z['pinyin'] and e['char'] == ex for e in syl), 'zero example not in syllables: %s %s' % (z['pinyin'], ex))

# tricky
for t in d['tricky']:
    check(t['code'] == t['initialKey'] + t['finalKey'], 'tricky keys: %s %s' % (t['pinyin'], t['char']))
    check(t['code'] == code_of(t['pinyinAscii'] if 'pinyinAscii' in t else normalize_pinyin(t['pinyin'])), 'tricky code: %s %s' % (t['pinyin'], t['char']))
    check(any(e['pinyin'] == t['pinyin'] and e['char'] == t['char'] and e['code'] == t['code'] for e in syl), 'tricky not in syllables: %s %s' % (t['pinyin'], t['char']))
    check('evidence' in t and t['evidence'], 'tricky missing evidence: %s %s' % (t['pinyin'], t['char']))
    if t.get('codeAliases'):
        for al in t['codeAliases']:
            check(len(al) == 2 and al != t['code'], 'bad alias: %s %s %s' % (t['pinyin'], t['char'], al))

# key layout
check(len(d['keyLayout']) == 26, 'keyLayout != 26')
layout_keys = {k['key'] for k in d['keyLayout']}
check(layout_keys == set('abcdefghijklmnopqrstuvwxyz'), 'keyLayout keys')
multi = [k['key'] for k in d['keyLayout'] if k['multiFinal']]
check(multi == ['k', 'l', 'o', 'r', 's', 'v', 'x', 'y'] or set(multi) == set('klor svxy'.replace(' ', '')), 'multiFinal keys: ' + str(multi))

# key facts requested by task
codes = {}
for e in syl:
    codes.setdefault(e['pinyin'], set()).add(e['code'])
expect = {
    'yao': 'yc', 'ye': 'ye', 'you': 'yz', 'yan': 'yj', 'yang': 'yh', 'yong': 'ys',
    'wai': 'wd', 'wan': 'wj', 'wang': 'wh', 'wen': 'wf', 'weng': 'wg', 'wei': 'ww',
    'wo': 'wo', 'wu': 'wu', 'yi': 'yi', 'yu': 'yu', 'yue': 'yt', 'yuan': 'yr',
    'yun': 'yy', 'ying': 'yk', 'ai': 'ai', 'an': 'an', 'ang': 'ah', 'en': 'en',
    'er': 'er', 'yo': 'yo', 'lo': 'lo', 'nü': 'nv', 'lü': 'lv', 'lüe': 'lt',
    'nüe': 'nt', 'ju': 'ju', 'qu': 'qu', 'xu': 'xu', 'jue': 'jt', 'que': 'qt',
    'xue': 'xt', 'juan': 'jr', 'quan': 'qr', 'xuan': 'xr', 'jun': 'jy', 'qun': 'qy',
    'xun': 'xy', 'ya': 'ya', 'wa': 'wa', 'che': 'ie', 'chu': 'iu', 'shu': 'uu',
    'zhu': 'vu', 'zhi': 'vi', 'chi': 'ii', 'shi': 'ui', 'kuai': 'kk', 'chuang': 'il',
    'shuang': 'ul', 'zang': 'zh', 'cang': 'ch', 'sang': 'sh', 'neng': 'ng',
}
for py, code in expect.items():
    if py in codes:
        check(code in codes[py], 'expected %s -> %s, got %s' % (py, code, codes[py]))
    else:
        check(False, 'expected pinyin missing from syllables: ' + py)

# no forbidden canonical yv/jv/qv/xv or ad/aj/... codes in canonical code fields
for e in syl + d['tricky']:
    check(e['code'] not in ('yv', 'jv', 'qv', 'xv', 'ad', 'aj', 'ac', 'ew', 'oz', 'ef'), 'non-canonical code used as canonical: ' + str(e['pinyin']) + ' ' + e['code'])

# sources
check(len(d['sources']) >= 15, 'sources < 15')
urls = [s['url'] for s in d['sources']]
for must in ('kancloud.cn/flypy/xhrm/3245086', 'rime/rime-double-pinyin', 'jqtmviyu/flypy', 'cyriusweng/xhup-lookup', 'bilibili.com/opus/811746680062869529', 'qingjian-team/qingjian/issues/422', 'dd1000001000/zhiyi_ime/issues/49'):
    check(any(must in u for u in urls), 'missing source: ' + must)

print('validated:', JSON_PATH)
print('syllables:', len(syl), '| initials:', len(init_cov), '| zeroInitials:', len(d['zeroInitials']), '| finals:', len(d['finals']), '| tricky:', len(d['tricky']), '| keyLayout:', len(d['keyLayout']), '| sources:', len(d['sources']))
print('final coverage:', dict(sorted(fin_cov.items())))
if errs:
    print('ERRORS:', len(errs))
    for e in errs[:50]:
        print(' -', e)
    sys.exit(1)
print('OK: all invariants pass')
