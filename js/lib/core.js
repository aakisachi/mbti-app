// ============================================================
//  画面に依存しないロジック（Node のテストからも読み込めます）
//  - 診断スコアの計算
//  - 都道府県データの集計
//  - 投票まわり（しきい値・◯人目・1端末1票）
// ============================================================
var TF = (globalThis.TF = globalThis.TF || {});

(function () {
  // ---------------------------------------------------------- 診断スコア
  /**
   * answers: 質問と同じ長さの配列。値は -2〜+2（未回答は null）
   * 戻り値: { type, axes: [{ id, left, right, letter, pct: {E:62, I:38} }] }
   */
  function computeResult(answers, questions, axes) {
    questions = questions || TF.QUESTIONS;
    axes = axes || TF.AXES;
    var letters = "";
    var outAxes = axes.map(function (ax) {
      var sum = 0, max = 0, firstSign = 0;
      questions.forEach(function (q, i) {
        if (q.axis !== ax.id) return;
        var v = answers[i];
        if (typeof v !== "number") return;
        var signed = q.agree === ax.left ? v : -v;
        if (firstSign === 0 && signed !== 0) firstSign = signed > 0 ? 1 : -1;
        sum += signed;
        max += 2;
      });
      var leftPct = max === 0 ? 50 : Math.round(50 + (sum / max) * 50);
      leftPct = Math.max(0, Math.min(100, leftPct));
      var letter;
      if (sum > 0) letter = ax.left;
      else if (sum < 0) letter = ax.right;
      else letter = firstSign > 0 ? ax.left : ax.right; // 同点のときは最初に傾いた回答を優先
      letters += letter;
      var pct = {};
      pct[ax.left] = leftPct;
      pct[ax.right] = 100 - leftPct;
      return { id: ax.id, left: ax.left, right: ax.right, letter: letter, pct: pct };
    });
    return { type: letters, axes: outAxes };
  }

  // ---------------------------------------------------------- 都道府県データ
  /**
   * 1つの地域（県 or 全国）の件数から、割合つきランキングを作る
   */
  function rankCounts(counts, typeOrder) {
    typeOrder = typeOrder || TF.TYPE_ORDER;
    counts = counts || {};
    var total = typeOrder.reduce(function (s, t) { return s + (counts[t] || 0); }, 0);
    var list = typeOrder.map(function (t) {
      var c = counts[t] || 0;
      return { type: t, count: c, pct: total ? (c / total) * 100 : 0 };
    });
    list.sort(function (x, y) { return y.count - x.count || typeOrder.indexOf(x.type) - typeOrder.indexOf(y.type); });
    list.forEach(function (x, i) { x.rank = i + 1; });
    return { total: total, list: list };
  }

  function nationalCounts(stats, typeOrder) {
    typeOrder = typeOrder || TF.TYPE_ORDER;
    var sum = {};
    typeOrder.forEach(function (t) { sum[t] = 0; });
    Object.keys(stats.prefs || {}).forEach(function (code) {
      var c = stats.prefs[code];
      typeOrder.forEach(function (t) { sum[t] += c[t] || 0; });
    });
    return sum;
  }

  /**
   * 指定タイプの割合が高い都道府県ランキング
   */
  function prefRankingForType(stats, type, prefs, min) {
    prefs = prefs || TF.PREFECTURES;
    min = Math.max(1, min || 0); // min 票に届いていない県は並べない
    var list = prefs.map(function (p) {
      var r = rankCounts(stats.prefs[p.code]);
      var item = r.list.filter(function (x) { return x.type === type; })[0];
      return { pref: p, pct: item ? item.pct : 0, count: item ? item.count : 0, total: r.total };
    }).filter(function (x) { return x.total >= min; });
    list.sort(function (a, b) { return b.pct - a.pct; });
    list.forEach(function (x, i) { x.rank = i + 1; });
    return list;
  }

  // ---------------------------------------------------------- 投票まわり
  /** 県の順位を出してよい票数（js/config.js の MIN_VOTES_TO_SHOW） */
  function minVotes() {
    var n = Number(TF.CONFIG && TF.CONFIG.MIN_VOTES_TO_SHOW);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  /**
   * 1つの地域の票が、順位を出せるだけ集まったか
   * 戻り値: { total, ready, remaining, progress(0〜100) }
   */
  function tallyStatus(counts, min, typeOrder) {
    min = min == null ? minVotes() : min;
    var total = rankCounts(counts, typeOrder).total;
    return {
      total: total,
      ready: total > 0 && total >= min,
      remaining: Math.max(0, min - total),
      progress: min > 0 ? Math.min(100, Math.round((total / min) * 100)) : 100
    };
  }

  /**
   * 「◯◯県で◯人目の◯◯タイプ」の◯人目。
   * 投票のあとに取り直した集計で、その県のそのタイプの票数（自分の票を含む）を使う。
   * まだ自分の票が集計に入っていない（0票）ときは null。
   */
  function nthVoter(stats, pref, type) {
    var row = stats && stats.prefs && stats.prefs[pref];
    var n = row ? Number(row[type]) : 0;
    return isFinite(n) && n > 0 ? Math.floor(n) : null;
  }

  /**
   * これから送る投票が、この端末の前回の投票とくらべてどうか
   * "new" … まだ投票していない / "same" … 同じ内容（送らなくてよい） / "change" … 県かタイプを変える（票は増えない）
   */
  function voteChange(prev, pref, type) {
    if (!prev || !prev.pref || !prev.type) return "new";
    return Number(prev.pref) === Number(pref) && prev.type === type ? "same" : "change";
  }

  /**
   * 端末ごとのIDを取り出す（なければ作って保存する）。
   * 保存できない（読み戻せない）ときは null を返す＝この端末からは投票を送らない。
   */
  function persistentId(storage, key, makeId) {
    try {
      var id = storage.getItem(key);
      if (id) return id;
      id = makeId();
      storage.setItem(key, id);
      return storage.getItem(key) === id ? id : null;
    } catch (e) {
      return null;
    }
  }

  TF.core = {
    minVotes: minVotes,
    tallyStatus: tallyStatus,
    nthVoter: nthVoter,
    voteChange: voteChange,
    persistentId: persistentId,
    computeResult: computeResult,
    rankCounts: rankCounts,
    nationalCounts: nationalCounts,
    prefRankingForType: prefRankingForType
  };
})();
