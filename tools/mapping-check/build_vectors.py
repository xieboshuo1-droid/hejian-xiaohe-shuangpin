# -*- coding: utf-8 -*-
"""Build tests/xiaohe-vectors.json for the Xiaohe Shuangpin trainer.

Every vector is verified against:
  * the canonical rules in xiaohe_map.py
  * pypinyin + Rime luna_pinyin readings
  * 小鹤音形 10.9c official code table (音码 prefix)
  * xhup-lookup / rime-fast-xhup 2026-01 音码 (core + extended tables)
and cross-checked with Rime double_pinyin_flypy's speller algebra.
"""
import sys, os, re, json, collections, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
sys.path.insert(0, HERE)
from xiaohe_map import (normalize_pinyin, code_of, split_syllable, decompose,
                        apply_rime_algebra, INITIAL_KEYS, FINAL_KEYS,
                        ZERO_INITIALS, SYLLABIC_NASALS, RIME_ALGEBRA,
                        INITIALS_ORDER)
from candidates import CANDIDATES
from pypinyin import pinyin, Style
from pypinyin.pinyin_dict import pinyin_dict

BASE = os.path.join(HERE, 'research')
OUT_PATH = os.path.abspath(os.path.join(HERE, '..', '..', 'tests', 'xiaohe-vectors.json'))

# ---------------- load independent data -----------------------------------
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
xhup_ext = load_dict(os.path.join(BASE, 'xhup-lookup-flypy_chars_ext.dict.yaml'))
luna = load_dict(os.path.join(BASE, 'luna_pinyin.dict.yaml'))

off_codes = collections.defaultdict(set)
off_raw = collections.defaultdict(list)
for rows in (prim, full):
    for r in rows:
        if len(r[0]) == 1 and len(r[1]) >= 2:
            off_codes[r[0]].add(r[1][:2])
            off_raw[r[0]].append(r[1])

xh_codes = collections.defaultdict(set)
xh_raw = collections.defaultdict(list)
for rows in (xhup, xhup_ext):
    for r in rows:
        if '~' in r[1]:
            yin = r[1].split('~')[0]
            xh_codes[r[0]].add(yin)
            xh_raw[r[0]].append(r[1])

luna_char = collections.defaultdict(set)
luna_all = set()
for r in luna:
    if len(r[0]) == 1:
        for s in r[1].split(' '):
            ns = normalize_pinyin(s)
            if ns:
                luna_all.add(ns)
                luna_char[r[0]].add(ns)

def pyp_readings(ch):
    try:
        return {normalize_pinyin(a) for a in pinyin(ch, style=Style.NORMAL, heteronym=True)[0]}
    except Exception:
        return set()

# official table stats (for verification block)
off_entries = [(w, c) for rows in (prim, full) for w, c, *_ in rows if len(w) == 1 and len(c) >= 2]
off_prefixes = {c[:2] for _, c in off_entries}
off_mismatch = []
for ch, c in off_entries:
    pref = c[:2]
    codes = set()
    for s in pyp_readings(ch) | luna_char.get(ch, set()):
        cc = code_of(s)
        if cc:
            codes.add(cc)
    if pref not in codes:
        off_mismatch.append((ch, c))

xh_all = [(r[0], r[1].split('~')[0]) for rows in (xhup, xhup_ext) for r in rows if '~' in r[1]]
xh_prefixes = {y for _, y in xh_all}
xh_alias_counts = {p: sum(1 for _, y in xh_all if y == p)
                   for p in ('jv', 'qv', 'xv', 'yv', 'ad', 'aj', 'ac', 'ew', 'oz', 'ef')}
off_alias_counts = {p: sum(1 for _, c in off_entries if c.startswith(p))
                    for p in ('jv', 'qv', 'xv', 'yv', 'ad', 'aj', 'ac', 'ew', 'oz', 'ef')}

# ---------------- helpers --------------------------------------------------
def display_written(written):
    return {'v': 'ü', 've': 'üe'}.get(written, written)

def canonical_final(initial, written):
    """Map written remainder to the canonical final-table name that yields the key."""
    if initial in 'jqxy' and written in ('ue', 'uan', 'un'):
        return {'ue': 'üe', 'uan': 'üan', 'un': 'ün'}[written]
    if written == 'v':
        return 'ü'
    if written == 've':
        return 'üe'
    return written

PHONO = {
    ('y', 'a'): 'ia', ('y', 'ao'): 'iao', ('y', 'e'): 'ie', ('y', 'ou'): 'iou',
    ('y', 'an'): 'ian', ('y', 'ang'): 'iang', ('y', 'ong'): 'iong', ('y', 'u'): 'ü',
    ('w', 'a'): 'ua', ('w', 'ai'): 'uai', ('w', 'an'): 'uan', ('w', 'ang'): 'uang',
    ('w', 'ei'): 'uei', ('w', 'en'): 'uen', ('w', 'eng'): 'ueng', ('w', 'o'): 'uo',
    ('j', 'u'): 'ü', ('q', 'u'): 'ü', ('x', 'u'): 'ü',
}
ZERO_ALIAS = {'ai': 'ad', 'ei': 'ew', 'ao': 'ac', 'ou': 'oz', 'an': 'aj', 'en': 'ef'}

def aliases_for(norm, initial, written, is_zero):
    if is_zero:
        return [ZERO_ALIAS[norm]] if norm in ZERO_ALIAS else []
    if initial in 'jqxy' and written == 'u':
        return [initial + 'v']
    return []

SPECIAL_NOTES = {
    ('er', '儿'): 'Special: er is not one of the 34 keyed finals. It is one of the 12 zero-initial syllables; the two-letter zero-initial rule keeps it as er (e zero-initial + r literal).',
    ('eng', '鞥'): 'Only common zero-initial eng character is 鞥 (ēng); rare. Official 10.9c primary/full omit it; xhup has eg~gc; Rime flypy maps eng→eg.',
    ('ei', '诶'): '诶 is not in official 10.9c primary/full; xhup has ei~yu (also xi~yu); luna/pypinyin give ei. Standard zero-initial two-letter form ei.',
    ('en', '嗯'): 'Here 嗯 uses its en reading (official 10.9c enkx; xhup en~kx). Its interjection readings n/ng map to official on/og or xhup ng; see edgeCases.',
    ('yo', '哟'): 'y + o = yo. Official 10.9c 哟 yoku; xhup yo~ku. Not yc/ys.',
    ('yo', '唷'): 'y + o = yo. Official 10.9c 唷 yoko; xhup yo~ko.',
    ('lo', '咯'): 'l + o = lo. 咯 has readings ge/ka/lo/luo; official 10.9c 咯 lok/lokk; xhup lo~kk. luo also maps to lo because the o key holds o/uo.',
}

def make_entry(pinyin_in, ch):
    norm = normalize_pinyin(pinyin_in)
    code = code_of(norm)
    if not code or len(code) != 2:
        raise ValueError('unencodable candidate: %r %r' % (pinyin_in, ch))
    is_zero = norm in ZERO_INITIALS
    if is_zero:
        initial = ''
        written = norm
        final = norm
        initial_key = code[0]
        final_key = code[1]
        phono = None
    else:
        initial, written = split_syllable(norm)
        final = canonical_final(initial, written)
        initial_key = INITIAL_KEYS[initial]
        final_key = FINAL_KEYS[final]
        phono = PHONO.get((initial, written))
        if phono == final:
            phono = None
    if code != initial_key + final_key:
        raise ValueError('code != initialKey+finalKey for %r %r: %s vs %s+%s' %
                         (pinyin_in, ch, code, initial_key, final_key))
    entry = {
        'pinyin': pinyin_in,
        'pinyinAscii': norm,
        'char': ch,
        'initial': initial,
        'final': final,
        'writtenFinal': display_written(written) if not is_zero else norm,
        'initialKey': initial_key,
        'finalKey': final_key,
        'code': code,
        'zeroInitial': is_zero,
    }
    if phono:
        entry['phonologicalFinal'] = phono
    al = aliases_for(norm, initial, written, is_zero)
    if al:
        entry['codeAliases'] = al
        if not is_zero:
            entry['note'] = ('Official canonical code %s; phonologically ü after %s, but written u and encoded on the u key. '
                             '%s alias is compatibility-only (Rime/Sogou/WeChat); official 10.9c has no %s prefix.'
                             % (code, initial, al[0], al[0]))
        else:
            entry['note'] = ('Official zero-initial form %s. Rime flypy also derives %s (preedit maps it back); '
                             'compatibility only — official 10.9c/xhup have no %s prefix.'
                             % (code, al[0], al[0]))
    elif (norm, ch) in SPECIAL_NOTES:
        entry['note'] = SPECIAL_NOTES[(norm, ch)]
    return entry

# ---------------- validate candidates -------------------------------------
entries_by_pair = {}
entries_by_norm_char = {}
for pinyin_in, ch in CANDIDATES:
    norm = normalize_pinyin(pinyin_in)
    code = code_of(norm)
    pyp = pyp_readings(ch)
    lr = luna_char.get(ch, set())
    if norm not in pyp and norm not in lr:
        raise ValueError('pinyin reading not corroborated: %r %r (pyp=%s luna=%s)' % (pinyin_in, ch, sorted(pyp), sorted(lr)))
    if code not in off_codes.get(ch, set()) and code not in xh_codes.get(ch, set()):
        raise ValueError('code not corroborated: %r %r code=%s off=%s xh=%s' % (pinyin_in, ch, code, sorted(off_codes.get(ch, set())), sorted(xh_codes.get(ch, set()))))
    e = make_entry(pinyin_in, ch)
    entries_by_pair[(pinyin_in, ch)] = e
    entries_by_norm_char[(norm, ch)] = e

# ---------------- finals table -------------------------------------------
KEYCAP = {
    'q': 'iu', 'w': 'ei', 'e': 'e', 'r': 'uan', 't': 'ue / üe', 'y': 'un',
    'u': 'u', 'i': 'i', 'o': 'o / uo', 'p': 'ie', 'a': 'a', 's': 'ong / iong',
    'd': 'ai', 'f': 'en', 'g': 'eng', 'h': 'ang', 'j': 'an', 'k': 'uai / ing',
    'l': 'iang / uang', 'z': 'ou', 'x': 'ia / ua', 'c': 'ao', 'v': 'ui / ü',
    'b': 'in', 'n': 'iao', 'm': 'ian',
}
FINAL_EXAMPLES = {
    'a': [('ta', '他'), ('da', '大'), ('ma', '妈'), ('sha', '沙'), ('cha', '查'), ('ya', '鸭'), ('wa', '挖')],
    'o': [('bo', '波'), ('po', '婆'), ('mo', '摸'), ('wo', '我'), ('wo', '窝')],
    'e': [('ge', '歌'), ('he', '河'), ('che', '车'), ('ye', '也'), ('ye', '夜')],
    'i': [('ni', '你'), ('bi', '比'), ('zhi', '知'), ('chi', '吃'), ('shi', '是'), ('ri', '日'), ('zi', '字'), ('ci', '词'), ('si', '思'), ('yi', '一')],
    'u': [('bu', '不'), ('shu', '书'), ('chu', '出'), ('zhu', '住'), ('yu', '鱼'), ('ju', '居'), ('qu', '去'), ('xu', '需'), ('wu', '五')],
    'ü': [('nü', '女'), ('lü', '绿'), ('lü', '旅')],
    'ai': [('lai', '来'), ('hai', '海'), ('bai', '白'), ('wai', '外')],
    'ei': [('bei', '北'), ('fei', '飞'), ('wei', '为'), ('mei', '美')],
    'ui': [('shui', '水'), ('dui', '对'), ('hui', '会'), ('gui', '贵'), ('zhui', '追'), ('chui', '吹')],
    'ao': [('hao', '好'), ('gao', '高'), ('dao', '到'), ('lao', '老'), ('shao', '少'), ('chao', '朝'), ('yao', '要'), ('bao', '包')],
    'ou': [('you', '有'), ('shou', '手'), ('zou', '走'), ('zhou', '周'), ('chou', '抽'), ('tou', '头')],
    'iu': [('qiu', '秋'), ('liu', '六'), ('jiu', '九'), ('niu', '牛'), ('diu', '丢'), ('xiu', '秀')],
    'ie': [('jie', '姐'), ('bie', '别'), ('tie', '铁'), ('xie', '写'), ('xie', '谢'), ('qie', '切')],
    'üe': [('yue', '月'), ('xue', '学'), ('jue', '决'), ('que', '缺'), ('xue', '雪'), ('lüe', '略'), ('nüe', '虐'), ('yue', '约'), ('yue', '越')],
    'an': [('kan', '看'), ('shan', '山'), ('zhan', '战'), ('ran', '然'), ('yan', '眼'), ('wan', '万')],
    'en': [('ren', '人'), ('men', '门'), ('ben', '本'), ('zhen', '真'), ('wen', '文'), ('wen', '问')],
    'in': [('xin', '心'), ('jin', '金'), ('lin', '林'), ('min', '民'), ('yin', '音'), ('yin', '银')],
    'un': [('chun', '春'), ('lun', '论'), ('cun', '村'), ('shun', '顺'), ('run', '润'), ('zun', '尊'), ('hun', '混'), ('kun', '困'), ('sun', '孙'), ('zhun', '准'), ('chun', '纯')],
    'ün': [('jun', '军'), ('qun', '群'), ('xun', '训'), ('yun', '云'), ('yun', '运')],
    'ang': [('shang', '上'), ('zhang', '张'), ('fang', '方'), ('chang', '长'), ('wang', '王'), ('yang', '样'), ('zang', '脏'), ('cang', '藏'), ('sang', '桑')],
    'eng': [('geng', '更'), ('leng', '冷'), ('feng', '风'), ('deng', '等'), ('cheng', '成'), ('sheng', '生'), ('neng', '能'), ('weng', '翁')],
    'ing': [('ming', '明'), ('xing', '星'), ('ting', '听'), ('jing', '京'), ('qing', '青'), ('ying', '英'), ('ying', '影'), ('ying', '硬'), ('ying', '赢'), ('ying', '迎')],
    'ong': [('zhong', '中'), ('dong', '东'), ('hong', '红'), ('kong', '空'), ('song', '松'), ('long', '龙'), ('gong', '工'), ('tong', '同'), ('song', '送'), ('nong', '农'), ('zong', '宗')],
    'ia': [('jia', '家'), ('xia', '下'), ('xia', '夏'), ('lia', '俩'), ('qia', '恰')],
    'ua': [('hua', '花'), ('hua', '话'), ('gua', '瓜'), ('zhua', '抓'), ('shua', '刷'), ('hua', '华')],
    'uo': [('duo', '多'), ('guo', '国'), ('huo', '火'), ('shuo', '说'), ('zhuo', '桌'), ('cuo', '错'), ('zuo', '做'), ('luo', '落')],
    'uai': [('kuai', '快'), ('huai', '坏'), ('shuai', '帅'), ('guai', '怪'), ('zhuai', '拽'), ('shuai', '甩')],
    'uan': [('guan', '关'), ('huan', '还'), ('chuan', '船'), ('zhuan', '转'), ('duan', '段'), ('luan', '乱'), ('duan', '短'), ('nuan', '暖'), ('suan', '算'), ('chuan', '穿'), ('ruan', '软'), ('kuan', '宽'), ('huan', '欢')],
    'üan': [('yuan', '元'), ('yuan', '远'), ('quan', '全'), ('juan', '卷'), ('xuan', '选'), ('yuan', '园'), ('yuan', '员'), ('yuan', '圆'), ('yuan', '愿'), ('quan', '泉'), ('quan', '权'), ('quan', '劝')],
    'iao': [('niao', '鸟'), ('xiao', '小'), ('jiao', '叫'), ('qiao', '桥'), ('diao', '掉'), ('tiao', '条'), ('xiao', '笑'), ('miao', '苗'), ('liao', '料'), ('jiao', '交'), ('qiao', '巧'), ('biao', '标'), ('biao', '表'), ('piao', '票'), ('miao', '庙')],
    'ian': [('tian', '天'), ('jian', '见'), ('nian', '年'), ('dian', '点'), ('bian', '变'), ('xian', '先'), ('qian', '千'), ('mian', '面'), ('pian', '片'), ('dian', '电'), ('lian', '连'), ('jian', '建'), ('tian', '甜'), ('nian', '念'), ('lian', '脸')],
    'iang': [('liang', '两'), ('xiang', '想'), ('jiang', '江'), ('qiang', '强'), ('niang', '娘'), ('liang', '亮'), ('xiang', '向'), ('jiang', '将'), ('qiang', '枪'), ('qiang', '墙'), ('jiang', '奖'), ('xiang', '香'), ('xiang', '乡'), ('liang', '良'), ('liang', '量')],
    'uang': [('guang', '光'), ('huang', '黄'), ('chuang', '床'), ('zhuang', '装'), ('shuang', '双'), ('chuang', '窗'), ('guang', '广'), ('kuang', '矿'), ('kuang', '狂'), ('zhuang', '壮'), ('chuang', '创'), ('shuang', '爽'), ('kuang', '况'), ('huang', '皇')],
    'iong': [('qiong', '穷'), ('xiong', '熊'), ('xiong', '雄'), ('xiong', '兄'), ('qiong', '琼'), ('jiong', '窘'), ('jiong', '炯'), ('xiong', '胸'), ('xiong', '凶'), ('yong', '用'), ('yong', '永'), ('yong', '勇'), ('yong', '涌'), ('yong', '泳')],
    'er': [('er', '儿'), ('er', '而'), ('er', '耳'), ('er', '二'), ('er', '尔'), ('er', '洱')],
}

FINAL_ORDER = [
    ('a', 'a', ['a'], ['a'], 'a', ''),
    ('in', 'b', ['in'], ['in'], 'b', ''),
    ('ao', 'c', ['ao'], ['ao'], 'c', ''),
    ('ai', 'd', ['ai'], ['ai'], 'd', ''),
    ('e', 'e', ['e'], ['e'], 'e', ''),
    ('en', 'f', ['en'], ['en'], 'f', ''),
    ('eng', 'g', ['eng'], ['eng'], 'g', ''),
    ('ang', 'h', ['ang'], ['ang'], 'h', ''),
    ('i', 'i', ['i'], ['i'], 'i', ''),
    ('an', 'j', ['an'], ['an'], 'j', ''),
    ('ing', 'k', ['ing'], ['ing'], 'k', ''),
    ('uai', 'k', ['uai'], ['uai'], 'k', ''),
    ('iang', 'l', ['iang'], ['iang'], 'l', ''),
    ('uang', 'l', ['uang'], ['uang'], 'l', ''),
    ('ian', 'm', ['ian'], ['ian'], 'm', ''),
    ('iao', 'n', ['iao'], ['iao'], 'n', ''),
    ('o', 'o', ['o'], ['o'], 'o', 'o and uo share the o key: bo/po/mo/fo/wo use o; duo/guo/huo/zhuo/chuo/shuo/ruo/zuo/cuo/suo use uo.'),
    ('uo', 'o', ['uo'], ['uo'], 'o', 'Shares key o with o; written uo after most initials.'),
    ('ie', 'p', ['ie'], ['ie'], 'p', ''),
    ('iu', 'q', ['iu', 'iou'], ['iu'], 'q', 'Underlying final iou; written iu.'),
    ('uan', 'r', ['uan'], ['uan'], 'r', 'Shares key r with üan. Written uan occurs after all initials except j/q/x/y (where the same written form is phonologically üan).'),
    ('üan', 'r', ['üan', 'uan'], ['uan'], 'uan', 'Phonological üan; always written uan (juan/quan/xuan/yuan), so it shares key r with uan. Official keycap prints uan.'),
    ('ong', 's', ['ong'], ['ong'], 's', 'Shares key s with iong. yong is phonologically iong but written ong and encoded ys.'),
    ('iong', 's', ['iong'], ['iong'], 's', 'Written iong after j/q/x (jiong/qiong/xiong); yong is the zero-initial spelling of iong and also uses key s (yong→ys).'),
    ('üe', 't', ['üe', 'ue', 've'], ['ue', 'üe', 've'], 'ue / üe', 'One final, two written forms: ue after j/q/x/y (jue/que/xue/yue) and üe/ve after n/l (nüe/lüe); all use t.'),
    ('u', 'u', ['u'], ['u'], 'u', 'Written u. After j/q/x/y the written u is phonologically ü but official 小鹤 encodes it on the u key (ju/qu/xu/yu); the v key is used only for ü after n/l.'),
    ('ui', 'v', ['ui', 'uei'], ['ui'], 'v', 'Underlying final uei; written ui.'),
    ('ü', 'v', ['ü', 'v'], ['v', 'ü'], 'ui / ü', 'Phonological ü after n/l is written ü/v and encoded nv/lv on v. After j/q/x/y it is written u and encoded on the u key (ju/qu/xu/yu); official 10.9c has no jv/qv/xv/yv codes. The official v-key mnemonic 鱼 labels the ü phoneme, not a code yv.'),
    ('ei', 'w', ['ei'], ['ei'], 'w', ''),
    ('ia', 'x', ['ia'], ['ia'], 'x', ''),
    ('ua', 'x', ['ua'], ['ua'], 'x', ''),
    ('un', 'y', ['un', 'uen'], ['un'], 'y', 'Written un; shares key y with ün. After j/q/x/y written un is phonologically ün.'),
    ('ün', 'y', ['ün', 'un'], ['un'], 'un', 'Phonological ün; always written un (jun/qun/xun/yun), so it shares key y with un. Official keycap prints un.'),
    ('ou', 'z', ['ou'], ['ou'], 'z', ''),
    ('er', None, ['er'], ['er'], None, 'Special: er is not one of the 34 keyed finals and has no key. It is one of the 12 zero-initial syllables; the two-letter zero-initial rule keeps it er (e zero-initial + r literal). No standard initial+er syllable exists. Rime flypy: er→er; official 10.9c: 而 er, 儿 erp, 耳 era, 二 eraa.'),
]

finals = []
final_keys_map = collections.defaultdict(list)
for f in FINAL_ORDER:
    final_keys_map[f[1]].append(f[0]) if f[1] else None
for final, key, aliases, written_forms, keycap, note in FINAL_ORDER:
    exs = []
    for py, ch in FINAL_EXAMPLES[final]:
        e = entries_by_pair[(py, ch)]
        if e['zeroInitial']:
            if key is not None:
                raise ValueError('zero-initial example for keyed final: %s %s' % (py, ch))
        else:
            if e['finalKey'] != key:
                raise ValueError('example finalKey mismatch: %s %s final=%s key=%s' % (py, ch, e['finalKey'], key))
            if e['final'] != final and e.get('phonologicalFinal') != final:
                raise ValueError('example final mismatch: %s %s final=%s want=%s' % (py, ch, e['final'], final))
        exs.append({'pinyin': e['pinyin'], 'char': e['char'], 'code': e['code']})
    if len(exs) < 2:
        raise ValueError('final %s has <2 examples' % final)
    mates = [x for x in (final_keys_map.get(key, []) if key else []) if x != final]
    ent = {
        'final': final,
        'key': key,
        'aliases': aliases,
        'writtenForms': written_forms,
        'keycapLabel': KEYCAP.get(key) if key else None,
        'sharedKey': bool(mates),
        'keyMates': mates,
        'examples': exs,
    }
    if note:
        ent['note'] = note
    finals.append(ent)

# ---------------- syllables ----------------------------------------------
syllables = [entries_by_pair[(py, ch)] for py, ch in CANDIDATES]

# ---------------- zero initials ------------------------------------------
ZERO_SPEC = [
    ('a', ['啊', '阿'], 'single-letter final: zero initial + same key; a+a = aa', ''),
    ('o', ['哦', '噢'], 'single-letter final: o+o = oo', '哦 also has reading e→ee.'),
    ('e', ['鹅', '饿'], 'single-letter final: e+e = ee', ''),
    ('ai', ['爱', '哀'], 'two-letter final: keep the full pinyin (official); Rime also derives ad (preedit maps it back)', 'Official 10.9c has no ad prefix.'),
    ('ei', ['诶'], 'two-letter final: keep full pinyin; Rime also derives ew', '诶 is absent from official 10.9c primary/full; xhup has ei~yu; luna/pypinyin give ei. 欸 (ai/ei) is documented in edgeCases.'),
    ('ao', ['奥', '熬'], 'two-letter final: keep full pinyin; Rime also derives ac', 'Official 10.9c has no ac prefix.'),
    ('ou', ['欧', '偶'], 'two-letter final: keep full pinyin; Rime also derives oz', 'Official 10.9c has no oz prefix.'),
    ('an', ['安', '按'], 'two-letter final: keep full pinyin; Rime also derives aj', 'Official 10.9c has no aj prefix.'),
    ('en', ['恩', '嗯'], 'two-letter final: keep full pinyin; Rime also derives ef', '嗯 here is the en reading (official enkx; xhup en~kx); its interjection readings n/ng are in edgeCases.'),
    ('er', ['儿', '而', '耳', '二', '尔', '洱'], 'special: er is not one of the 34 keyed finals; two-letter zero-initial rule keeps it as er (e + r literal)', 'No standard initial+er syllable exists. Rime flypy er→er; official 10.9c: 而 er, 儿 erp, 耳 era, 二 eraa.'),
    ('ang', ['昂', '盎'], 'three-letter final: zero initial (first letter a) + final key h → ah', 'Not ang. Rime flypy ang→ah.'),
    ('eng', ['鞥'], 'three-letter final: zero initial (first letter e) + final key g → eg', 'Only common zero-initial eng character is 鞥 (ēng); rare. Official 10.9c primary/full omit it; xhup eg~gc; Rime flypy eng→eg; official 零声母 article lists eng.'),
]
zero_initials = []
for py, chars, rule, note in ZERO_SPEC:
    code = ZERO_INITIALS[py]
    if code != code_of(py):
        raise ValueError('zero code mismatch: %s' % py)
    for ch in chars:
        e = entries_by_pair[(py, ch)]
        if not e['zeroInitial']:
            raise ValueError('zero char not zero-initial: %s %s' % (py, ch))
    ent = {
        'pinyin': py,
        'char': chars[0],
        'initial': '',
        'final': py,
        'writtenFinal': py,
        'initialKey': code[0],
        'finalKey': code[1],
        'code': code,
        'zeroInitial': True,
        'examples': chars,
        'rule': rule,
    }
    if py in ZERO_ALIAS:
        ent['codeAliases'] = [ZERO_ALIAS[py]]
    if note:
        ent['note'] = note
    # per-char official/xhup evidence
    ev = []
    for ch in chars:
        oc = sorted({c for c in off_raw.get(ch, []) if c.startswith(code)})
        xc = sorted({c for c in xh_raw.get(ch, []) if c.split('~')[0] == code})
        if oc:
            ev.append('%s official 10.9c: %s' % (ch, '/'.join(oc[:4])))
        if xc:
            ev.append('%s xhup: %s' % (ch, '/'.join(xc[:3])))
    if ev:
        ent['evidence'] = ev
    zero_initials.append(ent)

# ---------------- tricky --------------------------------------------------
TRICKY_SPEC = [
    ('yao', '要', 'y/w required'), ('ye', '也', 'y/w required'), ('ye', '夜', 'y/w required'),
    ('you', '有', 'y/w required'), ('wai', '外', 'y/w required'), ('wan', '万', 'y/w required'),
    ('wang', '王', 'y/w required'), ('wen', '文', 'y/w required'), ('weng', '翁', 'y/w required'),
    ('wei', '为', 'y/w required'), ('wo', '我', 'y/w required'), ('wu', '五', 'y/w required'),
    ('yi', '一', 'y/w required'), ('yong', '用', 'y/w required'), ('yue', '月', 'y/w required'),
    ('yuan', '元', 'y/w required'), ('yun', '云', 'y/w required'), ('ying', '英', 'y/w required'),
    ('yan', '眼', 'y/w required'), ('yang', '样', 'y/w required'),
    ('yu', '鱼', 'y/w required / correction'), ('yu', '雨', 'y/w required / correction'),
    ('yu', '与', 'y/w correction (jqxy u)'), ('yu', '玉', 'y/w correction (jqxy u)'), ('yu', '语', 'y/w correction (jqxy u)'),
    ('ju', '居', 'ü after jqxy (canonical u)'), ('ju', '句', 'ü after jqxy (canonical u)'),
    ('qu', '去', 'ü after jqxy (canonical u)'), ('xu', '需', 'ü after jqxy (canonical u)'),
    ('nü', '女', 'ü after n/l'), ('lü', '绿', 'ü after n/l'), ('lü', '旅', 'ü after n/l'),
    ('lüe', '略', 'ü after n/l'), ('nüe', '虐', 'ü after n/l'),
    ('jue', '决', 'ü after jqxy (canonical u)'), ('que', '缺', 'ü after jqxy (canonical u)'),
    ('xue', '学', 'ü after jqxy (canonical u)'), ('xue', '雪', 'ü after jqxy (canonical u)'),
    ('yue', '约', 'ü after jqxy (canonical u)'), ('yue', '越', 'ü after jqxy (canonical u)'),
    ('juan', '卷', 'ü after jqxy (canonical u)'), ('quan', '全', 'ü after jqxy (canonical u)'),
    ('xuan', '选', 'ü after jqxy (canonical u)'), ('jun', '军', 'ü after jqxy (canonical u)'),
    ('qun', '群', 'ü after jqxy (canonical u)'), ('xun', '训', 'ü after jqxy (canonical u)'),
    ('yun', '运', 'ü after jqxy (canonical u)'),
    ('ya', '鸭', 'y/w single-letter trap'), ('wa', '挖', 'y/w single-letter trap'),
    ('yo', '哟', 'y/w single-letter trap / edge'), ('yo', '唷', 'y/w single-letter trap / edge'),
    ('lo', '咯', 'edge: lo'),
    ('you', '又', 'y/w orthographic remainder'), ('you', '由', 'y/w orthographic remainder'),
    ('yin', '音', 'y/w orthographic remainder'), ('ying', '影', 'y/w orthographic remainder'),
    ('ying', '硬', 'y/w orthographic remainder'), ('ying', '赢', 'y/w orthographic remainder'),
    ('ying', '迎', 'y/w orthographic remainder'), ('yong', '永', 'y/w orthographic remainder'),
    ('yong', '勇', 'y/w orthographic remainder'), ('yong', '涌', 'y/w orthographic remainder'),
    ('yong', '泳', 'y/w orthographic remainder'), ('yuan', '远', 'y/w orthographic remainder'),
    ('yuan', '园', 'y/w orthographic remainder'), ('yuan', '员', 'y/w orthographic remainder'),
    ('yuan', '圆', 'y/w orthographic remainder'), ('yuan', '愿', 'y/w orthographic remainder'),
    ('wan', '晚', 'y/w orthographic remainder'), ('wan', '完', 'y/w orthographic remainder'),
    ('wan', '湾', 'y/w orthographic remainder'), ('wang', '网', 'y/w orthographic remainder'),
    ('wang', '往', 'y/w orthographic remainder'), ('wang', '望', 'y/w orthographic remainder'),
    ('wang', '忘', 'y/w orthographic remainder'), ('wen', '问', 'y/w orthographic remainder'),
    ('wai', '歪', 'y/w orthographic remainder'), ('wu', '无', 'y/w orthographic remainder'),
    ('wo', '握', 'y/w orthographic remainder'), ('wo', '窝', 'y/w orthographic remainder'),
    ('wo', '卧', 'y/w orthographic remainder'), ('wo', '沃', 'y/w orthographic remainder'),
    ('ya', '压', 'y/w single-letter trap'), ('ya', '牙', 'y/w single-letter trap'),
    ('wa', '蛙', 'y/w single-letter trap'), ('wa', '娃', 'y/w single-letter trap'),
    ('ai', '爱', 'zero-initial two-letter'), ('an', '安', 'zero-initial two-letter'),
    ('ang', '昂', 'zero-initial three-letter'), ('ao', '奥', 'zero-initial two-letter'),
    ('ou', '欧', 'zero-initial two-letter'), ('en', '恩', 'zero-initial two-letter'),
    ('ei', '诶', 'zero-initial two-letter'), ('er', '儿', 'zero-initial er'),
    ('e', '鹅', 'zero-initial single-letter'), ('o', '哦', 'zero-initial single-letter'),
    ('a', '啊', 'zero-initial single-letter'),
    ('zhi', '知', 'key reuse / collision'), ('chi', '吃', 'key reuse / collision'),
    ('shi', '是', 'key reuse / collision'), ('ri', '日', 'key reuse / collision'),
    ('zi', '字', 'key reuse / collision'), ('ci', '词', 'key reuse / collision'),
    ('si', '思', 'key reuse / collision'), ('che', '车', 'key reuse / collision'),
    ('chu', '出', 'key reuse / collision'), ('shu', '书', 'key reuse / collision'),
    ('zhu', '住', 'key reuse / collision'), ('shui', '水', 'key reuse / collision'),
    ('zhui', '追', 'key reuse / collision'), ('chui', '吹', 'key reuse / collision'),
    ('shuo', '说', 'key reuse / collision'), ('zhuo', '桌', 'key reuse / collision'),
    ('zhua', '抓', 'key reuse / collision'), ('chuang', '床', 'key reuse / collision'),
    ('shuang', '双', 'key reuse / collision'), ('zhuang', '装', 'key reuse / collision'),
    ('guang', '光', 'key reuse / collision'), ('huang', '黄', 'key reuse / collision'),
    ('liang', '两', 'key reuse / collision'), ('xiang', '想', 'key reuse / collision'),
    ('jiang', '江', 'key reuse / collision'), ('qiang', '强', 'key reuse / collision'),
    ('niang', '娘', 'key reuse / collision'), ('kuai', '快', 'key reuse / collision'),
    ('huai', '坏', 'key reuse / collision'), ('shuai', '帅', 'key reuse / collision'),
    ('guai', '怪', 'key reuse / collision'), ('zhuai', '拽', 'key reuse / collision'),
    ('zang', '脏', 'key reuse / collision'), ('cang', '藏', 'key reuse / collision'),
    ('sang', '桑', 'key reuse / collision'), ('neng', '能', 'key reuse / collision'),
]

NOTES = {
    ('yu', '鱼'): 'CORRECTION to task brief: official 小鹤音形 10.9c code is 鱼=yuda (音码 yu), xhup yu~da; no yv prefix exists in official 10.9c or xhup. The v-key mnemonic 鱼 refers to the ü phoneme (as in nv/lv), not to a code yv. yv is a Rime/Sogou/WeChat compatibility alias only.',
    ('yu', '雨'): 'CORRECTION to task brief: 雨=yuad (音码 yu), xhup yu~ad; canonical yu, not yv. yv is compatibility-only.',
    ('yu', '与'): 'Official 与=yuaa (音码 yu); canonical yu. yv alias only (Rime/Sogou/WeChat).',
    ('yu', '玉'): 'Official 玉=yuwd (音码 yu); canonical yu. yv alias only.',
    ('yu', '语'): 'Official 语=yuyk (音码 yu); canonical yu. yv alias only.',
    ('ju', '居'): 'Official canonical ju; jv is only a compatibility alias. ü after j/q/x/y is written u and encoded on u; v is used for ü after n/l (nv/lv).',
    ('ju', '句'): 'Official 句=jubk (音码 ju); jv alias only.',
    ('qu', '去'): 'Official 去=quts (音码 qu); qv alias only.',
    ('xu', '需'): 'Official 需=xuye (音码 xu); xv alias only.',
    ('nü', '女'): 'n/l + ü: written v → nv. Official 10.9c nv/nvv/nvva; xhup nv~va. 女 is the canonical example of v=ü; do not type yu.',
    ('lü', '绿'): 'lü → lv. 绿 also has reading lù → lu. Official 10.9c lv/lvsu; xhup lv~su.',
    ('lü', '旅'): 'lü → lv. Official/xhup lv.',
    ('lüe', '略'): 'lüe → lt (ve→t). Official 10.9c ltt/lttk; xhup lt~tk.',
    ('nüe', '虐'): 'nüe → nt (ve→t).',
    ('yue', '月'): 'y initial + ue (t key) = yt; official 10.9c 月=ytka; xhup yt~ka. Phonologically üe.',
    ('yue', '约'): 'yuē → yt (official 10.9c yts/ytsu); 约 also yāo → yc (ycs/ycsu).',
    ('yue', '越'): 'yuè → yt.',
    ('yuan', '元'): 'y initial + uan (r key) = yr; official 10.9c 元=yree; xhup yr~ee. Phonologically üan.',
    ('yuan', '远'): 'yuǎn → yr; official 10.9c 远=yrze.',
    ('yun', '云'): 'y initial + un (y key) = yy; official 10.9c 云=yyes; xhup yy~es. Phonologically ün.',
    ('yun', '运'): 'yùn → yy; official 10.9c 运=yyzs.',
    ('yong', '用'): 'y initial + ong (s key) = ys; official 10.9c 用=yskl; xhup ys~kl. Phonologically iong.',
    ('yong', '永'): 'yǒng → ys; official 10.9c 永=ysdn.',
    ('yao', '要'): 'y + ao (c key) = yc; official 10.9c 要=ycxn; xhup yc~xn. Not yk/yn.',
    ('you', '有'): 'y + ou (z key) = yz; official 10.9c 有=yzuo; xhup yz~uo.',
    ('wai', '外'): 'w + ai (d key) = wd; official 10.9c 外=wdxb; xhup wd~xb. NOT the uai key k.',
    ('wan', '万'): 'w + an (j key) = wj; official 10.9c 万=wjap; xhup wj~ap. 万 also mò → mo.',
    ('wang', '王'): 'w + ang (h key) = wh; official 10.9c 王=what; xhup wh~at.',
    ('wen', '文'): 'w + en (f key) = wf; official 10.9c 文=wfwx; xhup wf~wx.',
    ('weng', '翁'): 'w + eng (g key) = wg; official 10.9c 翁=wgbx; xhup wg~bx.',
    ('wei', '为'): 'w + ei (w key) = ww; official 10.9c 为=wwdd; xhup ww~dd.',
    ('wo', '我'): 'w + o (o key) = wo; official 10.9c 我=wop/wopd; xhup wo~pd.',
    ('wu', '五'): 'w + u (u key) = wu; official 10.9c 五=wuaa; xhup wu~aa.',
    ('yi', '一'): 'y + i = yi; official 10.9c 一=yiaa; xhup yi~aa.',
    ('ye', '也'): 'y + e = ye; official 10.9c 也=ye/yev/yevv; xhup ye~vv. Not yp.',
    ('ye', '夜'): 'y + e = ye; official 10.9c 夜=yewn; xhup ye~wn.',
    ('yan', '眼'): 'y + an (j key) = yj; official 10.9c 眼=yjog; xhup yj~og.',
    ('yang', '样'): 'y + ang (h key) = yh; official 10.9c 样=yhmy; xhup yh~my.',
    ('ying', '英'): 'y + ing (k key) = yk; official 10.9c 英=ykcy; xhup yk~cy.',
    ('ya', '鸭'): 'y + a (a key) = ya; official 10.9c 鸭=yajn. Do NOT use x (the ia key): y already covers the i-glide orthographically.',
    ('wa', '挖'): 'w + a (a key) = wa; official 10.9c 挖=wafv. Do NOT use x (the ua key).',
    ('yo', '哟'): 'y + o = yo; official 10.9c 哟=yoku; xhup yo~ku.',
    ('yo', '唷'): 'y + o = yo; official 10.9c 唷=yoko; xhup yo~ko.',
    ('lo', '咯'): 'l + o = lo; 咯 has readings ge/ka/lo/luo; official 10.9c 咯=lok/lokk; xhup lo~kk. luo also maps to lo because the o key holds o/uo.',
    ('ai', '爱'): 'Official zero-initial two-letter rule: ai (爱=ai...; official 10.9c has no ad prefix). Rime flypy also derives ad and preedit maps it back to ai; ad is compatibility-only. The task brief says 爱=ai (not ad): confirmed.',
    ('an', '安'): 'Official zero-initial two-letter rule: an; Rime alias aj only; official 10.9c has no aj prefix. The task brief says 安=an (not aj): confirmed.',
    ('ang', '昂'): 'Three-letter zero initial: first letter a + final key h = ah; official 10.9c 昂=ah; xhup ah~oe. Not ang. The task brief says 昂=ah: confirmed.',
    ('ao', '奥'): 'Official ao; Rime alias ac only; official 10.9c has no ac prefix.',
    ('ou', '欧'): 'Official ou; Rime alias oz only; official 10.9c has no oz prefix.',
    ('en', '恩'): 'Official en; Rime alias ef only; official 10.9c has no ef prefix.',
    ('ei', '诶'): 'Official two-letter zero-initial form: ei. 诶 is absent from official 10.9c primary/full; xhup ei~yu; luna/pypinyin ei. Rime alias ew only.',
    ('er', '儿'): 'er special: not one of the 34 keyed finals; two-letter zero-initial rule → er. Official 10.9c 儿=erp; Rime er→er.',
    ('e', '鹅'): 'single-letter zero initial: e+e = ee.',
    ('o', '哦'): 'o+o = oo; 哦 also reads e → ee.',
    ('a', '啊'): 'a+a = aa.',
    ('zhi', '知'): 'zh→v + i→i = vi. The v here is the zh initial, not ü.',
    ('chi', '吃'): 'ch→i + i→i = ii. i is both the ch initial key and the i final key.',
    ('shi', '是'): 'sh→u + i→i = ui. u is both the sh initial key and the i final key.',
    ('ri', '日'): 'r + i = ri (整体认读).',
    ('zi', '字'): 'z + i = zi (整体认读).',
    ('ci', '词'): 'c + i = ci.',
    ('si', '思'): 's + i = si.',
    ('che', '车'): 'ch→i + e→e = ie. Key 1 is the initial ch, key 2 is final e; this is NOT the ie final (key p).',
    ('chu', '出'): 'ch→i + u→u = iu. This is NOT the iu final (key q).',
    ('shu', '书'): 'sh→u + u→u = uu.',
    ('zhu', '住'): 'zh→v + u→u = vu.',
    ('shui', '水'): 'sh→u + ui→v = uv.',
    ('zhui', '追'): 'zh→v + ui→v = vv.',
    ('chui', '吹'): 'ch→i + ui→v = iv.',
    ('shuo', '说'): 'sh→u + uo→o = uo.',
    ('zhuo', '桌'): 'zh→v + uo→o = vo.',
    ('zhua', '抓'): 'zh→v + ua→x = vx.',
    ('chuang', '床'): 'ch→i + uang→l = il.',
    ('shuang', '双'): 'sh→u + uang→l = ul.',
    ('zhuang', '装'): 'zh→v + uang→l = vl.',
    ('guang', '光'): 'g + uang→l = gl.',
    ('huang', '黄'): 'h + uang→l = hl.',
    ('liang', '两'): 'l + iang→l = ll.',
    ('xiang', '想'): 'x + iang→l = xl.',
    ('jiang', '江'): 'j + iang→l = jl.',
    ('qiang', '强'): 'q + iang→l = ql.',
    ('niang', '娘'): 'n + iang→l = nl.',
    ('kuai', '快'): 'k + uai→k = kk.',
    ('huai', '坏'): 'h + uai→k = hk.',
    ('shuai', '帅'): 'sh→u + uai→k = uk.',
    ('guai', '怪'): 'g + uai→k = gk.',
    ('zhuai', '拽'): 'zh→v + uai→k = vk.',
    ('zang', '脏'): 'z + ang→h = zh. This is z-initial + ang final, NOT the zh initial; key position disambiguates (key 1 = z, key 2 = ang key h).',
    ('cang', '藏'): 'c + ang→h = ch. This is c-initial + ang, NOT the ch initial.',
    ('sang', '桑'): 's + ang→h = sh. This is s-initial + ang, NOT the sh initial.',
    ('neng', '能'): 'n + eng→g = ng. Official 10.9c uses ng as 能\'s 2-code; distinguish from the syllabic-nasal ng edge case (official om/on/og, edgeCases).',
}

def rime_evidence(norm):
    accepted = sorted(apply_rime_algebra(norm))
    return 'rime-flypy: %s → %s' % (norm, '/'.join(accepted))

tricky = []
seen = set()
for py, ch, cat in TRICKY_SPEC:
    if (py, ch) in seen:
        continue
    seen.add((py, ch))
    e = entries_by_pair[(py, ch)]
    if e['zeroInitial']:
        rule = 'zero initial: ' + {'a': 'a+a=aa', 'o': 'o+o=oo', 'e': 'e+e=ee', 'er': 'two-letter keep full pinyin → er'}.get(py, 'follow the zero-initial rule → ' + e['code'])
        if py in ('ai', 'ei', 'ao', 'ou', 'an', 'en'):
            rule = 'zero initial, two-letter final: keep full pinyin → ' + e['code']
        if py in ('ang', 'eng'):
            rule = 'zero initial, three-letter final: first letter + final key → ' + e['code']
    else:
        if e['initial'] in 'jqxy' and e['writtenFinal'] == 'u':
            rule = '%s (%s) + written u (u key; phonologically ü) = %s' % (e['initial'], e['initialKey'], e['code'])
        elif e['initial'] in ('y', 'w'):
            rule = '%s is an initial + written remainder %s (key %s) = %s' % (e['initial'], e['writtenFinal'], e['finalKey'], e['code'])
        elif e['initial'] in ('zh', 'ch', 'sh'):
            rule = '%s (%s) + %s (%s) = %s' % (e['initial'], e['initialKey'], e['final'], e['finalKey'], e['code'])
        else:
            rule = '%s (%s) + %s (%s) = %s' % (e['initial'], e['initialKey'], e['final'], e['finalKey'], e['code'])
    t = {
        'pinyin': e['pinyin'],
        'char': ch,
        'category': cat,
        'initial': e['initial'],
        'final': e['final'],
        'writtenFinal': e['writtenFinal'],
        'initialKey': e['initialKey'],
        'finalKey': e['finalKey'],
        'code': e['code'],
        'rule': rule,
    }
    if 'phonologicalFinal' in e:
        t['phonologicalFinal'] = e['phonologicalFinal']
    if 'codeAliases' in e:
        t['codeAliases'] = e['codeAliases']
    if (py, ch) in NOTES:
        t['note'] = NOTES[(py, ch)]
    elif 'note' in e:
        t['note'] = e['note']
    # evidence
    ev = []
    oc = sorted({c for c in off_raw.get(ch, []) if c.startswith(e['code'])})
    xc = sorted({c for c in xh_raw.get(ch, []) if c.split('~')[0] == e['code']})
    if oc:
        ev.append('official-10.9c: %s %s (音码 %s)' % (ch, '/'.join(oc[:4]), e['code']))
    if xc:
        ev.append('xhup: %s %s' % (ch, '/'.join(xc[:3])))
    ev.append(rime_evidence(e['pinyinAscii']))
    t['evidence'] = ev
    tricky.append(t)

# ---------------- key layout ---------------------------------------------
INITIAL_ROLES = {
    'a': [], 'b': ['b'], 'c': ['c'], 'd': ['d'], 'e': [], 'f': ['f'], 'g': ['g'],
    'h': ['h'], 'i': ['ch'], 'j': ['j'], 'k': ['k'], 'l': ['l'], 'm': ['m'],
    'n': ['n'], 'o': [], 'p': ['p'], 'q': ['q'], 'r': ['r'], 's': ['s'],
    't': ['t'], 'u': ['sh'], 'v': ['zh'], 'w': ['w'], 'x': ['x'], 'y': ['y'],
    'z': ['z'],
}
KEY_FINALS = collections.defaultdict(list)
for final, key, *_ in FINAL_ORDER:
    if key:
        KEY_FINALS[key].append(final)
KEY_NOTES = {
    'r': 'Official keycap prints uan. Phonological coverage uan/üan: üan is always written uan (juan/quan/xuan/yuan).',
    't': 'One final üe with two written forms: ue after j/q/x/y and üe/ve after n/l; both → t. Official keycap: ue / üe.',
    'y': 'Official keycap prints un. Phonological coverage un/ün: ün is always written un (jun/qun/xun/yun).',
    'o': 'o and uo share the key: bo/po/mo/fo/wo use o; duo/guo/huo/zhuo/shuo/zuo/cuo/suo use uo.',
    's': 'ong and iong share the key; yong (phonologically iong, written ong) → ys.',
    'k': 'uai and ing share the key; up to two final labels.',
    'l': 'iang and uang share the key.',
    'x': 'ia and ua share the key.',
    'v': 'Initial zh + finals ui and ü: nv/lv use v=ü; zhui=vv, shui=uv. Official keycap: zh | ui | ü; mnemonic 鱼 labels the ü phoneme.',
    'i': 'Initial ch + final i: chi=ii, zhi=vi, shi=ui. Position distinguishes initial vs final.',
    'u': 'Initial sh + final u: shu=uu, chu=iu, zhu=vu.',
    'w': 'Initial w + final ei: wei=ww; w also acts as initial with orthographic remainder (wai=wd, wan=wj, wang=wh, wen=wf, weng=wg).',
    'y': 'Initial y + final un/ün: yun=yy; y also acts as initial with orthographic remainder (yao=yc, you=yz, ying=yk, ...).',
}
key_layout = []
for k in 'abcdefghijklmnopqrstuvwxyz':
    fins = KEY_FINALS.get(k, [])
    ent = {
        'key': k,
        'initialRoles': INITIAL_ROLES[k],
        'finals': fins,
        'officialKeycap': KEYCAP[k],
        'multiFinal': len(fins) > 1,
        'spellingVariants': ['ue', 'üe'] if k == 't' else [],
        'dualRole': bool(INITIAL_ROLES[k]) and bool(fins),
    }
    if k in KEY_NOTES:
        ent['note'] = KEY_NOTES[k]
    key_layout.append(ent)

# ---------------- edge cases ---------------------------------------------
edge_cases = [
    {
        'id': 'er-special',
        'category': 'special final',
        'pinyin': 'er',
        'chars': ['儿', '而', '耳', '二', '尔', '洱'],
        'code': 'er',
        'canonical': True,
        'note': 'er is not one of the 34 keyed finals and has no key. It is one of the 12 zero-initial syllables; the two-letter zero-initial rule keeps it as er. No standard initial+er syllable exists. Rime flypy er→er; official 10.9c: 而 er, 儿 erp, 耳 era, 二 eraa; xhup: 而 er~al, 耳 er~aa. '
    },
    {
        'id': 'yo',
        'category': 'marginal 2-key syllable',
        'pinyin': 'yo',
        'chars': ['哟', '唷'],
        'code': 'yo',
        'canonical': True,
        'note': 'y is an initial + o (key o) = yo. Official 10.9c 哟 yoku / 唷 yoko; xhup 哟 yo~ku / 唷 yo~ko. Not yc or ys.'
    },
    {
        'id': 'lo',
        'category': 'marginal 2-key syllable',
        'pinyin': 'lo',
        'chars': ['咯'],
        'code': 'lo',
        'canonical': True,
        'note': 'l + o (key o) = lo. 咯 has readings ge/ka/lo/luo; official 10.9c 咯 lok/lokk; xhup lo~kk (also ge/ka). luo also maps to lo because the o key holds o/uo.'
    },
    {
        'id': 'syllabic-nasals',
        'category': 'interjection readings (non-core, source-dependent)',
        'items': [
            {'pinyin': 'm', 'char': '呣', 'official10_9c': ['om (m)', 'mz (mou)'], 'xhup': ['om'], 'rimeFlypy': 'luna mou/mu → mz/mu; no m reading', 'pypinyin': ['m', 'mou'], 'note': 'Official special code for m is om; official also has mz for 呣 mou.'},
            {'pinyin': 'm', 'char': '呒', 'official10_9c': ['om (m)', 'fu'], 'xhup': ['om'], 'rimeFlypy': 'luna fu → fu', 'pypinyin': ['wu', 'm']},
            {'pinyin': 'n', 'char': '嗯', 'official10_9c': ['en', 'on (n)', 'og (ng)'], 'xhup': ['en', 'ng'], 'rimeFlypy': 'luna en/eng → en/eg', 'pypinyin': ['n', 'ng'], 'note': 'Official special codes: n→on, ng→og; en is also official (enkx). xhup uses ng for the nasal reading. Core vectors include only en→en.'},
            {'pinyin': 'ng', 'char': '嗯', 'official10_9c': ['og', 'on'], 'xhup': ['ng'], 'rimeFlypy': 'luna en/eng → en/eg', 'pypinyin': ['n', 'ng']},
            {'pinyin': 'n', 'char': '唔', 'official10_9c': ['on', 'og', 'wu'], 'xhup': ['en', 'ng', 'wu'], 'rimeFlypy': 'luna mu/wu → mu/wu', 'pypinyin': ['wu', 'ng', 'm', 'n']},
            {'pinyin': 'ng', 'char': '唔', 'official10_9c': ['og', 'on'], 'xhup': ['ng', 'en'], 'rimeFlypy': 'luna mu/wu → mu/wu', 'pypinyin': ['wu', 'ng', 'm', 'n']},
            {'pinyin': 'hng', 'char': '哼', 'official10_9c': ['hg (heng; hng folded to heng)'], 'xhup': ['hg'], 'rimeFlypy': 'luna heng → hg', 'pypinyin': ['heng', 'hng'], 'note': 'No dedicated hng code; both official and xhup use heng→hg.'},
            {'pinyin': 'hm', 'char': '噷', 'official10_9c': [], 'xhup': [], 'rimeFlypy': 'luna hen/xin only', 'pypinyin': ['xin', 'hen', 'hm'], 'note': 'Unsupported by official 10.9c and xhup; not encoded.'}
        ],
        'note': 'Official 小鹤音形 10.9c special codes are om/on/og for m/n/ng. Rime flypy passes m/n/ng through literally and its luna dictionary lacks the m reading of 呣/呒; xhup uses ng for 嗯/唔. These readings are outside the core 2-key syllabary and are not in `syllables` (except 嗯→en and 哼→heng); treat as engine-optional interjection handling.'
    },
    {
        'id': 'e-circumflex',
        'category': 'marginal final ê',
        'items': [
            {'char': '诶', 'readings': ['ei'], 'code': 'ei', 'official10_9c': [], 'xhup': ['ei~yu', 'xi~yu'], 'luna': ['ei'], 'note': 'Core vector uses 诶→ei. Official 10.9c primary/full omit 诶; xhup additionally lists xi~yu.'},
            {'char': '欸', 'readings': ['ai', 'ei', 'ê', 'xie'], 'codes': ['ai', 'ei'], 'official10_9c': ['ei', 'ais', 'eis', 'eisr', 'aisr'], 'xhup': ['ai~sr', 'ei~sr'], 'luna': ['ai', 'ei'], 'note': '欸 is deliberately not in core vectors because pinyin-pro defaults it to ǎi; documented for completeness.'}
        ],
        'note': 'ê is not in the official 12 zero-initial syllables (a, o, e, ai, ei, ao, ou, an, en, er, ang, eng). Standard IMEs type 诶/欸 through their ei/ai readings.'
    },
    {
        'id': 'rare-out-of-inventory',
        'category': 'rare/dialectal syllables outside official inventory',
        'items': [
            {'pinyin': 'biang', 'code': 'bl'}, {'pinyin': 'bong', 'code': 'bs'}, {'pinyin': 'cei', 'code': 'cw'},
            {'pinyin': 'din', 'code': 'db'}, {'pinyin': 'fiao', 'code': 'fn'}, {'pinyin': 'fong', 'code': 'fs'},
            {'pinyin': 'len', 'code': 'lf'}, {'pinyin': 'nia', 'code': 'nx'}, {'pinyin': 'nun', 'code': 'ny'},
            {'pinyin': 'pia', 'code': 'px'}, {'pinyin': 'rua', 'code': 'rx'}, {'pinyin': 'sei', 'code': 'sw'},
            {'pinyin': 'wong', 'code': 'ws'}, {'pinyin': 'yai', 'code': 'yd'}
        ],
        'note': 'These syllables come from pypinyin/luna readings and are computable by the rules, but are absent from the official 10.9c 412-prefix inventory and xhup core (412 prefixes); extended xhup has 414 prefixes, and the core+ext union has 418. eng→eg (鞥) is the only standard zero-initial item in the out-of-10.9c list and is supported by official help + xhup + Rime. Do not require the rest in core tests.'
    },
    {
        'id': 'official-anomalies',
        'category': 'source anomalies',
        'items': [
            {'char': '鹤', 'official10_9c': ['eh (primary only)', 'hedn'], 'xhup': ['he~dn', 'he~hn'], 'note': 'Official 10.9c primary contains an irregular 2-code eh for 鹤 in addition to regular hedn; xhup and official help use he. Treat eh as a one-off special/top-up code, not part of the scheme. This is the only official prefix not explained by the rules (eh).'},
            {'char': '乐', 'official10_9c': ['le', 'ytp', 'lcp', 'lep', 'ytpd', 'lepd'], 'xhup': ['lc~pd', 'le~pd', 'yc~pd', 'yt~pd'], 'note': '乐 is polyphonic: lè→le, yuè→yt, lào→lc (乐亭), yào→yc. lcp/lcpd are legitimate (lào), not errors.'}
        ],
        'note': 'Verification: 13,414 single-char official entries; 412 distinct prefixes; 13,404 match pypinyin+luna readings via the rules; 10 mismatches: 鹤 eh, 漦 siw/siwu, 㧑 wwfw, 谌 ufyv (谌 shèn→uf), 棤 qtmo, 乐 lcp/lcpd (lào), 䐃 jsoh, 酂 crne. These are rare/alternate readings or the one-off 鹤 eh; none changes the scheme. xhup core has 9,792 entries (412 prefixes), ext 42,262 (414 prefixes), union 418 prefixes / 52,054 entries; 107 core entries differ from pypinyin+luna, all rare/polyphone data quirks; every target character in this JSON matches both official 10.9c and xhup.'
    },
    {
        'id': 'polyphony',
        'category': 'polyphonic characters',
        'items': [
            {'char': '乐', 'readings': {'lè': 'le', 'yuè': 'yt', 'lào': 'lc', 'yào': 'yc'}},
            {'char': '约', 'readings': {'yuē': 'yt', 'yāo': 'yc'}},
            {'char': '长', 'readings': {'cháng': 'ih', 'zhǎng': 'vh'}},
            {'char': '还', 'readings': {'hái': 'hd', 'huán': 'hr'}},
            {'char': '嗯', 'readings': {'en': 'en', 'n': 'on', 'ng': 'og'}}
        ],
        'note': 'Each vector specifies its pinyin explicitly; tests should encode the given pinyin, not re-derive it from the character. Engine char→pinyin conversion must resolve polyphony by context (e.g. 乐 lè/yuè, 约 yuē/yāo, 长 cháng/zhǎng, 还 hái/huán).'
    }
]

# ---------------- compatibility / corrections -----------------------------
compatibility = {
    'canonicalPolicy': 'Official 小鹤音形 10.9c / 看云 / xhup canon. Compatibility aliases are accepted on input only; output/display uses the official canonical code.',
    'jqxyUToV': {
        'canonical': {'ju': 'ju', 'qu': 'qu', 'xu': 'xu', 'yu': 'yu'},
        'aliases': {'ju': 'jv', 'qu': 'qv', 'xu': 'xv', 'yu': 'yv'},
        'acceptedBy': ['Rime double_pinyin_flypy (derive/^([jqxy])u$/$1v/; preedit maps v back to u)', 'Sogou 小鹤', 'WeChat 小鹤', 'zhiyi_ime >= 1.7.1', 'qingjian issue #422'],
        'rejectedBy': ['official 小鹤音形 10.9c code table (0 jv/qv/xv/yv prefixes among 13,414 single-char entries)', 'xhup core+ext 2026-01 (0 such prefixes among 52,054 entries)', 'official 看云 / 汉语拼音方案 orthography (u after j/q/x/y)'],
        'engineGuidance': 'May accept jv/qv/xv/yv as input aliases and canonicalize to ju/qu/xu/yu. Vectors mark them in codeAliases only.'
    },
    'zeroInitialTwoLetter': {
        'canonical': {'ai': 'ai', 'ei': 'ei', 'ao': 'ao', 'ou': 'ou', 'an': 'an', 'en': 'en'},
        'rimeAliases': {'ai': 'ad', 'ei': 'ew', 'ao': 'ac', 'ou': 'oz', 'an': 'aj', 'en': 'ef'},
        'mechanism': 'Rime algebra derive/^([aoe])([ioun])$/$1$1$2/ + final xforms; preedit xform/([aoe])\\1(\\w)/$1$2/ maps them back (ad→aai→ai).',
        'acceptedBy': ['Rime double_pinyin_flypy'],
        'rejectedBy': ['official 看云 1.1 rule (two-letter syllables keep full pinyin)', 'official 10.9c (0 ad/aj/ac/ew/oz/ef prefixes)', 'xhup (0 such prefixes)', 'feihe README'],
        'engineGuidance': 'Optional input aliases only; canonical is ai/ei/ao/ou/an/en. Vectors use official forms and mark Rime aliases in codeAliases.'
    },
    'syllabicNasals': {
        'official10_9c': {'m': 'om', 'n': 'on', 'ng': 'og'},
        'rimeFlypy': 'm/n/ng passed through literally by the speller algebra; luna_pinyin lacks an m reading for 呣/呒 and uses en/eng for 嗯.',
        'xhup': '嗯→ng, 唔→ng; 呣→om; 哼→hg; 噷 absent.',
        'engineGuidance': 'Keep out of core 2-key encoding; if interjections are supported, prefer official om/on/og and document source differences (see edgeCases).'
    },
    'otherAliasesConsidered': {
        'nüe/lüe with v': 'No jve/qve/xve/yve alias: Rime does not derive v for ue; official uses t (nüe=nt, lüe=lt, jue=jt, yue=yt).',
        'jv/qv/xv/yv scope': 'Only exact j/q/x/y + u gets a v alias (ju/jv, qu/qv, xu/xv, yu/yv), not jue/juan/jun.'
    }
}

corrections = [
    {
        'item': '鱼/雨=yu→yv (also 与/玉/语)',
        'brief': 'Task brief: 鱼=yv, 雨=yv.',
        'status': 'corrected',
        'resolved': '鱼=yu, 雨=yu, 与=yu, 玉=yu, 语=yu. final "u", finalKey "u"; phonologically ü. yv is a compatibility alias only.',
        'evidence': ['official 10.9c: 鱼 yuda, 与 yuaa, 雨 yuad, 玉 yuwd, 语 yuyk', 'xhup: 鱼 yu~da, 与 yu~aa, 雨 yu~ad, 玉 yu~wd, 语 yu~yk', '0 yv prefixes in official 10.9c (13,414 entries) and xhup (52,054 entries)', 'Rime flypy: dictionary yu, derives yv, preedit maps yv→yu', 'Bilibili 小小输入法: 整体认读 yu→yu', 'zhiyi_ime #49 / qingjian #422: official tables generate yu; v variants added as compatibility'],
        'engineAction': 'Emit yu canonical; optionally accept yv on input. Vectors mark codeAliases ["yv"].'
    },
    {
        'item': 'ju=jv, qu=qv, xu=xv, yu=yv',
        'brief': 'Task brief: ju=jv, qu=qv, xu=xv, yu=yv; nü=nv, lü=lv.',
        'status': 'corrected',
        'resolved': 'ju=ju, qu=qu, xu=xu, yu=yu; nü=nv, lü=lv. v is used for ü only after n/l (and in ui/ü); after j/q/x/y official 小鹤 writes u. jv/qv/xv/yv are Rime/Sogou/WeChat compatibility aliases only.',
        'evidence': ['official 10.9c: 句 jubk, 去 quts, 需 xuye, 居 ju...; 0 jv/qv/xv/yv prefixes', 'xhup: 句 ju~bk, 去 qu~ts, 需 xu~ye; 0 such prefixes', 'Bilibili 小小输入法: “ü 与 j、q、x、y 在一起使用时应写作 ju、qu、xu、yu”', '汉语拼音方案: ü 行韵母跟 j,q,x 拼时写成 ju,qu,xu，跟 n,l 拼时仍写 nü,lü', 'Rime flypy: dictionary ju/qu/xu/yu; derive adds jv/qv/xv/yv; preedit maps back'],
        'engineAction': 'Emit ju/qu/xu/yu canonical; optionally accept jv/qv/xv/yv; nü=nv, lü=lv, nüe=nt, lüe=lt unchanged.'
    },
    {
        'item': 'y/w treated as initials with orthographic remainder',
        'brief': 'Task brief: 要=yc, 有=yz, 外=wd, 万=wj, 王=wh, 文=wf, 翁=wg, 也=ye, 用=ys, ...',
        'status': 'confirmed',
        'resolved': 'Confirmed. y/w occupy key 1; key 2 is the orthographic remainder mapped through the standard final table. 也/夜=ye, 要=yc, 有=yz, 眼=yj, 样=yh, 用=ys, 外=wd, 万=wj, 王=wh, 文=wf, 翁=wg, 为=ww, 我=wo, 五=wu, 一=yi, 月=yt, 元=yr, 云=yy, 英=yk; 鸭=ya, 挖=wa, 哟=yo (single-letter remainders use their own keys, not x/c/s); 鱼=yu.',
        'evidence': ['official 10.9c prefixes include ya,yb,yc,ye,yh,yi,yj,yk,yo,yr,ys,yt,yu,yy,yz and wa,wd,wf,wg,wh,wj,wo,wu,ww', 'Rime flypy algebra: xform/(.)ao$/ etc. applied after y/w; ya→ya, wa→wa, yo→yo', 'official 看云 1.1 + official key map; xhup target chars all match', 'Bilibili 整体认读: yi yi, wu wu, yu yu, ye ye, yue yt, yuan yr, yin yb, yun yy, ying yk'],
        'engineAction': 'Treat y/w as initials; strip them, encode remainder; do not apply zero-initial rules to y/w syllables.'
    },
    {
        'item': '爱=ai (not ad), 安=an (not aj), 昂=ah',
        'brief': 'Task brief: 爱=ai, 安=an, 昂=ah.',
        'status': 'confirmed',
        'resolved': 'Confirmed. Official zero-initial rule: single-letter a/o/e double; two-letter ai/ei/ao/ou/an/en/er stay full pinyin; three-letter ang→ah, eng→eg. Rime additionally derives ad/aj/ac/ew/oz/ef aliases; not official.',
        'evidence': ['official 看云 1.1 zero-initial rule', 'official 10.9c: 0 ad/aj/ac/ew/oz/ef prefixes', 'xhup: 0 such prefixes', 'Rime algebra derive/^([aoe])([ioun])$/...; preedit maps back', 'feihe README (independent) states the same official rule'],
        'engineAction': 'Canonical ai/ei/ao/ou/an/en/er + ang=ah, eng=eg. Optional Rime aliases in codeAliases only.'
    },
    {
        'item': 'r=uan/üan, y=un/ün',
        'brief': 'Task brief: r=uan/üan, y=un/ün.',
        'status': 'confirmed-with-label-note',
        'resolved': 'Phonologically correct: r covers uan/üan, y covers un/ün. But üan is always written uan and ün always written un; the official keycap prints r=uan and y=un. t=üe has two written forms (ue after j/q/x/y, üe/ve after n/l) and the official keycap prints ue/üe.',
        'evidence': ['official key map images: R uan, T ue/üe, Y un; V ui/ü', 'official 10.9c prefixes: uan/juan/quan/xuan/yuan; un/jun/qun/xun/yun', 'Rime flypy: uan→r, un→y, [uv]e→t'],
        'engineAction': 'Use r for uan/üan, y for un/ün, t for ue/üe. For key labels, show official uan/un or phonological uan/üan & un/ün — document whichever is used; vectors carry both final and writtenFinal.'
    }
]

# ---------------- sources ------------------------------------------------
sources = [
    {'id': 'official-kancloud-1.1', 'title': '小鹤入门 · 1.1 双拼（音）', 'publisher': '小鹤官方（看云）', 'url': 'https://www.kancloud.cn/flypy/xhrm/3245086', 'kind': 'primary-official', 'accessed': '2026-12-30', 'supports': '双拼方案, 零声母 three-length rule, official mnemonic/keymap, 零声母 examples'},
    {'id': 'official-kancloud-doublepinyin', 'title': '小鹤音形 - 使用入门 · 双拼方案', 'publisher': '小鹤音形（看云）', 'url': 'https://www.kancloud.cn/xhyx/xhyx/1917920', 'kind': 'primary-official', 'accessed': '2026-12-30', 'supports': 'same rule text + official key map image'},
    {'id': 'official-kancloud-doublepinyin-2', 'title': '双拼方案', 'publisher': '看云（xhyx 镜像）', 'url': 'https://www.kancloud.cn/yphy/xhyx/2092632', 'kind': 'primary-official-mirror', 'accessed': '2026-12-30', 'supports': 'same rule text + official/智信恒 mnemonics'},
    {'id': 'official-help-site', 'title': '小鹤入门（官方帮助站点）', 'publisher': '小鹤', 'url': 'https://help.flypy.com/', 'kind': 'primary-official', 'accessed': '2026-12-30', 'supports': 'official help; extracted CHM copy checked locally'},
    {'id': 'official-keymap-1', 'title': '小鹤双拼官方键位图（看云 1.1）', 'url': 'https://img.kancloud.cn/fa/9c/fa9ccdb9696407e358be3aa09ccc479e_1100x500.webp', 'kind': 'primary-official-image', 'accessed': '2026-12-30', 'supports': '26-key layout, 秋闱软月云梳翅... mnemonic; v=zh/ui/ü with 追/鱼; r=uan, t=ue/üe, y=un'},
    {'id': 'official-keymap-2', 'title': '小鹤双拼官方键位图（看云 双拼方案）', 'url': 'https://img.kancloud.cn/8b/18/8b18a2c1a47537a6c5cba38d134b5815_1100x500.png', 'kind': 'primary-official-image', 'accessed': '2026-12-30', 'supports': 'key layout with initial roles (red) and final roles (blue)'},
    {'id': 'official-10.9c', 'title': '小鹤音形 10.9c 官方码表（primary + full-char, 提取）', 'publisher': 'jqtmviyu/flypy (README: 基于官方 10.9c 提取的码表)', 'url': 'https://github.com/jqtmviyu/flypy', 'files': ['flypy/flypy.primary.dict.yaml', 'flypy/flypy.full.char.dict.yaml', 'flypy_help.chm'], 'kind': 'primary-official-code-table', 'accessed': '2026-12-30', 'supports': 'canonical 音码 for 13,414 single-char entries; 鱼=yuda, 与=yuaa, 雨=yuad, 玉=yuwd, 语=yuyk, 句=jubk, 去=quts, 需=xuye, 女=nv, 绿=lv, 略=lt, 月=yt, 元=yr, 云=yy, 用=ys, 有=yz, 外=wd, 万=wj, 王=wh, 文=wf, 翁=wg, 要=yc, 也=ye, 眼=yj, 样=yh, 英=yk, 为=ww, 我=wo, 五=wu, 一=yi, 鸭=ya, 挖=wa, 哟=yo, 咯=lo, 呣=om, 嗯=en/on/og, 唔=on/og/wu; 0 jv/qv/xv/yv/ad/aj/ac/ew/oz/ef prefixes'},
    {'id': 'official-help-chm', 'title': '小鹤音形官方帮助 CHM（1.shuangpin / 5_3lingshengmu 零声母 / 2_4lz 拆分例字 / help.html）', 'publisher': 'jqtmviyu/flypy (flypy_help.chm)', 'url': 'https://github.com/jqtmviyu/flypy/blob/main/flypy_help.chm', 'kind': 'primary-official-help', 'accessed': '2026-12-30', 'supports': '零声母 12 syllables: a, an, ai, ao, ang, e, en, ei, er, eng, o, ou; 双字母保持全拼; examples 鹤=hedn, 玉=yuwd, 屿=yuey, 律=lviy, 具=juqb, 却=qtte, 雪=xtye, 双拼=ulpb'},
    {'id': 'rime-flypy', 'title': 'Rime double_pinyin_flypy.schema.yaml (v0.18)', 'publisher': 'rime/rime-double-pinyin', 'url': 'https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml', 'kind': 'independent-reference-implementation', 'accessed': '2026-12-30', 'supports': 'speller algebra; canonical yu/ju/qu/xu; derive adds yv/jv/qv/xv; derive zero-initial ad/aj/ac/ew/oz/ef; y/w handling; ue→t, uan→r, un→y; preedit maps aliases back'},
    {'id': 'rime-luna', 'title': 'Rime luna_pinyin.dict.yaml (2024.02.10)', 'publisher': 'rime/rime-luna-pinyin', 'url': 'https://github.com/rime/rime-luna-pinyin', 'kind': 'independent-pinyin-data', 'accessed': '2026-12-30', 'supports': 'readings yu/nv/lv/lve/jue/... for mechanical verification'},
    {'id': 'xhup-lookup', 'title': 'xhup-lookup / 小鹤反查（flypy_chars + ext, 2026-01-21）', 'publisher': 'cyriusweng/xhup-lookup; data from boomker/rime-fast-xhup', 'url': 'https://github.com/cyriusweng/xhup-lookup', 'kind': 'independent-implementation', 'accessed': '2026-12-30', 'supports': '52,054 音形 entries (9,792 core + 42,262 ext); 鱼 yu~da, 与 yu~aa, 雨 yu~ad; 0 jv/qv/xv/yv/ad/aj/ac/ew/oz/ef prefixes; 万 wj/mo; 女 nv; 绿 lv; 略 lt'},
    {'id': 'xhup-fast', 'title': 'rime-fast-xhup 码表（xhup-lookup 数据来源）', 'publisher': 'boomker/rime-fast-xhup', 'url': 'https://github.com/boomker/rime-fast-xhup', 'kind': 'independent-implementation', 'accessed': '2026-12-30', 'supports': 'upstream of xhup data'},
    {'id': 'bilibili-xiaoxiao', 'title': '小小输入法简介（小鹤双拼挂接规则）', 'publisher': '哔哩哔哩', 'url': 'https://www.bilibili.com/opus/811746680062869529', 'kind': 'independent-tutorial', 'accessed': '2026-12-30', 'supports': '整体认读音节: zhi vi, chi ii, shi ui, ri ri, zi zi, ci ci, si si, yi yi, wu wu, yu yu, ye ye, yue yt, yuan yr, yin yb, yun yy, ying yk; “ü 与 j/q/x/y 在一起使用时应写作 ju、qu、xu、yu”'},
    {'id': 'sengjik-codetable', 'title': 'FlyPY-CodeTable：小鹤音形全码字/码表生成器', 'publisher': 'Seng-Jik/FlyPY-CodeTable', 'url': 'https://github.com/Seng-Jik/FlyPY-CodeTable', 'kind': 'independent-implementation', 'accessed': '2026-12-30', 'supports': '音码 rules: ü after n/l written v; after j/q/x/y written u; zero initial a/o/e doubled, ai/ei/ao/ou/an/en/er unchanged, ang/eng→ah/eg; syllabic nasals m/n/ng→om/on/og (官方特殊码); 418 codes / 419 syllables'},
    {'id': 'feihe', 'title': '飞鹤（小鹤双拼）输入法 README', 'publisher': 'icefairy/feihe', 'url': 'https://github.com/icefairy/feihe', 'kind': 'independent-implementation', 'accessed': '2026-12-30', 'supports': 'same layout, zero-initial three-length rule, ü examples (lv, xue→xt), y/w as initials'},
    {'id': 'qingjian-422', 'title': '双拼（小鹤等）支持用 v 输入 j/q/x/y 后的 ü（jv→ju、xv→xu）· Issue #422', 'publisher': 'qingjian-team/qingjian', 'url': 'https://github.com/qingjian-team/qingjian/issues/422', 'kind': 'independent-issue-report', 'accessed': '2026-12-30', 'supports': '小鹤 canonical ju/qu/xu/yu; jv/qv/xv/yv accepted as compatibility in Sogou/WeChat/Rime; official 小鹤 only u'},
    {'id': 'zhiyi-49', 'title': 'Linux fcitx5 兼容计划 · Issue #49（双拼 v 支持）', 'publisher': 'dd1000001000/zhiyi_ime', 'url': 'https://github.com/dd1000001000/zhiyi_ime/issues/49', 'kind': 'independent-issue-report', 'accessed': '2026-12-30', 'supports': '小鹤 table generated yu only, yv missing; fixed to accept both; same for 自然码/智能ABC'},
    {'id': 'pinyin-scheme', 'title': '中华人民共和国第一届全国人民代表大会第五次会议关于汉语拼音方案的决议（附《汉语拼音方案》）', 'publisher': '国家法律法规数据库', 'url': 'https://flk.npc.gov.cn/detail?title=%E4%B8%AD%E5%8D%8E%E4%BA%BA%E6%B0%91%E5%85%B1%E5%92%8C%E5%9B%BD%E7%AC%AC%E4%B8%80%E5%B1%8A%E5%85%A8%E5%9B%BD%E4%BA%BA%E6%B0%91%E4%BB%A3%E8%A1%A8%E5%A4%A7%E4%BC%9A%E7%AC%AC%E4%BA%94%E6%AC%A1%E4%BC%9A%E8%AE%AE%E5%85%B3%E4%BA%8E%E6%B1%89%E8%AF%AD%E6%8B%BC%E9%9F%B3%E6%96%B9%E6%A1%88%E7%9A%84%E5%86%B3%E8%AE%AE&id=328b1241fb274209ae12f9fc35cf0613', 'kind': 'primary-standard', 'accessed': '2026-12-30', 'supports': '韵母表: i-row zero-initial yi/ya/ye/yao/you/yan/yin/yang/ying/yong; u-row wu/wa/wo/wai/wei/wan/wen/wang/weng; ü-row yu/yue/yuan/yun; ü with j/q/x written ju/qu/xu, with n/l written nü/lü'},
    {'id': 'baike-xiaohe', 'title': '小鹤双拼（百度百科）', 'url': 'https://baike.baidu.com/item/%E5%B0%8F%E9%B6%B4%E9%9B%99%E6%8B%BC/6025941', 'kind': 'encyclopedia', 'accessed': '2026-12-30', 'supports': 'background: 小鹤 双声母+27 复韵母, 零声母 aa/oo/ee, ai/en/ou, ah'},
    {'id': 'wikipedia-shuangpin', 'title': '双拼（维基百科）', 'url': 'https://zh.wikipedia.org/wiki/%E5%8F%8C%E6%8B%BC', 'kind': 'encyclopedia', 'accessed': '2026-12-30', 'supports': 'background: 自然码/小鹤 zero-initial family; 18 initials + 35 finals'}
]

# ---------------- verification block -------------------------------------
# coverage
final_cov = collections.Counter()
init_cov = collections.Counter()
zero_cov = collections.Counter()
for e in syllables:
    if e['zeroInitial']:
        zero_cov[e['pinyin']] += 1
        final_cov[e['final']] += 1
    else:
        init_cov[e['initial']] += 1
        final_cov[e['final']] += 1
final_names = [f['final'] for f in finals]
assert len(finals) == 35, len(finals)
for fn in final_names:
    if final_cov[fn] < 2:
        raise ValueError('final coverage <2: %s (%d)' % (fn, final_cov[fn]))
for ini in INITIALS_ORDER:
    if init_cov[ini] < 1:
        raise ValueError('initial not covered: %s' % ini)
assert len(init_cov) == 23, len(init_cov)
assert set(zero_cov) == set(ZERO_INITIALS), (set(zero_cov), set(ZERO_INITIALS))
assert len(zero_initials) == 12
for e in tricky:
    if e['code'] != e['initialKey'] + e['finalKey']:
        raise ValueError('tricky code mismatch: %s %s' % (e['pinyin'], e['char']))

# recompute corroboration
n_both = n_off_only = n_xh_only = n_neither = 0
for e in syllables:
    ch, code = e['char'], e['code']
    o = code in off_codes.get(ch, set())
    x = code in xh_codes.get(ch, set())
    if o and x: n_both += 1
    elif o: n_off_only += 1
    elif x: n_xh_only += 1
    else: n_neither += 1
assert n_neither == 0

# all tricky also check corroboration
tricky_unc = []
for e in tricky:
    ch, code = e['char'], e['code']
    if code not in off_codes.get(ch, set()) and code not in xh_codes.get(ch, set()):
        tricky_unc.append((e['pinyin'], ch, code))
assert not tricky_unc, tricky_unc

verification = {
    'generatedBy': 'tools/mapping-check/build_vectors.py',
    'verifiedOn': '2026-12-30',
    'tools': ['tools/mapping-check/xiaohe_map.py', 'tools/mapping-check/candidates.py', 'tools/mapping-check/verify_mapping.py', 'tools/mapping-check/build_vectors.py'],
    'candidateValidation': {
        'candidates': len(CANDIDATES),
        'syllableVectors': len(syllables),
        'zeroInitialVectorsInSyllables': sum(1 for e in syllables if e['zeroInitial']),
        'allPinyinReadingsCorroborated': True,
        'allCodesCorroboratedByOfficialOrXhup': True,
        'corroboration': {'bothOfficialAndXhup': n_both, 'officialOnly': n_off_only, 'xhupOnly': n_xh_only, 'neither': n_neither},
        'xhupOnlyNote': '泳 (xhup ys), 诶 (xhup ei) and 鞥 (xhup eg) are valid standard syllables; official 10.9c primary/full omit them, xhup covers them, and the rules produce them.'
    },
    'coverage': {
        'finalsInTable': len(finals),
        'keyedFinals': 34,
        'specialFinal': 'er',
        'finalsWithAtLeast2Examples': sum(1 for f in finals if len(f['examples']) >= 2),
        'initialsCovered': sorted(init_cov.keys(), key=lambda x: INITIALS_ORDER.index(x)),
        'initialsCoveredCount': len(init_cov),
        'zeroInitialsCovered': sorted(zero_cov.keys()),
        'zeroInitialCount': len(zero_initials),
        'trickyCount': len(tricky),
        'edgeCaseGroups': len(edge_cases),
        'keyLayoutKeys': len(key_layout),
        'multiFinalKeys': [k['key'] for k in key_layout if k['multiFinal']],
        'spellingVariantKeys': [k['key'] for k in key_layout if k['spellingVariants']],
    },
    'official10_9c': {
        'singleCharEntries': len(off_entries),
        'distinctTwoKeyPrefixes': len(off_prefixes),
        'matchedByRulesPlusPypinyinLuna': len(off_entries) - len(off_mismatch),
        'mismatches': [{'char': c, 'code': code} for c, code in off_mismatch],
        'aliasPrefixCounts': off_alias_counts,
        'note': '10 mismatches are rare/alternate readings (e.g. 谌 shèn→uf, 乐 lào→lc) or the one-off 鹤 eh; no jv/qv/xv/yv/ad/aj/ac/ew/oz/ef prefix occurs.'
    },
    'xhup2026': {
        'coreEntries': len(xhup),
        'extEntries': len(xhup_ext),
        'totalEntries': len(xh_all),
        'distinctCorePrefixes': 412,
        'distinctAllPrefixes': len(xh_prefixes),
        'aliasPrefixCounts': xh_alias_counts,
        'note': 'Across 52,054 entries (core 9,792 + ext 42,262) there are zero jv/qv/xv/yv/ad/aj/ac/ew/oz/ef prefixes. Target characters all match official 10.9c.'
    },
    'rimeAlgebraAliases': {
        'jqxyUToV': {'ju': 'jv', 'qu': 'qv', 'xu': 'xv', 'yu': 'yv'},
        'zeroInitial': {'ai': 'ad', 'ei': 'ew', 'ao': 'ac', 'ou': 'oz', 'an': 'aj', 'en': 'ef'},
        'literalNasals': {'m': 'm', 'n': 'n', 'ng': 'ng'},
        'note': 'Rime algebra leaves m/n/ng literal; official 10.9c uses om/on/og for m/n/ng.'
    }
}

# ---------------- assemble ------------------------------------------------
doc = {
    'scheme': 'xiaohe',
    'schemeName': '小鹤双拼',
    'longName': '小鹤音形·双拼（音码）',
    'version': '1.0.0',
    'generatedAt': '2026-12-30',
    'description': 'Authoritative 小鹤双拼 音码 mapping and validated test vectors. Canonical codes follow 小鹤音形 10.9c / 看云 / xhup; Rime/Sogou/WeChat compatibility aliases are marked separately (codeAliases, compatibility) and never replace canonical codes.',
    'canonicalRules': {
        'keyCount': 26,
        'initials': 23,
        'keyedFinals': 34,
        'specialFinal': 'er',
        'zeroInitials': 12,
        'initialsNote': 'zh→v, ch→i, sh→u; y and w are treated as initials (key 1) with orthographic remainder on key 2.',
        'zeroInitialRule': 'Single-letter a/o/e repeat (aa/oo/ee); two-letter ai/ei/ao/ou/an/en/er keep full pinyin; three-letter ang→ah, eng→eg.',
        'jqxyRule': 'ü after j/q/x/y is written u and encoded on u (ju/qu/xu/yu; jue=jt, juan=jr, jun=jy). v is used for ü after n/l (nv/lv; nüe=nt, lüe=lt). Rime/Sogou/WeChat accept jv/qv/xv/yv as input aliases only.',
        'yRule': 'y initial + orthographic remainder: yao=yc, you=yz, yan=yj, yang=yh, yin=yb, ying=yk, yong=ys, ye=ye, yi=yi, yu=yu, yue=yt, yuan=yr, yun=yy, ya=ya, yo=yo.',
        'wRule': 'w initial + orthographic remainder: wai=wd, wan=wj, wang=wh, wen=wf, weng=wg, wei=ww, wo=wo, wu=wu, wa=wa.',
        'sharedFinalsKeys': ['o', 'r', 'y', 's', 'k', 'l', 'x', 'v'],
        'spellingVariantKey': 't (ue after j/q/x/y; üe/ve after n/l; one final → t)',
        'keycapPolicy': 'Official keycaps print r=uan, t=ue/üe, y=un, v=ui/ü, o=o/uo, s=ong/iong, k=uai/ing, l=iang/uang, x=ia/ua. Phonological coverage is r=uan/üan, y=un/ün (üan/ün are always written uan/un).'
    },
    'finals': finals,
    'initialKeys': {k: INITIAL_KEYS[k] for k in INITIALS_ORDER},
    'writtenFinalKeys': {
        'a': 'a', 'o': 'o', 'e': 'e', 'i': 'i', 'u': 'u', 'v': 'v', 'ü': 'v',
        'ai': 'd', 'ei': 'w', 'ui': 'v', 'ao': 'c', 'ou': 'z', 'iu': 'q', 'ie': 'p',
        'ue': 't', 've': 't', 'üe': 't',
        'an': 'j', 'en': 'f', 'in': 'b', 'un': 'y', 'ün': 'y',
        'ang': 'h', 'eng': 'g', 'ing': 'k', 'ong': 's',
        'ia': 'x', 'ua': 'x', 'uo': 'o', 'uai': 'k', 'uan': 'r', 'üan': 'r',
        'iao': 'n', 'ian': 'm', 'iang': 'l', 'uang': 'l', 'iong': 's'
    },
    'sharedFinalKeys': {
        'o': ['o', 'uo'], 'r': ['uan', 'üan'], 'y': ['un', 'ün'], 's': ['ong', 'iong'],
        'k': ['ing', 'uai'], 'l': ['iang', 'uang'], 'x': ['ia', 'ua'], 'v': ['ui', 'ü'],
        't': ['üe']
    },
    'keyLayout': key_layout,
    'syllables': syllables,
    'zeroInitials': zero_initials,
    'tricky': tricky,
    'edgeCases': edge_cases,
    'compatibility': compatibility,
    'correctionsToBrief': corrections,
    'verification': verification,
    'sources': sources,
    'notes': [
        'canonical code = initialKey + finalKey for every vector (for zero-initial, initialKey is the zero-initial first key and finalKey is the literal second pressed key).',
        'For zero-initial entries, finalKey is the pressed key, NOT FINAL_KEYS[final]: 爱 ai has finalKey i (pressed), while the ai final key is d; 昂 ang has finalKey h. Use zeroInitial:true + code for encoding.',
        'For non-zero entries, final is the canonical final-table name and finalKey = FINAL_KEYS[final]; writtenFinal is the actual orthographic remainder (e.g. 月 yue: writtenFinal ue, final üe, finalKey t; 鱼 yu: writtenFinal u, final u, finalKey u; 女 nü: writtenFinal ü, final ü, finalKey v).',
        'phonologicalFinal is given when the linguistic final differs from final (y/w glides and j/q/x/y + u): 要 ao→iao, 也 e→ie, 有 ou→iou, 用 ong→iong, 外 ai→uai, 万 an→uan, 王 ang→uang, 文 en→uen, 翁 eng→ueng, 为 ei→uei, 我 o→uo, 鸭 a→ia, 挖 a→ua, 鱼/居/去/需 u→ü.',
        'codeAliases are compatibility aliases accepted on input by Rime/Sogou/WeChat; canonical output is always code. Official 10.9c and xhup contain zero jv/qv/xv/yv/ad/aj/ac/ew/oz/ef prefixes.',
        'The official v-key mnemonic 鱼 labels the ü phoneme (as in nv/lv, lüe); it is not a code yv. Official 10.9c: 鱼=yuda, 与=yuaa, 雨=yuad, 玉=yuwd, 语=yuyk; 鱼=yu canonical.',
        'Interjections: official 10.9c uses om/on/og for m/n/ng; Rime flypy passes m/n/ng literally; xhup uses ng for 嗯/唔. These are in edgeCases, not core syllables (except 嗯→en and 哼→heng).',
        'er is not one of the 34 keyed finals; it appears in finals as a special entry (key null) and in zeroInitials with examples.',
        'Some common characters are polyphonic; each vector states the pinyin being encoded. Characters with multiple readings may appear more than once with different pinyin (e.g. 乐 le/yt, 约 yt/yc).',
        'The full raw research/verification report lives under tools/mapping-check/research/ (report-verify.txt, report-official.txt, report-edge.txt); scripts are reproducible with the bundled Python + pypinyin in tools/mapping-check/.pylib.'
    ]
}

# final self-checks
assert doc['scheme'] == 'xiaohe'
assert len(doc['initialKeys']) == 23
assert len(doc['finals']) == 35
assert len(doc['zeroInitials']) == 12
assert len(doc['syllables']) >= 120
for e in doc['syllables']:
    assert e['code'] == e['initialKey'] + e['finalKey'], (e['pinyin'], e['char'])
    if not e['zeroInitial']:
        assert e['finalKey'] == FINAL_KEYS[e['final']], (e['pinyin'], e['char'], e['final'], e['finalKey'])
        assert e['initialKey'] == INITIAL_KEYS[e['initial']]
    assert e['pinyinAscii'] == normalize_pinyin(e['pinyin'])

os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
with open(OUT_PATH, 'w', encoding='utf-8') as f:
    json.dump(doc, f, ensure_ascii=False, indent=2)
    f.write('\n')

print('WROTE', OUT_PATH)
print('syllables:', len(syllables), '| zero-initial in syllables:', sum(1 for e in syllables if e['zeroInitial']))
print('finals:', len(finals), '| examples:', {f['final']: len(f['examples']) for f in finals})
print('initials covered:', len(init_cov), '| zeros:', len(zero_initials), '| tricky:', len(tricky), '| edge groups:', len(edge_cases))
print('corroboration:', {'both': n_both, 'offOnly': n_off_only, 'xhOnly': n_xh_only, 'neither': n_neither})
print('official:', len(off_entries), 'entries,', len(off_prefixes), 'prefixes, mismatches', len(off_mismatch))
print('xhup:', len(xh_all), 'entries,', len(xh_prefixes), 'prefixes, aliases', xh_alias_counts)
