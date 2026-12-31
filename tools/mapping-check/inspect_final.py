import json, os
d = json.load(open(r"xiaohe-shuangpin/tests/xiaohe-vectors.json", encoding='utf-8'))
print('verification:', json.dumps(d['verification'], ensure_ascii=False, indent=2))
print('sources count:', len(d['sources']))
print('corrections items:', [(c['item'], c['status'], c['resolved'][:90]) for c in d['correctionsToBrief']])
print('sharedFinalKeys:', d['sharedFinalKeys'])
print('initialKeys:', d['initialKeys'])
print('size:', os.path.getsize(r"xiaohe-shuangpin/tests/xiaohe-vectors.json"))
