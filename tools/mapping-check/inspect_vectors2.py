import json
d = json.load(open(r"xiaohe-shuangpin/tests/xiaohe-vectors.json", encoding='utf-8'))
def show(py, ch):
    for e in d['syllables']:
        if e['pinyin'] == py and e['char'] == ch:
            print('SYL', json.dumps(e, ensure_ascii=False))
for py,ch in [('yu','鱼'),('yu','雨'),('nü','女'),('lü','绿'),('yue','月'),('yuan','元'),('yun','云'),('yong','用'),('yao','要'),('ye','也'),('wai','外'),('wan','万'),('wang','王'),('wen','文'),('weng','翁'),('wei','为'),('wo','我'),('wu','五'),('yi','一'),('ying','英'),('yan','眼'),('yang','样'),('ju','居'),('qu','去'),('xu','需'),('che','车'),('zang','脏'),('cang','藏'),('sang','桑'),('neng','能'),('ai','爱'),('an','安'),('ang','昂'),('er','儿'),('ei','诶'),('eng','鞥'),('lo','咯'),('yo','哟'),('lüe','略'),('nüe','虐'),('jue','决'),('xue','学'),('jun','军')]:
    show(py,ch)
print('--- tricky sample ---')
for t in d['tricky'][:3] + [x for x in d['tricky'] if (x['pinyin'],x['char']) in [('yu','鱼'),('nü','女'),('ai','爱'),('zang','脏'),('yue','月'),('wai','外')]]:
    print(json.dumps(t, ensure_ascii=False))
print('--- keyLayout sample ---')
for k in d['keyLayout']:
    if k['key'] in 'rtvyiuwkox':
        print(json.dumps(k, ensure_ascii=False))
print('--- counts ---')
print('syllables', len(d['syllables']), 'tricky', len(d['tricky']), 'zero', len(d['zeroInitials']), 'finals', len(d['finals']))
print('edge groups:', [(e['id'], e['category']) for e in d['edgeCases']])
