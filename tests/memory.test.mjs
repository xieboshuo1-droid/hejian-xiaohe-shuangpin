#!/usr/bin/env node
/**
 * 记忆卡逻辑测试：26 张键位卡（覆盖 34 韵母）、双韵母全对、句子库与轮换、
 * 错题本权重、最近 3 张不重复、存档迁移与读写。
 * 运行：node tests/memory.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

function loadBrowserModules() {
  const files = ['assets/js/scheme.js', 'assets/js/pinyin-engine.js', 'assets/js/memory.js'];
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  return sandbox;
}

const sandbox = loadBrowserModules();
const S = sandbox.XHScheme;
const E = sandbox.XHPinyin;
const M = sandbox.XHMemory;
const data = M.buildData(E);

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok  ' + name);
  } catch (err) {
    failed += 1;
    console.error('  FAIL ' + name + '\n       ' + (err && err.message ? err.message : err));
  }
}

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function legacyCard(final, done, firstTry, errors, attempts, lastAt) {
  const key = S.FINAL_TO_KEY[final];
  return {
    id: final, final, key, done, firstTry, errors, attempts,
    totalMs: done * 1500, bestMs: 1000, lastMs: 1500, lastAt,
    lastHidden: 'final', lastAccuracy: done ? (firstTry / done) * 100 : 0
  };
}

console.log('\n[1] 卡组：26 张键位卡 ↔ 34 个韵母');

test('卡组 26 张键位卡、覆盖 34 个韵母；双韵母键合并，K 同时覆盖 ing / uai', () => {
  assert.equal(data.deck.length, 26);
  assert.equal(new Set(data.deck.map((c) => c.id)).size, 26);
  const finals = data.deck.flatMap((c) => c.finals);
  assert.equal(finals.length, 34);
  assert.equal(new Set(finals).size, 34);
  for (const f of S.ALL_FINALS) assert.ok(finals.includes(f), '缺韵母 ' + f);
  const k = data.byId.k;
  assert.equal(k.finals.join('|'), 'ing|uai');
  assert.equal(k.finalLabel, 'ing / uai');
  assert.equal(k.keyLabel, 'K');
  assert.equal(k.isMulti, true);
  assert.equal(data.byId.ing, k, 'byId 仍可用韵母查卡');
  assert.equal(data.byId.uai, k);
  assert.equal(data.byId.n.finals.join('/'), 'iao');
  assert.equal(data.byId.r.finals.join('/'), 'uan/üan');
  assert.equal(data.byId.y.finals.join('/'), 'un/ün');
  assert.equal(data.byId.o.finals.join('/'), 'o/uo');
  assert.equal(data.byId.v.finals.join('/'), 'ui/ü');
  assert.equal(data.byId.l.finals.join('/'), 'iang/uang');
  assert.equal(data.byId.s.finals.join('/'), 'ong/iong');
  assert.equal(data.byId.x.finals.join('/'), 'ia/ua');
  for (const card of data.deck) {
    assert.equal(card.initial, undefined);
    assert.equal(card.syllable, undefined);
    for (const f of card.finals) assert.equal(S.FINAL_TO_KEY[f], card.key);
  }
});

test('句子库 53 句：更长更丰富、去重、覆盖全部 34 韵母、无零声母、无卡组外韵母', () => {
  assert.equal(data.sentences.length, 53);
  assert.equal(M.SENTENCE_BANK.length, 53);
  assert.equal(new Set(data.sentences.map((s) => s.id)).size, 53);
  assert.equal(new Set(data.sentences.map((s) => s.text)).size, 53);
  let covered = new Set();
  let longCount = 0;
  for (const s of data.sentences) {
    assert.ok(s.units.length > 0);
    assert.equal(s.totalUnits, s.units.length);
    assert.equal(new Set(s.finals).size, s.finals.length);
    assert.ok(s.finals.length >= 1);
    if (s.units.length >= 12) longCount += 1;
    for (const u of s.units) {
      assert.equal(u.zeroInitial, false, '句子不应包含零声母：' + s.text + ' / ' + u.char);
      assert.ok(u.final && u.pinyinPlain, s.text + ' ' + u.char);
      assert.ok(data.byId[u.final], '句子韵母应在卡组内：' + u.final + ' / ' + s.text);
      assert.ok(/^[a-z]{2}$/.test(u.code));
      covered.add(u.final);
    }
  }
  assert.equal(covered.size, 34, '句子库应覆盖全部 34 个韵母');
  assert.ok(longCount >= 30, '应至少有 30 句长句（≥12 字），实际 ' + longCount);
  assert.ok(Math.max(...data.sentences.map((s) => s.totalUnits)) >= 20);
});

test('句子 ready 只看韵母：所有韵母都在已练集合里', () => {
  const sentence = data.sentences.find((s) => s.id === 'm-bird-cloud');
  assert.ok(sentence);
  assert.equal(M.sentenceReady(sentence, []), false);
  assert.equal(M.sentenceReady(sentence, sentence.finals.slice(0, -1)), false);
  assert.equal(M.sentenceReady(sentence, sentence.finals), true);
  assert.equal(M.sentenceReady(sentence, new Set(sentence.finals)), true);
  assert.equal(M.sentenceReady({ finals: [] }, []), false);
});

test('选句：避开最近 4 句；优先没怎么用过的；同一条件下不连续重复', () => {
  const allFinals = S.ALL_FINALS.slice();
  const first = M.chooseTargetSentence(data.sentences, [], [], rng(1), {});
  assert.ok(first && first.finals.length <= 5, '首句应不超过 5 种韵母');
  const recent = data.sentences.slice(0, 4).map((s) => s.id);
  for (let seed = 1; seed < 30; seed += 1) {
    const next = M.chooseTargetSentence(data.sentences, allFinals, recent, rng(seed), {});
    assert.ok(next);
    assert.ok(!recent.includes(next.id), '选句不应落在最近 4 句里：' + next.id);
  }
  // 所有句子都已练，除 target 外都用了 5 次；target 只用 0 次 → 应优先 target。
  const target = data.sentences[20];
  const usage = {};
  data.sentences.forEach((s) => { usage[s.id] = s.id === target.id ? 0 : 5; });
  for (let seed = 1; seed < 20; seed += 1) {
    const next = M.chooseTargetSentence(data.sentences, allFinals, [], rng(seed), usage);
    assert.equal(next.id, target.id, '应优先选使用次数最少的句子');
  }
});

console.log('\n[2] 出题、双韵母与权重');

test('cardQuestion：单韵母与双韵母都只围绕键位/韵母；藏哪半答哪半', () => {
  const k = data.byId.k;
  let q = M.cardQuestion(k, 'final');
  assert.equal(q.hiddenRole, 'final');
  assert.equal(q.shownRole, 'key');
  assert.equal(q.shownText, 'K');
  assert.equal(q.askRole, 'final');
  assert.equal(q.targetKey, 'k');
  assert.equal(q.targetText, 'ing / uai');
  assert.equal(q.targetFinals.join('|'), 'ing|uai');
  assert.equal(q.isMulti, true);
  q = M.cardQuestion(k, 'key');
  assert.equal(q.shownText, 'ing / uai');
  assert.equal(q.askRole, 'key');
  assert.equal(q.targetKey, 'k');
  const n = data.byId.n;
  q = M.cardQuestion(n, 'final');
  assert.equal(q.targetText, 'iao');
  assert.equal(q.isMulti, false);
});

test('输入匹配：单韵母、双韵母都要对、顺序不限、连写或分隔、ü 变体、自动锁定', () => {
  assert.equal(M.RETRY_FEEDBACK_MS, 3000, '答错后应先看 3 秒再重打');
  // 自动锁定：打完整第一个韵母就 lockedCount=1，不用打 /；全部打对才 complete
  assert.equal(M.matchFinals(['ing', 'uai'], 'i').lockedCount, 0);
  assert.equal(M.matchFinals(['ing', 'uai'], 'ing').lockedCount, 1);
  assert.equal(M.matchFinals(['ing', 'uai'], 'ing').complete, false);
  assert.equal(M.matchFinals(['ing', 'uai'], 'ingu').lockedCount, 1);
  assert.equal(M.matchFinals(['ing', 'uai'], 'inguai').lockedCount, 2);
  assert.equal(M.matchFinals(['ing', 'uai'], 'uai').lockedCount, 1);
  assert.equal(M.matchFinals(['ing', 'uai'], 'uaiing').complete, true);
  assert.equal(M.matchFinals(['ing', 'uai'], 'uaiing').lockedCount, 2);
  assert.equal(M.matchFinals(['ing', 'uai'], 'x').lockedCount, 0);
  assert.equal(M.matchFinals(['uan', 'üan'], 'uan').lockedCount, 1);
  assert.equal(M.matchFinals(['uan', 'üan'], 'uanvan').complete, true);
  assert.equal(M.matchFinals(['uan', 'üan'], 'uanvan').lockedCount, 2);
  assert.equal(M.matchFinals(['ing'], 'in').lockedCount, 0);
  assert.equal(M.matchFinals(['ing'], 'ing').lockedCount, 1);
  assert.equal(M.matchFinals(['ing'], '').lockedCount, 0);
  // 单韵母
  assert.equal(M.matchSpelling('ing', 'i').prefix, true);
  assert.equal(M.matchSpelling('ing', 'in').prefix, true);
  assert.equal(M.matchSpelling('ing', 'ing').complete, true);
  assert.equal(M.matchSpelling('ing', 'ING').complete, true);
  assert.equal(M.matchSpelling('ing', 'x').prefix, false);
  assert.equal(M.matchSpelling('ing', 'n').prefix, false);
  assert.equal(M.matchSpelling('ü', 'v').complete, true);
  assert.equal(M.matchSpelling('üe', 'ue').complete, true);
  assert.equal(M.matchSpelling('üan', 'uan').complete, true);
  assert.equal(M.matchSpelling('ün', 'un').complete, true);
  // 双韵母：只打一个不算对，仍是前缀
  let m = M.matchFinals(['ing', 'uai'], 'ing');
  assert.equal(m.complete, false);
  assert.equal(m.prefix, true);
  m = M.matchFinals(['ing', 'uai'], 'ingu');
  assert.equal(m.complete, false);
  assert.equal(m.prefix, true);
  // 两个都打对：连写、分隔、两种顺序都接受
  for (const value of ['inguai', 'uaiing', 'ing/uai', 'uai/ing', 'ing,uai', 'ing、uai', 'INGUAI', 'ing uai']) {
    m = M.matchFinals(['ing', 'uai'], value);
    assert.equal(m.complete, true, '应接受 ' + value);
  }
  m = M.matchFinals(['ing', 'uai'], 'ingx');
  assert.equal(m.complete, false);
  assert.equal(m.prefix, false);
  m = M.matchFinals(['ing', 'uai'], 'inguaix');
  assert.equal(m.complete, false);
  assert.equal(m.prefix, false);
  // ü 变体：uan/üan 两个都要
  for (const value of ['uanvan', 'vanuan', 'uanüan', 'üanuan', 'uan/van', 'uan/üan']) {
    assert.equal(M.matchFinals(['uan', 'üan'], value).complete, true, '应接受 ' + value);
  }
  assert.equal(M.matchFinals(['uan', 'üan'], 'uan').complete, false);
  assert.equal(M.matchFinals(['uan', 'üan'], 'uan').prefix, true);
  // Y: un / ün；V: ui / ü
  assert.equal(M.matchFinals(['un', 'ün'], 'unvn').complete, true);
  assert.equal(M.matchFinals(['un', 'ün'], 'unun').complete, true);
  assert.equal(M.matchFinals(['un', 'ün'], 'un').complete, false);
  assert.equal(M.matchFinals(['ui', 'ü'], 'uiv').complete, true);
  assert.equal(M.matchFinals(['ui', 'ü'], 'uiu').complete, true);
  assert.equal(M.matchFinals(['ui', 'ü'], 'ui').complete, false);
  assert.equal(M.matchFinals(['ui', 'ü'], 'v').complete, false);
  assert.equal(M.matchFinals(['ui', 'ü'], 'v').prefix, true);
});

test('权重：基础 1 + 错题次数；错得越多被抽中的概率越高', () => {
  assert.equal(M.cardWeight({}, 'k'), 1);
  assert.equal(M.cardWeight({ wrongBook: { k: { count: 3 } } }, 'k'), 4);
  assert.equal(M.cardWeight({ k: { count: 2 } }, 'k'), 3);
  const list = data.deck;
  const wrongBook = { k: { count: 5 } };
  const counts = {};
  const rand = rng(77);
  for (let i = 0; i < 3000; i += 1) {
    const c = M.weightedPick(list, wrongBook, null, rand);
    counts[c.id] = (counts[c.id] || 0) + 1;
  }
  const others = Object.keys(counts).filter((id) => id !== 'k');
  const avgOther = others.reduce((a, id) => a + counts[id], 0) / others.length;
  assert.ok(counts.k > avgOther * 2.5, 'K 权重 6，应明显高于其他：K=' + counts.k + ' 平均=' + avgOther.toFixed(1));
});

test('pickNextCard：最近 3 张不重复；目标补缺；错题卡按复习随机出', () => {
  const target = data.sentences.find((s) => s.id === 'm-bird-cloud');
  const recent = ['m', 'q', 'a'];
  for (let seed = 0; seed < 30; seed += 1) {
    const choice = M.pickNextCard({
      deck: data.deck, target, cardById: data.byId, practiced: new Set(),
      wrongBook: {}, weights: {}, recentIds: recent, completed: 2, due: false, cardsSinceReview: 0, rng: rng(seed)
    });
    assert.ok(choice && choice.card);
    assert.ok(!recent.includes(choice.card.id), '不能重复最近 3 张：' + choice.card.id);
  }
  // 目标句到期：优先补目标句的韵母所在键位
  const dueChoice = M.pickNextCard({
    deck: data.deck, target, cardById: data.byId, practiced: new Set(),
    wrongBook: {}, weights: {}, recentIds: [], completed: 6, due: true, cardsSinceReview: 0, rng: rng(1)
  });
  assert.equal(dueChoice.reason, 'target');
  assert.ok(target.finals.some((f) => dueChoice.card.finals.includes(f)));
  // 错题本中的键位即使未完成，也按复习卡处理
  const wrongBook = { k: { count: 3 } };
  const review = M.pickNextCard({
    deck: data.deck, target, cardById: data.byId, practiced: new Set(),
    wrongBook, weights: {}, recentIds: [], completed: 6, due: false, cardsSinceReview: 2, rng: rng(2)
  });
  assert.equal(review.reason, 'review');
  assert.equal(review.isReview, true);
  assert.equal(review.card.id, 'k');
  // 全练过：只出复习；最近 3 张仍被排除
  const all = new Set(data.deck.map((c) => c.id));
  for (let seed = 0; seed < 20; seed += 1) {
    const c = M.pickNextCard({
      deck: data.deck, target, cardById: data.byId, practiced: all,
      wrongBook: {}, weights: {}, recentIds: ['n', 'm', 'k'], completed: 20, due: false, cardsSinceReview: 0, rng: rng(seed)
    });
    assert.equal(c.isReview, true);
    assert.ok(!['n', 'm', 'k'].includes(c.card.id));
  }
});

test('连续抽 40 张：任何 3 张记忆卡之内无重复，权重高的 K 出现更频繁', () => {
  const rand = rng(1234);
  const recent = [];
  const wrongBook = { k: { count: 4 } };
  const weights = { k: 5 };
  const counts = {};
  for (let i = 0; i < 40; i += 1) {
    const choice = M.pickNextCard({
      deck: data.deck, target: null, cardById: data.byId, practiced: new Set(),
      wrongBook, weights, recentIds: recent, lastId: recent[recent.length - 1] || null,
      completed: i, due: false, cardsSinceReview: 0, rng: rand
    });
    assert.ok(choice && choice.card, '出题不应为空');
    const id = choice.card.id;
    assert.ok(!recent.includes(id), '最近 3 张重复了 ' + id + '，最近=' + recent.join(','));
    recent.push(id);
    if (recent.length > M.RECENT_CARD_WINDOW) recent.shift();
    counts[id] = (counts[id] || 0) + 1;
  }
  assert.ok(counts.k >= 3, 'K 权重高应多次出现，实际 ' + (counts.k || 0));
});

console.log('\n[3] 错题本、存档与迁移');

test('noteWrong：卡片/句子错误都立即计入错题本；权重与计数正确', () => {
  let a = M.emptyArchive();
  a = M.noteWrong(a, 'k', 'card', 1000);
  a = M.noteWrong(a, 'k', 'sentence', 2000);
  a = M.noteWrong(a, 'n', 'sentence', 3000);
  assert.equal(a.wrongBook.k.count, 2);
  assert.equal(a.wrongBook.k.cardCount, 1);
  assert.equal(a.wrongBook.k.sentenceCount, 1);
  assert.equal(a.wrongBook.k.lastAt, 2000);
  assert.equal(a.wrongBook.n.count, 1);
  assert.equal(a.wrongBook.n.cardCount, 0);
  assert.equal(a.wrongBook.n.sentenceCount, 1);
  assert.equal(M.cardWeight(a, 'k'), 3);
  assert.equal(M.cardWeight(a, 'n'), 2);
  assert.equal(M.cardWeight(a, 'm'), 1);
  const round = M.normalizeArchive(JSON.parse(JSON.stringify(a)));
  assert.equal(round.wrongBook.k.count, 2);
  assert.equal(round.wrongBook.k.sentenceCount, 1);
  const summary = M.archiveSummary(round, data.deck.length);
  assert.equal(summary.wrongBookCount, 2);
  assert.equal(summary.wrongBookTotal, 3);
  assert.equal(summary.cardsPracticed, 0);
  assert.equal(summary.hasData, true);
});

test('recordCard：按键位记录次数、首答、错误、用时；不改错题本', () => {
  let a = M.emptyArchive();
  a = M.noteWrong(a, 'k', 'card', 500);
  a = M.recordCard(a, {
    id: 'k', key: 'k', hiddenRole: 'final', elapsedMs: 1800, errors: 1, attempts: 4, firstTry: false, isReview: false
  }, 1000);
  a = M.recordCard(a, {
    id: 'k', key: 'k', hiddenRole: 'key', elapsedMs: 3200, errors: 2, attempts: 3, firstTry: true, isReview: true
  }, 2000);
  const c = a.cards.k;
  assert.equal(c.done, 2);
  assert.equal(c.firstTry, 1);
  assert.equal(c.errors, 3);
  assert.equal(c.attempts, 7);
  assert.equal(c.totalMs, 5000);
  assert.equal(c.bestMs, 1800);
  assert.equal(c.lastMs, 3200);
  assert.equal(c.lastAt, 2000);
  assert.equal(c.key, 'k');
  assert.equal(c.keyLabel, 'K');
  assert.equal(c.finals.join('|'), 'ing|uai');
  assert.equal(c.lastHidden, 'key');
  assert.equal(c.lastAccuracy, 100);
  assert.equal(a.wrongBook.k.count, 1, 'recordCard 不应再动错题本');
  assert.equal(a.wrongBook.k.cardCount, 1);
  assert.equal(a.wrongBook.k.sentenceCount, 0);
  assert.equal(a.wrongBook.k.lastAt, 500);
  assert.equal(a.totals.cards, 2);
  assert.equal(a.totals.newCards, 1);
  assert.equal(a.totals.reviews, 1);
  assert.equal(a.totals.firstTry, 1);
  const summary = M.archiveSummary(a, data.deck.length);
  assert.equal(summary.cardsPracticed, 1);
  assert.equal(summary.cards[0].id, 'k');
  assert.equal(summary.cards[0].finalLabel, 'ing / uai');
  assert.equal(summary.cards[0].wrongCount, 1);
  assert.equal(summary.cards[0].weight, 2);
  assert.equal(Math.round(summary.cardAccuracy), 50);
  assert.equal(summary.averageMs, 2500);
});

test('记录句子、会话与 v2 normalize 往返', () => {
  let a = M.emptyArchive();
  a = M.recordCard(a, {
    id: 'n', key: 'n', hiddenRole: 'final', elapsedMs: 1200, errors: 0, attempts: 3, firstTry: true, isReview: false
  }, 1000);
  a = M.recordSentence(a, {
    id: 'm-mom-horse', text: '妈妈骑马，马慢，妈妈骂马。', units: 10,
    firstTryUnits: 8, errors: 2, attempts: 13, elapsedMs: 21000, firstTry: false
  }, 3000);
  a = M.noteSession(a, 4000);
  const summary = M.archiveSummary(a, data.deck.length);
  assert.equal(summary.sentenceCount, 1);
  assert.equal(summary.sentenceDone, 1);
  assert.equal(summary.sentenceUnitsDone, 10);
  assert.equal(summary.sentenceFirstTry, 8);
  assert.equal(Math.round(summary.sentenceAccuracy), 80);
  assert.equal(a.totals.sessions, 1);
  assert.equal(a.totals.sentences, 1);
  assert.equal(a.totals.sentenceUnits, 10);
  const round = M.normalizeArchive(JSON.parse(JSON.stringify(a)));
  assert.equal(round.version, 2);
  assert.equal(round.cards.n.done, 1);
  assert.equal(round.cards.n.key, 'n');
  assert.equal(round.sentences['m-mom-horse'].firstTryUnits, 8);
  assert.equal(round.totals.sessions, 1);
});

test('旧 v2 韵母卡合并为键位卡：K↔ing + K↔uai 合并，错题本从 errors 初始化', () => {
  const legacy = {
    version: 2,
    cards: {
      ing: legacyCard('ing', 2, 1, 1, 4, 200),
      uai: legacyCard('uai', 1, 1, 2, 4, 100),
      iao: legacyCard('iao', 1, 1, 0, 1, 150)
    },
    sentences: {
      'm-mom-horse': { id: 'm-mom-horse', text: '妈妈骑马，马慢，妈妈骂马。', done: 1, units: 10, firstTryUnits: 8, errors: 2, attempts: 13, totalMs: 20000, bestMs: 20000, lastMs: 20000, lastAt: 300 }
    },
    totals: { sessions: 4, cards: 4, newCards: 2, reviews: 2, firstTry: 3, errors: 3, attempts: 9, totalMs: 6000 }
  };
  const a = M.normalizeArchive(legacy);
  assert.equal(Object.keys(a.cards).length, 2);
  assert.deepEqual(Object.keys(a.cards).sort(), ['k', 'n']);
  const k = a.cards.k;
  assert.equal(k.done, 3);
  assert.equal(k.firstTry, 2);
  assert.equal(k.errors, 3);
  assert.equal(k.attempts, 8);
  assert.equal(k.totalMs, 4500);
  assert.equal(k.lastAt, 200);
  assert.equal(k.finals.join('|'), 'ing|uai');
  assert.equal(a.wrongBook.k.count, 3);
  assert.equal(a.wrongBook.k.cardCount, 3);
  assert.equal(a.wrongBook.k.sentenceCount, 0);
  assert.equal(a.wrongBook.n, undefined);
  assert.equal(a.sentences['m-mom-horse'].done, 1);
  const summary = M.archiveSummary(a, data.deck.length);
  assert.equal(summary.cardsPracticed, 2);
  assert.equal(summary.cardsDone, 4);
  assert.equal(summary.sentences[0].text, '妈妈骑马，马慢，妈妈骂马。');
  assert.equal(summary.cards.find((c) => c.id === 'k').weight, 4);
});

test('旧 v1 存档、缺版本/坏字段被忽略；v2 新字段与旧字段都被纠正；无 wrongBook 时由 errors 补', () => {
  const old = M.normalizeArchive({ version: 1, cards: { feng: { id: 'feng', done: 3, firstTry: 2 } }, totals: { sessions: 4 } });
  assert.equal(Object.keys(old.cards).length, 0);
  assert.equal(old.totals.sessions, 0);
  const dirty = M.normalizeArchive({
    version: 2,
    cards: { '': { id: '', done: 'x' }, good: { id: 'ing', final: 'ing', key: 'k', done: 2, firstTry: 9, errors: -5, attempts: 2 }, badkey: { id: 'x', key: '?', done: 1 }, unknown: { id: 'zz', done: 1 } },
    sentences: { s: { id: 'm-bird-cloud', units: 'x' } },
    wrongBook: { k: { count: 0 }, bad: { count: 'x' }, n: { count: 2, cardCount: 9, sentenceCount: -2 } },
    totals: { sessions: -2 }
  });
  assert.equal(dirty.cards.k.done, 2);
  assert.equal(dirty.cards.k.firstTry, 2);
  assert.equal(dirty.cards.k.errors, 0);
  assert.deepEqual(Object.keys(dirty.cards).sort(), ['k', 'x']);
  assert.equal(dirty.cards.x.key, 'x');
  assert.equal(dirty.cards.x.finals.join('|'), 'ia|ua');
  assert.equal(dirty.sentences['m-bird-cloud'].units, 0);
  assert.equal(dirty.wrongBook.k, undefined);
  assert.equal(dirty.wrongBook.bad, undefined);
  assert.equal(dirty.wrongBook.n.count, 2);
  assert.equal(dirty.wrongBook.n.cardCount, 2, 'cardCount 不应超过 count');
  assert.equal(dirty.wrongBook.n.sentenceCount, 0);
  assert.equal(dirty.totals.sessions, 0);
  // 无 wrongBook 的旧 v2：用卡片 errors 初始化
  const legacyNoWb = M.normalizeArchive({
    version: 2,
    cards: { ing: legacyCard('ing', 1, 0, 2, 3, 100), uai: legacyCard('uai', 1, 0, 1, 2, 200) }
  });
  assert.equal(legacyNoWb.wrongBook.k.count, 3);
  assert.equal(legacyNoWb.wrongBook.k.cardCount, 3);
});

test('recordCard / noteWrong 不会复用传入对象的引用（不可变返回值）', () => {
  const base = M.emptyArchive();
  const next = M.recordCard(base, {
    id: 'n', key: 'n', hiddenRole: 'final', elapsedMs: 1000, errors: 0, attempts: 3, firstTry: true, isReview: false
  }, 1000);
  assert.equal(Object.keys(base.cards).length, 0);
  assert.equal(base.totals.cards, 0);
  assert.equal(next.cards.n.done, 1);
  const wrong = M.noteWrong(base, 'k', 'card', 1000);
  assert.equal(Object.keys(base.wrongBook).length, 0);
  assert.equal(wrong.wrongBook.k.count, 1);
});

test('模拟练习：每 6 张出一句、句子只用已练韵母、最近 4 句不重复、每 3 张不重复', () => {
  let archive = M.emptyArchive();
  let completed = 0;
  let cardsSinceReview = 0;
  const recentCards = [];
  const recentSentences = [];
  let target = M.chooseTargetSentence(data.sentences, [], [], rng(42), {});
  let sentencesShown = 0;
  let readyAt = null;
  let nextSentenceAt = M.SENTENCE_EVERY;
  const rand = rng(7);
  for (let guard = 0; guard < 80; guard += 1) {
    const practicedKeys = new Set(Object.keys(archive.cards));
    const practicedFinals = new Set();
    data.deck.forEach((card) => { if (practicedKeys.has(card.id)) card.finals.forEach((f) => practicedFinals.add(f)); });
    if (completed >= nextSentenceAt && M.sentenceReady(target, practicedFinals)) {
      if (readyAt == null) readyAt = completed;
      sentencesShown += 1;
      recentSentences.push(target.id);
      if (recentSentences.length > M.RECENT_SENTENCE_WINDOW) recentSentences.shift();
      for (const final of target.finals) assert.ok(practicedFinals.has(final), '句子不应包含未练韵母 ' + final);
      nextSentenceAt = completed + M.SENTENCE_EVERY;
      const next = M.chooseTargetSentence(data.sentences, [...practicedFinals], recentSentences, rng(guard + 5), {});
      assert.ok(next && !recentSentences.slice(0, -1).includes(next.id), '下一句不应是最近用过的');
      target = next;
      if (sentencesShown >= 2) break;
      continue;
    }
    const due = completed >= nextSentenceAt;
    const choice = M.pickNextCard({
      deck: data.deck, target, cardById: data.byId, practiced: practicedKeys,
      wrongBook: archive.wrongBook, weights: {}, recentIds: recentCards,
      lastId: recentCards[recentCards.length - 1] || null, completed, due, cardsSinceReview, rng: rand
    });
    assert.ok(choice && choice.card, '出题不应为空');
    assert.ok(!recentCards.includes(choice.card.id), '最近 3 张重复：' + choice.card.id);
    const card = choice.card;
    archive = M.recordCard(archive, {
      id: card.id, key: card.key, hiddenRole: 'final', elapsedMs: 1500, errors: 0, attempts: 1,
      firstTry: true, isReview: choice.isReview
    }, Date.now() + guard);
    completed += 1;
    recentCards.push(card.id);
    if (recentCards.length > M.RECENT_CARD_WINDOW) recentCards.shift();
    if (choice.isReview) cardsSinceReview = 0;
    else cardsSinceReview += 1;
  }
  assert.ok(sentencesShown >= 2, '应出现至少两次句子');
  assert.ok(readyAt != null, '首句应出现');
  assert.ok(readyAt >= M.SENTENCE_EVERY);
});

test('句子出错/卡片出错后错题本权重上升；之后可被抽到（最近 3 张规则仍生效）', () => {
  // 练习中答错 K：wrongBook K=1，卡片已计入已练（done=1, firstTry=0）。
  let archive = M.emptyArchive();
  archive = M.noteWrong(archive, 'k', 'card', 100);
  archive = M.recordCard(archive, { id: 'k', key: 'k', hiddenRole: 'final', elapsedMs: 900, errors: 1, attempts: 1, firstTry: false, isReview: false }, 100);
  // 句子中再错两次 K。
  archive = M.noteWrong(archive, 'k', 'sentence', 200);
  archive = M.noteWrong(archive, 'k', 'sentence', 300);
  assert.equal(M.cardWeight(archive, 'k'), 4);
  // 最近 3 张里有 K 时不能抽 K；没有时，复习池按权重有机会抽到。
  const target = data.sentences.find((s) => s.id === 'm-bird-cloud');
  const allKeys = new Set(data.deck.map((c) => c.id));
  const withKRecent = M.pickNextCard({
    deck: data.deck, target, cardById: data.byId, practiced: allKeys,
    wrongBook: archive.wrongBook, weights: null, recentIds: ['k', 'n', 'm'], completed: 6, due: false, cardsSinceReview: 2, rng: rng(3)
  });
  assert.notEqual(withKRecent.card.id, 'k');
  const seen = new Set();
  for (let seed = 0; seed < 80; seed += 1) {
    const c = M.pickNextCard({
      deck: data.deck, target, cardById: data.byId, practiced: allKeys,
      wrongBook: archive.wrongBook, weights: null, recentIds: [], completed: 6, due: false, cardsSinceReview: 2, rng: rng(seed)
    });
    seen.add(c.card.id);
  }
  assert.ok(seen.has('k'), '权重高的 K 应能被抽到');
  assert.ok(seen.size > 1, '不应只抽到 K（仍要保留随机性）');
});

console.log('\n========================================');
console.log('MEMORY TESTS: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
