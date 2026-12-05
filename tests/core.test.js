// node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const TF = require("../tools/load-data")();
const C = TF.core;

const N = TF.QUESTIONS.length;
const fill = (v) => TF.QUESTIONS.map(() => v);

// ---------------------------------------------------------- 質問データ
test("質問は20問で、4指標×5問ずつ", () => {
  assert.equal(N, 20);
  TF.AXES.forEach((ax) => {
    const qs = TF.QUESTIONS.filter((q) => q.axis === ax.id);
    assert.equal(qs.length, 5, ax.id);
    qs.forEach((q) => assert.ok([ax.left, ax.right].includes(q.agree), q.text));
  });
  assert.equal(TF.QUIZ_LINES.length, N);
});

// ---------------------------------------------------------- スコア計算
test("全部「とてもそう思う」は ESTJ（各指標で多数派の向きに 60%）", () => {
  const r = C.computeResult(fill(2));
  assert.equal(r.type, "ESTJ");
  r.axes.forEach((a) => assert.equal(a.pct[a.letter], 60));
});

test("全部「どちらともいえない」は同点 → INFP / 50%", () => {
  const r = C.computeResult(fill(0));
  assert.equal(r.type, "INFP");
  r.axes.forEach((a) => assert.equal(a.pct[a.left], 50));
});

test("各タイプに振り切った回答で、そのタイプが100%になる", () => {
  TF.TYPE_ORDER.forEach((code) => {
    const answers = TF.QUESTIONS.map((q) => {
      const target = code[TF.AXES.findIndex((a) => a.id === q.axis)];
      return q.agree === target ? 2 : -2;
    });
    const r = C.computeResult(answers);
    assert.equal(r.type, code);
    r.axes.forEach((a) => assert.equal(a.pct[a.letter], 100));
  });
});

test("割合は常に合計100％・0〜100の範囲", () => {
  const rand = C.rng(42);
  for (let i = 0; i < 300; i++) {
    const answers = TF.QUESTIONS.map(() => Math.floor(rand() * 5) - 2);
    const r = C.computeResult(answers);
    assert.match(r.type, /^[EI][SN][TF][JP]$/);
    r.axes.forEach((a) => {
      assert.equal(a.pct[a.left] + a.pct[a.right], 100);
      assert.ok(a.pct[a.letter] >= 50, "選ばれた文字が多数派");
    });
  }
});

test("同点のときは、その指標で最初に傾いた回答を優先する", () => {
  const answers = fill(0);
  const eiIdx = TF.QUESTIONS.map((q, i) => (q.axis === "EI" ? i : -1)).filter((i) => i >= 0);
  // 1問目(E寄り)で+1、2問目(I寄り)で+1 → 合計0。最初は E 方向
  answers[eiIdx[0]] = 1;
  answers[eiIdx[1]] = 1;
  assert.equal(C.computeResult(answers).type[0], "E");
});

// ---------------------------------------------------------- タイプデータ
test("16タイプすべてに必要なデータがそろっている", () => {
  assert.equal(TF.TYPE_ORDER.length, 16);
  assert.equal(new Set(TF.TYPE_ORDER).size, 16);
  const keys = ["animal", "nick", "catch", "title", "desc", "strengths", "weak", "love", "work", "stress", "growth", "careers", "best", "good", "talk"];
  TF.TYPE_ORDER.forEach((code) => {
    const f = TF.TYPES[code].fact;
    assert.ok(f && f.title && f.text, `${code}.fact`);
  });
  const nicks = new Set();
  const animals = new Set();
  TF.TYPE_ORDER.forEach((code) => {
    const t = TF.TYPES[code];
    keys.forEach((k) => assert.ok(t[k] && t[k].length, `${code}.${k}`));
    t.best.forEach((b) => { assert.ok(TF.TYPES[b.t], `${code} best ${b.t}`); assert.notEqual(b.t, code); assert.ok(b.why); });
    t.good.forEach((c) => { assert.ok(TF.TYPES[c], `${code} good ${c}`); assert.notEqual(c, code); });
    t.talk.forEach((l) => assert.ok(["zunda", "metan"].includes(l.who)));
    nicks.add(t.nick);
    animals.add(t.animal);
    assert.ok(TF.animalSvg(code).startsWith("<svg"), `${code} の動物SVG`);
  });
  assert.equal(nicks.size, 16, "ニックネームが重複していない");
  assert.equal(animals.size, 16, "動物が重複していない");
});

test("タイプの呼び名は動画「MBTI動物図鑑」と同じ", () => {
  const names = {
    INTJ: "建築家", INTP: "論理学者", ENTJ: "指揮官", ENTP: "討論者",
    INFJ: "提唱者", INFP: "仲介者", ENFJ: "主人公", ENFP: "運動家",
    ISTJ: "管理者", ISFJ: "擁護者", ESTJ: "幹部", ESFJ: "領事",
    ISTP: "巨匠", ISFP: "冒険家", ESTP: "起業家", ESFP: "エンターテイナー"
  };
  Object.keys(names).forEach((code) => assert.equal(TF.TYPES[code].nick, names[code], code));
});

test("動物は動画「MBTI動物図鑑」と同じ組み合わせ", () => {
  const zukan = {
    INTJ: "カラス", INTP: "タコ", ENTJ: "シャチ", ENTP: "キツネ",
    INFJ: "オオカミ", INFP: "ハムスター", ENFJ: "ゾウ", ENFP: "カワウソ",
    ISTJ: "ビーバー", ISFJ: "秋田犬", ESTJ: "ボーダーコリー", ESFJ: "カピバラ",
    ISTP: "ラッコ", ISFP: "ネコ", ESTP: "カンガルー", ESFP: "イルカ"
  };
  Object.keys(zukan).forEach((code) => assert.equal(TF.TYPES[code].animal, zukan[code], code));
});

test("グループ判定", () => {
  assert.equal(TF.groupOf("INTJ"), "NT");
  assert.equal(TF.groupOf("ENFP"), "NF");
  assert.equal(TF.groupOf("ISFJ"), "SJ");
  assert.equal(TF.groupOf("ESTP"), "SP");
});

// ---------------------------------------------------------- 相性
test("相性は対称で、55〜99%の範囲", () => {
  TF.TYPE_ORDER.forEach((a) => {
    TF.TYPE_ORDER.forEach((b) => {
      const x = C.compat(a, b);
      const y = C.compat(b, a);
      assert.equal(x.score, y.score, `${a}-${b}`);
      assert.equal(x.level, y.level);
      assert.ok(x.score >= 55 && x.score <= 99);
      assert.equal(x.axes.length, 4);
    });
  });
});

test("ベストパートナーは最高ランクで、理由つき", () => {
  TF.TYPE_ORDER.forEach((a) => {
    TF.TYPES[a].best.forEach((b) => {
      const r = C.compat(a, b.t);
      assert.equal(r.level, "best");
      assert.ok(r.score >= 92);
      assert.ok(r.why);
    });
  });
  assert.equal(C.compat("INFP", "INFP").level, "same");
});

// ---------------------------------------------------------- 運勢
test("運勢は日付ごとに固定で、16タイプの並べ替えになっている", () => {
  const a = C.fortune("2026-10-11");
  const b = C.fortune("2026-10-11");
  const c = C.fortune("2026-10-12");
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((x) => x.type), c.map((x) => x.type));
  assert.deepEqual(a.map((x) => x.type).sort(), TF.TYPE_ORDER.slice().sort());
  a.forEach((x, i) => {
    assert.equal(x.rank, i + 1);
    assert.notEqual(x.luckyType, x.type);
    Object.values(x.stars).forEach((s) => assert.ok(s >= 1 && s <= 5));
  });
});

// ---------------------------------------------------------- スタンプ
test("訪問スタンプの連続日数と合計", () => {
  const v = C.visitStats(["2026-10-09", "2026-10-10", "2026-10-11", "2026-10-11", "2026-10-01"], "2026-10-11");
  assert.equal(v.total, 4);
  assert.equal(v.streak, 3);
  assert.equal(C.visitStats(["2026-10-09"], "2026-10-11").streak, 0);
  assert.equal(C.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(C.addDays("2026-12-31", 1), "2027-01-01");
});

test("ひみつの会話は日数の少ない順", () => {
  for (let i = 1; i < TF.SECRETS.length; i++) assert.ok(TF.SECRETS[i].need > TF.SECRETS[i - 1].need);
});

// ---------------------------------------------------------- 都道府県
test("都道府県は47件で、タイル地図の位置が重ならない", () => {
  assert.equal(TF.PREFECTURES.length, 47);
  assert.equal(new Set(TF.PREFECTURES.map((p) => p.code)).size, 47);
  const used = new Set();
  TF.PREFECTURES.forEach((p) => {
    for (let dx = 0; dx < (p.w || 1); dx++) {
      for (let dy = 0; dy < (p.h || 1); dy++) {
        const key = `${p.x + dx},${p.y + dy}`;
        assert.ok(!used.has(key), `${p.name} が ${key} で重なっている`);
        assert.ok(p.x + dx < 12 && p.y + dy < 12, `${p.name} が地図の外`);
        used.add(key);
      }
    }
  });
});

test("都道府県の集計からランキングを計算する", () => {
  const stats = { prefs: { 13: { INFP: 30, ENFP: 20, INTJ: 10 }, 27: { ENFP: 5, ESFP: 5 }, 1: { INFP: 2 } } };
  const r = C.rankCounts(stats.prefs[13]);
  assert.equal(r.total, 60);
  assert.equal(r.list.length, 16);
  assert.equal(r.list[0].type, "INFP");
  assert.equal(r.list[0].rank, 1);
  for (let i = 1; i < r.list.length; i++) assert.ok(r.list[i - 1].count >= r.list[i].count);
  assert.ok(Math.abs(r.list.reduce((sum, x) => sum + x.pct, 0) - 100) < 1e-6);
  // 同数なら TYPE_ORDER の順（ENFP は ESFP より前）
  assert.equal(C.rankCounts(stats.prefs[27]).list[0].type, "ENFP");
  // 全国は県の合計
  const nat = C.nationalCounts(stats);
  assert.equal(nat.INFP, 32);
  assert.equal(nat.ENFP, 25);
  // データがない県は0件
  const empty = C.rankCounts({});
  assert.equal(empty.total, 0);
  empty.list.forEach((x) => assert.equal(x.pct, 0));
  // タイプ別：データのある県だけ、割合の高い順
  const byType = C.prefRankingForType(stats, "INFP");
  assert.equal(byType.length, 3);
  assert.equal(byType[0].pref.code, 1); // 北海道は100%
  assert.equal(byType[0].rank, 1);
});

// ---------------------------------------------------------- 県の集計への投票
test("票が決まった数に届くまでは「集計中・あと◯票」", () => {
  assert.equal(TF.CONFIG.MIN_VOTES_TO_SHOW, 20);
  assert.equal(C.minVotes(), 20);
  const two = C.tallyStatus({ ENFP: 2 });
  assert.equal(two.total, 2);
  assert.equal(two.ready, false);
  assert.equal(two.remaining, 18);
  assert.equal(two.progress, 10);
  const nineteen = C.tallyStatus({ INFP: 10, ENFP: 9 });
  assert.equal(nineteen.ready, false);
  assert.equal(nineteen.remaining, 1);
  const twenty = C.tallyStatus({ INFP: 10, ENFP: 10 });
  assert.equal(twenty.ready, true);
  assert.equal(twenty.remaining, 0);
  assert.equal(twenty.progress, 100);
  // 0票は「順位を出せる」にならない（基準が0でも）
  assert.equal(C.tallyStatus({}).ready, false);
  assert.equal(C.tallyStatus({}, 0).ready, false);
  assert.equal(C.tallyStatus({ INFP: 1 }, 0).ready, true);
  // 基準は引数でも変えられる
  assert.equal(C.tallyStatus({ INFP: 4 }, 5).remaining, 1);
});

test("タイプ別の県ランキングは、票が足りない県を並べない", () => {
  const stats = { prefs: { 13: { INFP: 15, ENFP: 10 }, 1: { INFP: 2 } } };
  const all = C.prefRankingForType(stats, "INFP");
  assert.equal(all.length, 2); // 基準を渡さなければ従来どおり
  const ready = C.prefRankingForType(stats, "INFP", null, 20);
  assert.equal(ready.length, 1);
  assert.equal(ready[0].pref.code, 13);
  assert.equal(ready[0].rank, 1);
});

test("「◯人目」は、取り直した集計のその県・そのタイプの票数", () => {
  const stats = { prefs: { 13: { INFP: 12, ENFP: 3 }, 27: { ESFP: 1 } } };
  assert.equal(C.nthVoter(stats, 13, "INFP"), 12);
  assert.equal(C.nthVoter(stats, "13", "INFP"), 12); // 県コードが文字列でも
  assert.equal(C.nthVoter(stats, 27, "ESFP"), 1); // 票が少なくても出す
  // 自分の票がまだ入っていない（0票・県がない）ときは null
  assert.equal(C.nthVoter(stats, 27, "INFP"), null);
  assert.equal(C.nthVoter(stats, 1, "INFP"), null);
  assert.equal(C.nthVoter({ prefs: {} }, 13, "INFP"), null);
  assert.equal(C.nthVoter(null, 13, "INFP"), null);
});

test("投票済みの判定：はじめて／同じ内容／変更", () => {
  assert.equal(C.voteChange(null, 13, "INFP"), "new");
  assert.equal(C.voteChange({ pref: 13, type: null }, 13, "INFP"), "new");
  assert.equal(C.voteChange({ pref: 13, type: "INFP" }, 13, "INFP"), "same");
  assert.equal(C.voteChange({ pref: "13", type: "INFP" }, 13, "INFP"), "same");
  assert.equal(C.voteChange({ pref: 13, type: "INFP" }, 27, "INFP"), "change");
  assert.equal(C.voteChange({ pref: 13, type: "INFP" }, 13, "ENFP"), "change");
});

test("端末のIDは保存できるときだけ使う（保存できなければ null＝投票を送らない）", () => {
  const mem = () => {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  };
  let n = 0;
  const make = () => "id-" + ++n;
  const s = mem();
  const first = C.persistentId(s, "k", make);
  assert.equal(first, "id-1");
  assert.equal(C.persistentId(s, "k", make), "id-1"); // 2回目も同じID（票は上書き）
  // 保存しようとするとエラーになる
  const throwing = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } };
  assert.equal(C.persistentId(throwing, "k", make), null);
  // 読み出しからエラー
  const blocked = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => {} };
  assert.equal(C.persistentId(blocked, "k", make), null);
  // 保存したことにしても、読み戻せない
  const forgetful = { getItem: () => null, setItem: () => {} };
  assert.equal(C.persistentId(forgetful, "k", make), null);
});
