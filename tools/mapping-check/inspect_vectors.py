import json
p = r"xiaohe-shuangpin/tests/xiaohe-vectors.json"
d = json.load(open(p, encoding='utf-8'))
print('top keys:', list(d.keys()))
print('size:', __import__('os').path.getsize(p))
for key in ('yu','nü','yue','yuan','yun','yong','yao','ye','wai','wan','wang','wen','weng','wei','wo','wu','yi','ying','yan','yang','kuai','zang','cang','sang','neng','che','shu','zhi','ai','ang','er','ei','eng','en'):
    for e in d['syllables']:
        if e['pinyinAscii'] == __import__('xiaohe_map').normalize_pinyin(key) if False else False:
            pass
# print selected
def show(py, ch):
    for e in d['syllables']:
        if e['pinyin'] == py and e['char'] == ch:
            print('SYL', json.dumps(e, ensure_ascii=False))
for py,ch in [('鱼','鱼'),('女','女'),('月','月'),('元','元'),('云','云'),('用','用'),('要','要'),('也','也'),('外','外'),('万','万'),('王','王'),('文','文'),('翁','翁'),('为','为'),('我','我'),('五','五'),('一','一'),('英','英'),('眼','眼'),('样','样'),('居','居'),('去','去'),('需','需'),('车','车'),('脏','脏'),('藏','藏'),('桑','桑'),('能','能'),('爱','爱'),('安','安'),('昂','昂'),('儿','儿'),('诶','诶'),('鞥','鞥'),('咯','咯'),('哟','哟')]:
    show(py,ch)
print('--- zeroInitials ---')
for z in d['zeroInitials']:
    print(json.dumps(z, ensure_ascii=False))
print('--- finals keys ---')
for f in d['finals']:
    print(f['final'], f['key'], f['aliases'], '| keycap:', f['keycapLabel'], '| shared:', f['sharedKey'], '| ex:', [x['char'] for x in f['examples']][:5])
