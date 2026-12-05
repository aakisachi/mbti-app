// ============================================================
//  都道府県ランキングの集計サーバーとのやりとり
//  TF.CONFIG.STATS_ENDPOINT（Google Apps Script のURL）が空のあいだは「準備中」扱い
// ============================================================
var TF = (globalThis.TF = globalThis.TF || {});

(function () {
  var CACHE_KEY = "seikaku-lab:stats-cache";
  var CACHE_MS = 5 * 60 * 1000;

  function endpoint() {
    return (TF.CONFIG && TF.CONFIG.STATS_ENDPOINT) || "";
  }

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (Date.now() - c.at > CACHE_MS) return null;
      return c.data;
    } catch (e) { return null; }
  }
  function writeCache(data) {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) {}
  }

  // サーバーの返す形を検証して、使える形に整える
  function normalize(json) {
    if (!json || typeof json !== "object" || !json.prefs) throw new Error("invalid stats");
    var prefs = {};
    Object.keys(json.prefs).forEach(function (code) {
      var src = json.prefs[code] || {};
      var row = {};
      TF.TYPE_ORDER.forEach(function (t) {
        var n = Number(src[t]);
        row[t] = isFinite(n) && n > 0 ? Math.floor(n) : 0;
      });
      prefs[code] = row;
    });
    return { ready: true, updatedAt: json.updatedAt || null, prefs: prefs };
  }

  /**
   * 集計データを取得する。
   * @returns {Promise<{ready:boolean, error?:boolean, updatedAt, prefs}>}
   *   ready=false … 集計サーバー未設定（準備中）
   *   error=true  … 読み込みに失敗
   */
  function getStats(opts) {
    var url = endpoint();
    if (!url) return Promise.resolve({ ready: false, updatedAt: null, prefs: {} });
    var cached = opts && opts.fresh ? null : readCache();
    if (cached) return Promise.resolve(cached);
    return fetch(url, { method: "GET", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (json) {
        var data = normalize(json);
        writeCache(data);
        return data;
      })
      .catch(function () {
        return { ready: true, error: true, updatedAt: null, prefs: {} };
      });
  }

  // 端末ごとのランダムID（同じ端末からの投票は上書きされる）。
  // 端末に保存できないときは null（その場合は投票を送らない。毎回新しいIDになって何票でも入ってしまうため）
  function deviceId() {
    var storage;
    try { storage = localStorage; } catch (e) { return null; }
    return TF.core.persistentId(storage, "seikaku-lab:device", function () {
      return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    });
  }

  var sending = false;

  /**
   * 投票を送る（サーバー未設定・端末にIDを保存できない・送信中のときは送らない）
   * @returns {Promise<{ok:boolean, reason?:"off"|"no-storage"|"busy"|"network"}>}
   */
  function submitVote(prefCode, type) {
    var url = endpoint();
    if (!url) return Promise.resolve({ ok: false, reason: "off" });
    if (sending) return Promise.resolve({ ok: false, reason: "busy" });
    var id = deviceId();
    if (!id) return Promise.resolve({ ok: false, reason: "no-storage" });
    try { sessionStorage.removeItem(CACHE_KEY); } catch (e) {}
    sending = true;
    var body = JSON.stringify({ id: id, pref: Number(prefCode), type: type });
    // text/plain で送るとプリフライトが発生しない（Apps Script 向け）
    return fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body })
      .then(function () { return { ok: true }; })
      .catch(function () { return { ok: false, reason: "network" }; })
      .then(function (r) { sending = false; return r; });
  }

  TF.stats = {
    getStats: getStats,
    submitVote: submitVote,
    canStoreId: function () { return !!deviceId(); },
    isLive: function () { return !!endpoint(); }
  };
})();
