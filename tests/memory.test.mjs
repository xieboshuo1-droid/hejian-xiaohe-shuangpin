#!/usr/bin/env node
/**
 * 记忆卡逻辑测试：34 个韵母 ↔ 键位、句子只含已练韵母、复习调度与存档读写。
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

console.log('\n[1] 卡组：34 个韵母 ↔ 键位');
test('卡组 34 张，全部是“键位 ↔ 韵母”：K↔ing、N↔iao，不含声母/音节', () => {
  assert.equal(data.deck.length, 34);
  assert.equal(data.deck.length, S.ALL_FINALS.length);
  assert.equal(new Set(data.deck.map((c) => c.id)).size, 34);
  for (const card of data.deck) {
    assert.equal(card.id, card.final);
    assert.equal(card.key, S.FINAL_TO_KEY[card.final]);
    assert.equal(card.keyLabel, card.key.toUpperCase());
    assert.ok(S.ALL_FINALS.includes(card.final));
    assert.equal(card.initial, undefined);
    assert.equal(card.syllable, undefined);
  }
  assert.equal(data.byId.ing.keyLabel, 'K');
  assert.equal(data.byId.ing.key, 'k');
  assert.equal(data.byId.iao.keyLabel, 'N');
  assert.equal(data.byId.e.keyLabel, 'E');
  assert.equal(data.byId['üe'].keyLabel, 'T');
  assert.equal(data.byId.ui.keyLabel, 'V');
  assert.equal(data.byId['ü'].keyLabel, 'V');
  // 同一键可以有多个韵母：K 同时对应 ing / uai；N 对应 iao
  assert.equal(data.byId.uai.keyLabel, 'K');
});

test('句子库 10 句；每句只用卡组里的韵母，finals 去重', () => {
  assert.equal(data.sentences.length, 10);
  assert.equal(data.sentences.length, M.SENTENCE_BANK.length);
  for (const s of data.sentences) {
    assert.ok(s.units.length > 0);
    assert.equal(s.totalUnits, s.units.length);
    assert.equal(new Set(s.finals).size, s.finals.length);
    assert.ok(s.finals.length >= 1);
    for (const u of s.units) {
      assert.ok(u.final, s.text + ' ' + u.char);
      assert.ok(data.byId[u.final], '句子韵母应在卡组内：' + u.final + ' / ' + s.text);
      assert.ok(S.FINAL_TO_KEY[u.final]);
      assert.ok(/^[a-z]{2}$/.test(u.code));
    }
  }
});

test('句子的 ready 只看韵母：所有韵母都在练过集合里', () => {
  const sentence = data.sentences.find((s) => s.id === 'm-bird');
  assert.ok(sentence);
  assert.equal(M.sentenceReady(sentence, []), false);
  assert.equal(M.sentenceReady(sentence, sentence.finals.slice(0, -1)), false);
  assert.equal(M.sentenceReady(sentence, sentence.finals), true);
  assert.equal(M.sentenceReady(sentence, new Set(sentence.finals)), true);
  assert.equal(M.sentenceReady({ finals: [] }, []), false);
});

test('初始目标句偏向韵母少的短句，且不重复上一句', () => {
  const first = M.chooseTargetSentence(data.sentences, [], null, rng(1));
  assert.ok(first.finals.length <= 4, '首句应不超过 4 种韵母');
  for (let seed = 1; seed < 20; seed += 1) {
    const next = M.chooseTargetSentence(data.sentences, [], first.id, rng(seed));
    assert.notEqual(next.id, first.id);
  }
});

test('藏键位/藏韵母随机；K↔ing 的提示与答案只围绕这两者', () => {
  const roles = new Set();
  for (let seed = 1; seed <= 40; seed += 1) roles.add(M.pickHiddenRole(rng(seed)));
  assert.ok(roles.has('key'), '有时应藏键位，留下韵母');
  assert.ok(roles.has('final'), '有时应藏韵母，留下键位');

  const card = data.byId.ing;
  // 藏韵母：留下键位 K，要打的是韵母 ing（输入框）
  let q = M.cardQuestion(card, 'final');
  assert.equal(q.hiddenRole, 'final');
  assert.equal(q.shownRole, 'key');
  assert.equal(q.shownText, 'K');
  assert.equal(q.askRole, 'final');
  assert.equal(q.targetText, 'ing');
  assert.equal(q.targetKey, 'k');
  // 藏键位：留下韵母 ing，要按的是 K
  q = M.cardQuestion(card, 'key');
  assert.equal(q.hiddenRole, 'key');
  assert.equal(q.shownRole, 'final');
  assert.equal(q.shownText, 'ing');
  assert.equal(q.askRole, 'key');
  assert.equal(q.targetKey, 'k');
  assert.equal(q.targetText, 'ing');
});

test('目标句到期且未练完时，强制优先目标句的韵母', () => {
  const target = data.sentences.find((s) => s.id === 'm-bird');
  const practiced = new Set();
  for (let seed = 0; seed < 20; seed += 1) {
    const choice = M.pickNextCard({
      deck: data.deck,
      target,
      cardById: data.byId,
      practiced,
      lastId: null,
      completed: 6,
      due: true,
      cardsSinceReview: 0,
      rng: rng(seed)
    });
    assert.ok(choice);
    assert.equal(choice.reason, 'target');
    assert.equal(choice.isReview, false);
    assert.ok(target.finals.includes(choice.card.id));
  }
});

test('连续两张非复习卡后强制安排复习，且不重复上一张', () => {
  const practiced = new Set(data.deck.slice(0, 12).map((c) => c.id));
  const lastId = data.deck[0].id;
  for (let seed = 0; seed < 20; seed += 1) {
    const choice = M.pickNextCard({
      deck: data.deck,
      target: data.sentences.find((s) => s.id === 'm-bird'),
      cardById: data.byId,
      practiced,
      lastId,
      completed: 6,
      due: false,
      cardsSinceReview: 2,
      rng: rng(seed)
    });
    assert.ok(choice);
    assert.equal(choice.reason, 'review');
    assert.equal(choice.isReview, true);
    assert.notEqual(choice.card.id, lastId);
    assert.ok(practiced.has(choice.card.id));
  }
});

test('全部练过且没有新卡时只出复习卡；只有上一张可选时仍能继续', () => {
  const all = new Set(data.deck.map((c) => c.id));
  const target = data.sentences.find((s) => s.id === 'm-bird');
  const choice = M.pickNextCard({
    deck: data.deck,
    target,
    cardById: data.byId,
    practiced: all,
    lastId: data.deck[0].id,
    completed: 10,
    due: false,
    cardsSinceReview: 0,
    rng: rng(9)
  });
  assert.ok(choice);
  assert.equal(choice.isReview, true);
  assert.notEqual(choice.card.id, data.deck[0].id);
});

test('输入韵母匹配：大小写、逐字前缀与 ü 的常见写法', () => {
  assert.equal(M.matchSpelling('ing', 'i').prefix, true);
  assert.equal(M.matchSpelling('ing', 'i').complete, false);
  assert.equal(M.matchSpelling('ing', 'in').prefix, true);
  assert.equal(M.matchSpelling('ing', 'ing').complete, true);
  assert.equal(M.matchSpelling('ing', 'ING').complete, true);
  assert.equal(M.matchSpelling('ing', 'x').prefix, false);
  assert.equal(M.matchSpelling('ing', 'n').prefix, false, 'N 是键位，不能拿来当 ing 的开头');
  assert.equal(M.matchSpelling('a', 'a').complete, true);
  assert.equal(M.matchSpelling('ü', 'u').complete, true);
  assert.equal(M.matchSpelling('ü', 'v').complete, true);
  assert.equal(M.matchSpelling('üe', 'u').prefix, true);
  assert.equal(M.matchSpelling('üe', 'ue').complete, true);
  assert.equal(M.matchSpelling('üe', 've').complete, true);
  assert.equal(M.matchSpelling('üe', 'yue').prefix, false);
  assert.equal(M.matchSpelling('üan', 'uan').complete, true);
  assert.equal(M.matchSpelling('ün', 'un').complete, true);
  assert.equal(M.matchSpelling('ui', 'v').complete, false);
  assert.equal(M.matchSpelling('', 'a').prefix, false);
});

test('模拟出题：6 张到期时目标句可在有限张内完成，且只含已练韵母', () => {
  let archive = M.emptyArchive();
  let completed = 0;
  let cardsSinceReview = 0;
  let lastId = null;
  let target = M.chooseTargetSentence(data.sentences, [], null, rng(42));
  let readyAt = null;
  const rand = rng(7);
  for (let guard = 0; guard < 30; guard += 1) {
    const practiced = new Set(Object.keys(archive.cards));
    const due = completed >= M.SENTENCE_EVERY;
    if (due && M.sentenceReady(target, practiced)) {
      readyAt = completed;
      break;
    }
    const choice = M.pickNextCard({
      deck: data.deck,
      target,
      cardById: data.byId,
      practiced,
      lastId,
      completed,
      due,
      cardsSinceReview,
      rng: rand
    });
    assert.ok(choice, '出题不应为空');
    const card = choice.card;
    archive = M.recordCard(archive, {
      id: card.final,
      final: card.final,
      key: card.key,
      hiddenRole: 'final',
      elapsedMs: 1500,
      errors: 0,
      attempts: 1,
      firstTry: true,
      isReview: choice.isReview
    }, Date.now() + guard);
    completed += 1;
    lastId = card.id;
    if (choice.isReview) cardsSinceReview = 0;
    else cardsSinceReview += 1;
    if (due && M.sentenceReady(target, new Set(Object.keys(archive.cards)))) {
      readyAt = completed;
      break;
    }
  }
  assert.ok(readyAt != null, '目标句应在有限张内可完成');
  const practiced = new Set(Object.keys(archive.cards));
  assert.ok(M.sentenceReady(target, practiced));
  assert.ok(readyAt <= 12, '首句应不晚于 12 张出现，实际 ' + readyAt);
  assert.ok(readyAt >= M.SENTENCE_EVERY);
  for (const final of target.finals) assert.ok(practiced.has(final));
});

test('目标句不会包含未练过的韵母（模拟到两次句子）', () => {
  let archive = M.emptyArchive();
  let completed = 0;
  let cardsSinceReview = 0;
  let lastId = null;
  let target = M.chooseTargetSentence(data.sentences, [], null, rng(99));
  let sentencesShown = 0;
  const rand = rng(123);
  let nextSentenceAt = M.SENTENCE_EVERY;
  for (let guard = 0; guard < 80; guard += 1) {
    const practiced = new Set(Object.keys(archive.cards));
    if (completed >= nextSentenceAt && M.sentenceReady(target, practiced)) {
      for (const final of target.finals) assert.ok(practiced.has(final), '句子不应包含未练韵母 ' + final);
      sentencesShown += 1;
      lastId = target.id;
      target = M.chooseTargetSentence(data.sentences, practiced, lastId, rng(guard + 5));
      nextSentenceAt = completed + M.SENTENCE_EVERY;
      if (sentencesShown >= 2) break;
      continue;
    }
    const due = completed >= nextSentenceAt;
    const choice = M.pickNextCard({
      deck: data.deck,
      target,
      cardById: data.byId,
      practiced,
      lastId,
      completed,
      due,
      cardsSinceReview,
      rng: rand
    });
    const card = choice.card;
    archive = M.recordCard(archive, {
      id: card.final,
      final: card.final,
      key: card.key,
      hiddenRole: 'key',
      elapsedMs: 1800,
      errors: 1,
      attempts: 2,
      firstTry: false,
      isReview: choice.isReview
    }, Date.now() + guard);
    completed += 1;
    lastId = card.id;
    if (choice.isReview) cardsSinceReview = 0;
    else cardsSinceReview += 1;
  }
  assert.ok(sentencesShown >= 2, '应出现至少两次句子');
});

console.log('\n[2] 存档：韵母卡用时、首答与句子记录');
test('recordCard 累计次数、首答、错误、平均/最佳/上次用时与复习计数', () => {
  let a = M.emptyArchive();
  a = M.recordCard(a, {
    id: 'ing', final: 'ing', key: 'k', hiddenRole: 'final', elapsedMs: 1800, errors: 0, attempts: 1, firstTry: true, isReview: false
  }, 1000);
  a = M.recordCard(a, {
    id: 'ing', final: 'ing', key: 'k', hiddenRole: 'key', elapsedMs: 3200, errors: 2, attempts: 3, firstTry: false, isReview: true
  }, 2000);
  const c = a.cards.ing;
  assert.equal(c.done, 2);
  assert.equal(c.firstTry, 1);
  assert.equal(c.errors, 2);
  assert.equal(c.attempts, 4);
  assert.equal(c.totalMs, 5000);
  assert.equal(c.bestMs, 1800);
  assert.equal(c.lastMs, 3200);
  assert.equal(c.lastAt, 2000);
  assert.equal(c.key, 'k');
  assert.equal(c.keyLabel, 'K');
  assert.equal(c.lastHidden, 'key');
  assert.equal(c.lastAccuracy, 0);
  assert.equal(a.totals.cards, 2);
  assert.equal(a.totals.newCards, 1);
  assert.equal(a.totals.reviews, 1);
  assert.equal(a.totals.firstTry, 1);
  const summary = M.archiveSummary(a, data.deck.length);
  assert.equal(summary.cardsPracticed, 1);
  assert.equal(summary.cardsDone, 2);
  assert.equal(Math.round(summary.cardAccuracy), 50);
  assert.equal(summary.averageMs, 2500);
  assert.equal(summary.cards[0].id, 'ing');
  assert.equal(summary.cards[0].keyLabel, 'K');
});

test('记录句子、会话与 v2 normalize 往返', () => {
  let a = M.emptyArchive();
  a = M.recordCard(a, {
    id: 'iao', final: 'iao', key: 'n', hiddenRole: 'final', elapsedMs: 1200, errors: 0, attempts: 1, firstTry: true, isReview: false
  }, 1000);
  a = M.recordSentence(a, {
    id: 'm-ma-qi', text: '妈妈骑马，马慢，妈妈骂马。', units: 10,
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
  assert.equal(round.cards.iao.done, 1);
  assert.equal(round.cards.iao.key, 'n');
  assert.equal(round.sentences['m-ma-qi'].firstTryUnits, 8);
  assert.equal(round.totals.sessions, 1);
});

test('旧 v1 存档、缺版本/坏字段被忽略；v2 非法字段被纠正', () => {
  const old = M.normalizeArchive({ version: 1, cards: { feng: { id: 'feng', done: 3, firstTry: 2 } }, totals: { sessions: 4 } });
  assert.equal(Object.keys(old.cards).length, 0);
  assert.equal(old.totals.sessions, 0);
  const dirty = M.normalizeArchive({
    version: 2,
    cards: { '': { id: '', done: 'x' }, good: { id: 'ing', final: 'ing', key: 'k', done: 2, firstTry: 9, errors: -5, attempts: 2 }, nokey: { id: 'a', final: 'a', done: 1 } },
    sentences: { s: { id: 'm-bird', units: 'x' } },
    totals: { sessions: -2 }
  });
  assert.equal(dirty.cards.ing.done, 2);
  assert.equal(dirty.cards.ing.firstTry, 2);
  assert.equal(dirty.cards.ing.errors, 0);
  assert.equal(dirty.cards.good, undefined);
  assert.equal(dirty.cards.nokey, undefined);
  assert.equal(dirty.sentences['m-bird'].units, 0);
  assert.equal(dirty.totals.sessions, 0);
});

test('recordCard 不会复用传入对象的引用（不可变返回值）', () => {
  const base = M.emptyArchive();
  const next = M.recordCard(base, {
    id: 'ing', final: 'ing', key: 'k', hiddenRole: 'final', elapsedMs: 1000, errors: 0, attempts: 1, firstTry: true, isReview: false
  }, 1000);
  assert.equal(Object.keys(base.cards).length, 0);
  assert.equal(base.totals.cards, 0);
  assert.equal(next.cards.ing.done, 1);
});

console.log('\n========================================');
console.log('MEMORY TESTS: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
