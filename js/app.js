// ============================================================
//  16タイプ せいかくラボ — アプリ本体
//  ハッシュルーティング（#/quiz, #/result, #/vote, #/ranking ...）で画面を切り替える
// ============================================================
(function () {
  "use strict";

  var C = TF.core;
  var Q = TF.QUESTIONS;
  var TYPES = TF.TYPES;
  var main = document.getElementById("main");
  var STORE_KEY = "seikaku-lab:v1";
  var THEME_KEY = "seikaku-lab:theme";

  // ============================================================
  //  保存データ
  //  { progress: {answers, idx, done}, result: {type, axes, at}, vote: {pref, type, at, nth} }
  // ============================================================
  var store = (function () {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  })();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  }
  function myType() {
    return store.result && TYPES[store.result.type] ? store.result.type : null;
  }
  // この端末から投票済みか（store.vote = { pref, type, at, nth }。nth は最初に出した「◯人目」）
  function hasVote() {
    var v = store.vote;
    return !!(v && TYPES[v.type] && TF.prefByCode(Number(v.pref)));
  }
  function voteText(v) {
    return TF.prefByCode(Number(v.pref)).name + "・" + v.type + "タイプ";
  }

  // 以前の版で使っていた項目（来訪スタンプ・相性の招待）を片づける
  if ("visits" in store || "pendingCompat" in store) {
    delete store.visits;
    delete store.pendingCompat;
    save();
  }

  // ============================================================
  //  ユーティリティ
  // ============================================================
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function g(code) { return "g-" + TF.groupOf(code); }
  // タイプの印（いまはグループ色の丸に4文字。TF.CONFIG.TYPE_ART を "image" にすると img/types/ の絵を丸の中に出す）
  // size は丸の直径（px）。文字の大きさも直径に合わせて決まる
  function typeMark(code, size) {
    var img = TF.CONFIG.TYPE_ART === "image"
      ? '<img src="img/types/' + code.toLowerCase() + '.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()">'
      : "";
    return '<span class="tmark ' + g(code) + '" style="--tm:' + (size || 64) + 'px" aria-hidden="true"><span class="tm-code">' + code + "</span>" + img + "</span>";
  }
  function fmt(n) { return Number(n).toLocaleString("ja-JP"); }
  function updatedLabel(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function pct1(n) { return (Math.round(n * 10) / 10).toFixed(1); }
  var ICONS = {
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.5"/>',
    share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5"/>',
    map: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    vote: '<path d="M4 13h16v7H4zM8 13V4h8v9"/><path d="M10.5 8l1.2 1.2L14 7"/>'
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || "") + "</svg>";
  }
  function avatar(who) {
    return '<div class="avatar ' + who + '">' + TF.navArt(who, { face: true, decorative: true }) + "</div>";
  }

  function talk(lines) {
    return '<div class="talk">' + lines.map(function (l) {
      var info = TF.NAV_INFO[l.who];
      return '<div class="talk-row' + (l.who === "metan" ? " right" : "") + '">' +
        avatar(l.who, l.face) +
        '<p class="bubble"><span class="who ' + l.who + '">' + esc(info.name) + "</span>" + esc(l.text) + "</p></div>";
    }).join("") + "</div>";
  }
  // 「投票済み：東京都・INFPタイプ」の1行
  function votedLine(extra) {
    if (!hasVote()) return "";
    return '<p class="voted-line">' + icon("vote") + "<span>投票済み：<b>" + esc(voteText(store.vote)) + "</b></span>" + (extra || "") + "</p>";
  }
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  // 公開URLの基準（ローカルで開いているときは設定のURLを使う）
  function baseUrl() {
    if (/^https?:$/.test(location.protocol)) return new URL(".", location.href).href;
    return TF.CONFIG.SITE_URL;
  }
  function appUrl(hash) { return baseUrl() + "index.html" + hash; }
  function hashtags() { return TF.CONFIG.HASHTAGS.map(function (h) { return "#" + h; }).join(" "); }

  // ============================================================
  //  ルーター
  // ============================================================
  var current = { path: null };
  var cleanup = [];
  var firstRender = true;
  // キーボードで操作しているか（フォーカス移動の判断に使う）
  var kbMode = false;
  document.addEventListener("keydown", function (e) { if (e.key === "Tab" || /^[1-5]$/.test(e.key) || e.key.indexOf("Arrow") === 0) kbMode = true; });
  document.addEventListener("pointerdown", function () { kbMode = false; });

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, "");
    var qi = h.indexOf("?");
    var path = qi === -1 ? h : h.slice(0, qi);
    var query = new URLSearchParams(qi === -1 ? "" : h.slice(qi + 1));
    var parts = path.split("/").filter(Boolean);
    return { parts: parts, query: query, base: parts[0] || "" };
  }

  function go(hash, replace) {
    if (replace) {
      history.replaceState(null, "", hash);
      route();
    } else {
      location.hash = hash;
    }
  }

  var NAV_OF = { "": "home", quiz: "home", result: "home", vote: "home", ranking: "ranking", about: "about" };

  function route() {
    var r = parseHash();
    cleanup.forEach(function (fn) { try { fn(); } catch (e) {} });
    cleanup = [];

    var samePage = current.path === r.base + "/" + (r.parts[1] || "");
    var prevY = window.scrollY;
    current.path = r.base + "/" + (r.parts[1] || "");

    main.classList.remove("wide");
    var title = "";
    switch (r.base) {
      case "": title = renderHome(); break;
      case "quiz": title = renderQuiz(); break;
      case "result": title = renderResultRoute(); break;
      case "vote": title = renderVote(r.parts, r.query); break;
      case "ranking": title = renderRanking(r.query); break;
      case "about": title = renderAbout(); break;
      default: go("#/", true); return; // 以前あった #/fortune #/compat #/types #/type/XXXX #/secrets もホームへ
    }
    if (title === null) return; // リダイレクト済み
    document.title = (title ? title + "｜" : "") + TF.CONFIG.SITE_NAME;

    var nav = NAV_OF[r.base];
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.getAttribute("data-nav") === nav) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    if (samePage) {
      window.scrollTo(0, prevY);
    } else {
      window.scrollTo(0, 0);
      // 画面が変わったことをスクリーンリーダーに伝える（初回表示は除く）
      var h1 = main.querySelector("h1");
      if (h1 && !firstRender) {
        h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: true });
      }
    }
    firstRender = false;
  }

  function setView(html, cls) {
    main.innerHTML = '<div class="view ' + (cls || "") + '">' + html + "</div>";
  }

  // ============================================================
  //  ホーム
  // ============================================================
  // 県ごとに色をぬった小さな地図（色＝その県で1位のタイプのグループ。票が足りない県はしま模様）
  function miniMap(stats) {
    return '<div class="mini-map" aria-hidden="true">' + TF.PREFECTURES.map(function (p) {
      var counts = stats.prefs[p.code];
      var st = C.tallyStatus(counts);
      var cls = st.ready ? g(C.rankCounts(counts).list[0].type) : st.total ? "pending" : "";
      var pos = p.w ? "grid-column:" + (p.x + 1) + " / span " + p.w + ";grid-row:" + (p.y + 1) + " / span " + p.h : "grid-column:" + (p.x + 1) + ";grid-row:" + (p.y + 1);
      return '<i class="' + cls + '" style="' + pos + '"></i>';
    }).join("") + "</div>";
  }

  // ホームの「いまの集計」（読み込んでから中身を入れる）
  function drawHomeTally() {
    var box = document.getElementById("homeTally");
    if (!box) return;
    if (!TF.stats.isLive()) {
      box.innerHTML = '<p class="small muted">県ごとの集計は、ただいま準備中なのだ。</p>';
      return;
    }
    withStats(function (stats) {
      box = document.getElementById("homeTally");
      if (!box) return; // 画面が変わっていたら何もしない
      if (stats.error) {
        statsCache = null; // 次回また読み込みを試す
        box.innerHTML = '<div class="notice">' + icon("warn") + "<span>集計を読み込めなかったのだ…。時間をおいて、もう一度開いてみてね。</span></div>" +
          '<a class="btn btn-sm" href="#/ranking">' + icon("map") + "県別ランキングを見る</a>";
        return;
      }
      var total = C.rankCounts(C.nationalCounts(stats)).total;
      var ready = TF.PREFECTURES.filter(function (p) { return C.tallyStatus(stats.prefs[p.code]).ready; });
      var status = !total
        ? "まだ投票がないのだ。あなたの県の最初の1人になってほしいのだ！"
        : !ready.length
        ? "どの県もまだ集計中なのだ。1つの県に" + C.minVotes() + "票集まると、その県の順位が出るのだ。"
        : "順位が出た県：" + ready.length + " / 47。ほかの県は" + C.minVotes() + "票集まるまで集計中なのだ。";
      box.innerHTML = '<div class="ht-text">' +
        '<p class="ht-total">全国の回答 <b class="latin">' + fmt(total) + "</b>人</p>" +
        '<p class="small muted">' + esc(status) + "</p>" +
        '<a class="btn btn-sm" href="#/ranking">' + icon("map") + "県別ランキングを見る</a></div>" +
        miniMap(stats);
    });
  }

  function renderHome() {
    var p = store.progress;
    var inProgress = p && !p.done && p.answers && p.answers.some(function (a) { return a !== null; });
    var answered = inProgress ? p.answers.filter(function (a) { return a !== null; }).length : 0;
    var mine = myType();

    // 入口は2つ：診断する／自分のタイプを知っている（どちらも最後に県をえらんで投票）
    var startBtns = '<div class="entry-btns">' +
      (inProgress
        ? '<a class="btn btn-zunda btn-lg" href="#/quiz">診断の続きから（' + answered + "/" + Q.length + "）" + icon("arrowR") + "</a>"
        : '<button class="btn btn-zunda btn-lg" type="button" data-action="restart">' + (mine ? "もう一度診断する（約3分）" : "診断する（20問・約3分）") + icon("arrowR") + "</button>") +
      '<a class="btn btn-metan btn-lg" href="#/vote">自分のタイプを知っている' + icon("arrowR") + "</a></div>" +
      (inProgress ? '<button class="btn btn-ghost btn-sm" type="button" data-action="restart">診断を最初からやり直す</button>' : "") +
      (hasVote()
        ? votedLine('<a class="text-link" href="#/vote/done">結果を見る</a>')
        : '<p class="entry-note">どちらも最後に住んでいる県をえらぶと、県ごとのタイプ集計に入ります。集めるのはタイプと県だけです。</p>');

    var hero = '<section class="hero" aria-labelledby="heroTitle">' +
      '<div class="hero-copy">' +
      '<span class="hero-tag"><span class="dots"><span>' + TF.navArt("zunda", { face: true, decorative: true, eager: true }) + "</span><span>" +
      TF.navArt("metan", { face: true, decorative: true, eager: true }) + "</span></span>ずんだもん × 四国めたん</span>" +
      '<h1 class="hero-title" id="heroTitle">あなたの<span class="z">県</span>には、<br>どの<span class="m">タイプ</span>が多い？</h1>' +
      '<p class="hero-lead">まだ誰も知らないのだ。あなたのタイプと住んでいる県を、僕に教えてほしいのだ。</p>' +
      startBtns +
      "</div>" +
      '<div class="stage" aria-hidden="true">' +
      TF.navArt("zunda", { cls: "chara z", eager: true, decorative: true }) +
      TF.navArt("metan", { cls: "chara m", eager: true, decorative: true }) +
      '<span class="say">みんなの1票で、県の順位が決まるのだ！</span></div>' +
      "</section>";

    var tally = '<section class="card home-tally" aria-labelledby="tallyTitle">' +
      '<h2 class="sec-title" id="tallyTitle">' + icon("map") + "いまの集計</h2>" +
      '<div id="homeTally"><p class="small muted">集計を読み込み中なのだ…</p></div></section>';

    main.classList.add("wide");
    setView(hero + tally);
    bindCommon();
    drawHomeTally();
    return "";
  }

  function restartQuiz() {
    store.progress = { answers: Q.map(function () { return null; }), idx: 0, done: false };
    save();
    go("#/quiz");
  }

  // ============================================================
  //  診断（質問画面）
  // ============================================================
  function renderQuiz() {
    var p = store.progress;
    if (!p || !Array.isArray(p.answers) || p.answers.length !== Q.length) {
      store.progress = p = { answers: Q.map(function () { return null; }), idx: 0, done: false };
      save();
    }
    p.idx = Math.max(0, Math.min(Q.length - 1, p.idx || 0));

    var ticks = Q.map(function () { return "<i></i>"; }).join("");
    setView(
      '<h1 class="sr-only">性格診断の質問</h1>' +
      '<div class="quiz-top">' +
      '<button class="quiz-back" type="button" data-action="prev" aria-label="前の質問にもどる">' + icon("arrowL") + "</button>" +
      '<div style="flex:1;min-width:0"><div class="ticks" role="progressbar" aria-valuemin="0" aria-valuemax="' + Q.length + '" aria-label="回答の進み具合">' + ticks + "</div>" +
      '<div class="quiz-meta"><span class="latin" id="qCount"></span><span id="qLeft"></span></div></div>' +
      "</div>" +
      '<div id="qCard"></div>' +
      '<div class="quiz-guide" id="qGuide" aria-live="polite"></div>' +
      '<p class="kbd-hint"><kbd>1</kbd>〜<kbd>5</kbd> で回答 ・ <kbd>Enter</kbd> で次へ ・ <kbd>←</kbd> で前の質問へ</p>'
    );

    var dir = 0;
    function drawProgress() {
      var answered = p.answers.filter(function (a) { return a !== null; }).length;
      var bar = main.querySelector(".ticks");
      bar.setAttribute("aria-valuenow", String(answered));
      bar.querySelectorAll("i").forEach(function (el, i) {
        el.className = i === p.idx ? "now" : p.answers[i] !== null ? "done" : "";
      });
      document.getElementById("qCount").textContent = "Q" + (p.idx + 1) + " / " + Q.length;
      var leftSec = (Q.length - answered) * 9;
      document.getElementById("qLeft").textContent = answered === Q.length ? "回答完了" : "のこり約" + Math.max(1, Math.ceil(leftSec / 60)) + "分";
    }
    function draw() {
      var q = Q[p.idx];
      drawProgress();
      var cur = p.answers[p.idx];
      var classes = ["l2", "l1", "l0", "lm1", "lm2"];
      var opts = TF.SCALE.map(function (s, i) {
        return '<label class="' + classes[i] + '" title="' + s.label + '">' +
          '<input type="radio" name="q' + p.idx + '" value="' + s.value + '"' + (cur === s.value ? " checked" : "") + ' aria-label="' + s.label + '">' +
          '<span class="dot" aria-hidden="true"></span></label>';
      }).join("");
      var card = document.getElementById("qCard");
      card.innerHTML = '<section class="card q-card ' + (dir < 0 ? "enter-back" : "enter") + '">' +
        '<div class="q-num">QUESTION ' + String(p.idx + 1).padStart(2, "0") + "</div>" +
        '<fieldset><legend class="q-text">' + esc(q.text) + "</legend>" +
        '<div class="likert">' + opts + "</div></fieldset>" +
        '<div class="likert-ends" aria-hidden="true"><span class="a">そう思う</span><span class="d">そう思わない</span></div>' +
        "</section>";
      var line = TF.QUIZ_LINES[p.idx] || TF.QUIZ_LINES[0];
      document.getElementById("qGuide").innerHTML = talk([line]);

      card.querySelectorAll('input[type="radio"]').forEach(function (inp) {
        var v = Number(inp.value);
        // タップ・クリックは回答して次へ。キーボード（矢印・スペース）は選ぶだけで、Enterで次へ。
        inp.addEventListener("click", function () { if (!kbMode) answer(v); });
        inp.addEventListener("change", function () {
          if (kbMode) { p.answers[p.idx] = v; save(); drawProgress(); }
        });
      });
    }

    var busy = false;
    function answer(v) {
      if (busy) return;
      busy = true;
      p.answers[p.idx] = v;
      save();
      var inp = main.querySelector('.likert input[value="' + v + '"]');
      if (inp) inp.checked = true;
      setTimeout(function () {
        busy = false;
        next();
      }, 260);
    }
    function next() {
      if (p.answers[p.idx] === null) { toast("どれかひとつ選んでほしいのだ！"); return; }
      if (p.idx < Q.length - 1) {
        p.idx++;
        dir = 1;
        save();
        draw();
        focusChoice();
      } else {
        finish();
      }
    }
    function prev() {
      if (p.idx === 0) { go("#/"); return; }
      p.idx--;
      dir = -1;
      save();
      draw();
      focusChoice();
    }
    function focusChoice() {
      // キーボード操作中だけ、新しい質問の選択肢へフォーカスを移す
      if (!kbMode) return;
      var sel = main.querySelector(".likert input:checked") || main.querySelector('.likert input[value="0"]');
      if (sel) sel.focus({ preventScroll: true });
    }
    function finish() {
      var miss = p.answers.indexOf(null);
      if (miss !== -1) {
        p.idx = miss;
        save();
        draw();
        toast("まだ答えていない質問があるのだ！");
        return;
      }
      var res = C.computeResult(p.answers);
      store.result = { type: res.type, axes: res.axes, at: Date.now() };
      p.done = true;
      save();
      go("#/result");
    }

    main.querySelector('[data-action="prev"]').addEventListener("click", prev);
    function onKey(e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var inRadio = e.target && e.target.matches && e.target.matches('input[type="radio"]');
      if (/^[1-5]$/.test(e.key)) { e.preventDefault(); answer(TF.SCALE[Number(e.key) - 1].value); }
      else if (e.key === "Enter" && (inRadio || e.target === document.body)) { e.preventDefault(); next(); }
      else if (inRadio && e.key.indexOf("Arrow") === 0) { return; } // 選択肢の移動はブラウザ標準に任せる
      else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
      else if (e.key === "ArrowRight" && p.answers[p.idx] !== null) { e.preventDefault(); next(); }
    }
    document.addEventListener("keydown", onKey);
    cleanup.push(function () { document.removeEventListener("keydown", onKey); });
    draw();
    return "診断";
  }

  // ============================================================
  //  結果 / タイプ解説
  // ============================================================
  function renderResultRoute() {
    var mine = myType();
    if (!mine) { go("#/", true); return null; }
    renderResult(mine);
    return "診断結果 " + mine + " " + TYPES[mine].nick;
  }

  function axisBars(axes) {
    return '<div class="axis-list">' + axes.map(function (a) {
      var ax = TF.AXES.filter(function (x) { return x.id === a.id; })[0];
      var leftOn = a.letter === a.left;
      var p = a.pct[a.letter];
      return '<div class="axis-row">' +
        '<div class="axis-title">' + esc(ax.title) + "</div>" +
        '<div class="axis-line">' +
        '<div class="axis-side' + (leftOn ? " on" : "") + '"><b>' + a.left + "</b>" + ax.names[a.left] + "</div>" +
        '<div><div class="axis-track" role="img" aria-label="' + ax.names[a.letter] + "（" + a.letter + "）寄り " + p + '%">' +
        '<span class="axis-fill ' + (leftOn ? "from-left" : "from-right") + '" style="width:' + p + '%"></span></div>' +
        '<div class="axis-pct">' + ax.names[a.letter] + " " + p + "%</div></div>" +
        '<div class="axis-side right' + (!leftOn ? " on" : "") + '"><b>' + a.right + "</b>" + ax.names[a.right] + "</div>" +
        "</div></div>";
    }).join("") + "</div>";
  }

  // 結果画面の「県の集計に参加」カード（診断 → 結果 → 県 → 投票）
  function resultVoteCard(code) {
    if (!TF.stats.isLive()) return "";
    var v = hasVote() ? store.vote : null;
    var prefQ = v ? "&pref=" + v.pref : "";
    var body;
    if (!v) {
      body = '<h2 class="sec-title" id="voteTitle">県ごとの集計に参加しよう</h2>' +
        '<p class="small join-lead">住んでいる県をえらぶだけ。あなたの ' + code + ' が、県ごとのタイプ集計に入るのだ。</p>' +
        '<a class="btn btn-zunda btn-lg btn-block" href="#/vote/pref?type=' + code + '&from=result">住んでいる県をえらぶ' + icon("arrowR") + "</a>";
    } else if (v.type === code) {
      body = '<h2 class="sec-title" id="voteTitle">県ごとの集計に参加中</h2>' + votedLine() +
        '<div class="btn-row" style="margin-top:var(--s3)"><a class="btn btn-zunda btn-sm" href="#/vote/done">投票した結果を見る</a>' +
        '<a class="btn btn-sm" href="#/vote/pref?type=' + code + prefQ + '&from=result">県を変える</a></div>';
    } else {
      body = '<h2 class="sec-title" id="voteTitle">県ごとの集計に参加中</h2>' + votedLine() +
        '<p class="small join-lead">今回の診断は ' + code + '。投票をこのタイプに変えても、票は増えずに入れ替わるだけなのだ。</p>' +
        '<div class="btn-row" style="margin-top:var(--s3)"><a class="btn btn-zunda btn-sm" href="#/vote/pref?type=' + code + prefQ + '&from=result">' + code + "に変更する</a>" +
        '<a class="btn btn-sm" href="#/vote/done">投票した結果を見る</a></div>';
    }
    return '<section class="card join-card" aria-labelledby="voteTitle">' + body + "</section>";
  }

  // 診断の結果：タイプ・呼び名・ひとこと → 住んでいる県をえらぶ → 4つの指標の傾き
  function renderResult(code) {
    var t = TYPES[code];
    var grp = TF.groupOf(code);
    var res = store.result;
    var letters = code.split("").map(function (c) { return "<span>" + c + "</span>"; }).join("");

    var html = '' +
      '<div class="' + g(code) + ' stack-lg">' +
      '<article class="dx-card" aria-labelledby="typeTitle">' +
      '<div class="dx-head"><span>あなたの診断結果</span><span class="latin">' + TF.GROUPS[grp].en.toUpperCase() + "</span></div>" +
      '<div class="dx-body">' +
      '<h1 id="typeTitle" class="sr-only">' + code + " " + esc(t.nick) + "</h1>" +
      '<div class="dx-code" aria-hidden="true">' + letters + "</div>" +
      '<div class="dx-nick" aria-hidden="true">' + esc(t.nick) + "</div>" +
      '<p class="dx-catch">' + esc(t.title) + "</p>" +
      '<div class="dx-tags"><span class="badge">' + TF.GROUPS[grp].name + "</span></div>" +
      "</div>" +
      "</article>" +
      resultVoteCard(code) +
      '<section class="card" aria-labelledby="axisTitle"><h2 class="sec-title" id="axisTitle">あなたの傾き</h2>' + axisBars(res.axes) +
      '<p class="small muted" style="margin-top:var(--s4)">50%に近い指標は、その日の気分で入れ替わることもあります。</p></section>' +
      '<div class="btn-row"><button class="btn" type="button" data-action="restart">' + icon("refresh") + "もう一度診断する</button></div>" +
      "</div>";
    setView(html);
    bindCommon();
  }

  // ============================================================
  //  県の集計に参加：タイプ → 住んでいる県 → 投票 → 投票後
  //  #/vote（タイプをえらぶ） #/vote/pref?type=INFP（県をえらぶ） #/vote/done（投票後）
  // ============================================================
  function voteSteps(now) {
    return '<ol class="steps" aria-label="参加の手順">' + ["タイプ", "住んでいる県", "投票"].map(function (s, i) {
      var n = i + 1;
      return '<li class="' + (n < now ? "done" : n === now ? "now" : "") + '"' + (n === now ? ' aria-current="step"' : "") + "><b>" + n + "</b>" + s + "</li>";
    }).join("") + "</ol>";
  }

  function renderVote(parts, query) {
    if (!TF.stats.isLive()) { go("#/ranking", true); return null; }
    if (parts[1] === "done") return renderVoteDone();
    var type = String(query.get("type") || "").toUpperCase();
    if (parts[1] === "pref" && TYPES[type]) return renderVotePref(type, query);
    if (parts[1]) { go("#/vote", true); return null; }
    return renderVoteType();
  }

  // 1. タイプを16個からえらぶ
  function renderVoteType() {
    var mine = myType();
    var v = hasVote() ? store.vote : null;
    var html = '<div class="page-head"><span class="eyebrow">JOIN</span><h1 class="page-title">あなたのタイプは？</h1>' +
      '<p class="page-lead">自分のタイプを知っている人は、えらぶだけでOK。次に住んでいる県をえらぶと、県ごとのタイプ集計に入ります。</p></div>' +
      '<div class="stack">' + voteSteps(1) +
      (v ? votedLine('<span class="small muted">変更しても票は増えません</span>') : "") +
      '<div class="vote-groups">' +
      TF.GROUP_ORDER.map(function (gk) {
        var codes = TF.TYPE_ORDER.filter(function (c) { return TF.groupOf(c) === gk; });
        return '<section class="vote-group g-' + gk + '" aria-labelledby="vg-' + gk + '"><h2 id="vg-' + gk + '">' + TF.GROUPS[gk].name + "</h2>" +
          '<div class="vote-types">' + codes.map(function (c) {
            var note = v && v.type === c ? "前回えらんだ" : mine === c ? "診断結果" : "";
            return '<a class="card vote-type ' + g(c) + (note ? " marked" : "") + '" href="#/vote/pref?type=' + c + (v ? "&pref=" + v.pref : "") + '">' +
              (note ? '<span class="badge mine">' + note + "</span>" : "") +
              typeMark(c, 60) + "<small>" + esc(TYPES[c].nick) + "</small></a>";
          }).join("") + "</div></section>";
      }).join("") + "</div>" +
      '<section class="card tint vote-unsure">' + avatar("zunda") +
      '<div><b>タイプがわからない人は、診断してほしいのだ！</b>' +
      '<div style="margin-top:var(--s2)"><button class="btn btn-sm btn-zunda" type="button" data-action="restart">診断する（20問・約3分）</button></div></div></section>' +
      "</div>";
    main.classList.add("wide");
    setView(html);
    bindCommon();
    return "タイプをえらぶ";
  }

  // 2. 住んでいる県をえらんで投票する
  function renderVotePref(type, query) {
    var t = TYPES[type];
    var v = hasVote() ? store.vote : null;
    var fromResult = query.get("from") === "result";
    var sel = TF.prefByCode(Number(query.get("pref"))) ? Number(query.get("pref")) : (v ? Number(v.pref) : 0);
    var canStore = TF.stats.canStoreId();

    var regions = [];
    TF.PREFECTURES.forEach(function (p) { if (regions.indexOf(p.region) === -1) regions.push(p.region); });
    var list = regions.map(function (rg) {
      return '<section class="pref-region"><h3>' + esc(rg) + '</h3><div class="pref-btns">' +
        TF.PREFECTURES.filter(function (p) { return p.region === rg; }).map(function (p) {
          return '<button type="button" class="pref-btn" data-pick="' + p.code + '" aria-pressed="' + (p.code === sel) + '">' + esc(p.name) + "</button>";
        }).join("") + "</div></section>";
    }).join("");

    var html = '<div class="page-head"><span class="eyebrow">JOIN</span><h1 class="page-title">住んでいる県は？</h1>' +
      '<p class="page-lead">県をタップして、下のボタンで投票してね。集めるのはタイプと県だけです。</p></div>' +
      '<div class="stack">' + voteSteps(2) +
      '<div class="card chosen-type ' + g(type) + '">' + typeMark(type, 60) +
      '<div><div class="small muted">あなたのタイプ</div><div class="code latin">' + type + '</div><div class="nick">' + esc(t.nick) + "</div></div>" +
      '<a class="btn btn-sm" href="' + (fromResult ? "#/result" : "#/vote") + '">' + (fromResult ? "結果にもどる" : "タイプを変える") + "</a></div>" +
      (v ? votedLine('<span class="small muted">変更しても票は増えません</span>') : "") +
      '<div class="card pref-list" role="group" aria-label="都道府県をえらぶ">' + list + "</div>" +
      '<div class="vote-bar" id="voteBar" aria-live="polite"></div>' +
      "</div>";
    setView(html);
    bindCommon();

    var bar = document.getElementById("voteBar");
    function drawBar() {
      if (!canStore) {
        bar.innerHTML = '<div class="notice">' + icon("warn") + "<span>このブラウザは、投票したことを覚えておけない設定になっているのだ。1人1票を守るため、ここからは投票できないのだ。ふだんのブラウザで開いてみてね。</span></div>";
        return;
      }
      var kind = sel ? C.voteChange(v, sel, type) : null;
      var text, btn;
      if (!sel) {
        text = "住んでいる県をタップしてね";
        btn = '<button class="btn btn-zunda btn-lg" type="button" disabled>投票する</button>';
      } else if (kind === "same") {
        text = "<b>" + esc(TF.prefByCode(sel).name) + "・" + type + "タイプ</b>で投票済みなのだ";
        btn = '<a class="btn btn-zunda btn-lg" href="#/vote/done">投票した結果を見る' + icon("arrowR") + "</a>";
      } else {
        text = "<b>" + esc(TF.prefByCode(sel).name) + "・" + type + "タイプ</b>" +
          (kind === "change" ? '<span class="small">前の投票（' + esc(voteText(v)) + "）と入れ替わります。票は1つのままです</span>" : "");
        btn = '<button class="btn btn-zunda btn-lg" type="button" data-action="send-vote">' + (kind === "change" ? "この内容に変更する" : "この内容で投票する") + icon("arrowR") + "</button>";
      }
      bar.innerHTML = '<p class="vote-bar-text">' + text + "</p>" + btn;
      var send = bar.querySelector('[data-action="send-vote"]');
      if (send) send.addEventListener("click", function () { sendVote(send); });
    }

    function sendVote(btn) {
      if (btn.disabled) return;
      var label = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = "送っています…";
      main.querySelectorAll("[data-pick]").forEach(function (b) { b.disabled = true; });
      var pref = sel;
      TF.stats.submitVote(pref, type).then(function (r) {
        if (!document.getElementById("voteBar")) return; // 画面が変わっていたら何もしない
        if (r.reason === "busy") return;
        if (!r.ok) {
          toast(r.reason === "no-storage" ? "このブラウザからは投票できないのだ…" : "送れなかったのだ…時間をおいてもう一度試してね");
          btn.disabled = false;
          btn.innerHTML = label;
          main.querySelectorAll("[data-pick]").forEach(function (b) { b.disabled = false; });
          return;
        }
        // 前回と同じ県・タイプなら「◯人目」はそのまま、変えたら取り直す
        var keepNth = v && C.voteChange(v, pref, type) === "same" ? v.nth : null;
        store.vote = { pref: pref, type: type, at: Date.now(), nth: keepNth || null };
        save();
        statsCache = null; // 次にランキングを開いたとき最新を読み込む
        go("#/vote/done");
      });
    }

    main.querySelectorAll("[data-pick]").forEach(function (b) {
      b.addEventListener("click", function () {
        sel = Number(b.getAttribute("data-pick"));
        main.querySelectorAll("[data-pick]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        drawBar();
      });
    });
    drawBar();
    return "住んでいる県をえらぶ";
  }

  // 県の集計（順位を出せる票数に届くまでは「集計中・あと◯票」）
  function tallyHtml(title, counts, highlight) {
    var st = C.tallyStatus(counts);
    if (st.ready) {
      return '<p class="small muted">回答 ' + fmt(st.total) + "人</p>" +
        '<div style="margin-top:var(--s3)">' + rankRows(C.rankCounts(counts).list, 5, highlight) + "</div>";
    }
    return '<div class="tally-pending">' +
      '<p class="tp-big">集計中・あと<b class="latin">' + st.remaining + "</b>票</p>" +
      '<div class="meter" role="img" aria-label="' + C.minVotes() + "票のうち" + st.total + '票"><span style="width:' + st.progress + '%"></span></div>' +
      '<p class="small muted">いま ' + st.total + "票。" + C.minVotes() + "票集まったら、" + esc(title) + "で多いタイプの順位を出すのだ。</p></div>";
  }

  // 3. 投票したあと
  function renderVoteDone() {
    if (!hasVote()) { go("#/vote", true); return null; }
    var v = store.vote;
    var pref = TF.prefByCode(Number(v.pref));
    var t = TYPES[v.type];
    var html = '<div class="page-head"><span class="eyebrow">THANK YOU</span><h1 class="page-title">投票ありがとうなのだ！</h1></div>' +
      '<div class="stack">' + voteSteps(4) +
      '<section class="card nth-card ' + g(v.type) + '" aria-live="polite"><div class="nth-art">' + typeMark(v.type, 132) + '</div><div id="nthBox" class="nth-text"><p class="muted">集計をたしかめているのだ…</p></div></section>' +
      '<section class="card" aria-labelledby="tallyTitle"><h2 class="sec-title" id="tallyTitle">' + esc(pref.name) + 'のいまの集計</h2><div id="prefTally"><p class="muted">読み込み中なのだ…</p></div>' +
      '<div class="btn-row" style="margin-top:var(--s4)"><a class="btn btn-sm" href="#/ranking?pref=' + pref.code + '">' + icon("map") + "県別ランキングを見る</a></div></section>" +
      '<section class="card tint">' + votedLine() +
      '<p class="small muted" style="margin-top:var(--s1)">1つの端末から1票です。県やタイプをまちがえたとき・引っ越したときは変更できます（票は増えません）。</p>' +
      '<div class="btn-row" style="margin-top:var(--s3)"><a class="btn btn-sm" href="#/vote/pref?type=' + v.type + "&pref=" + pref.code + '">投票した内容を変える</a>' +
      '<a class="btn btn-sm btn-ghost" href="#/">ホームへ</a></div></section>' +
      "</div>";
    setView(html);
    bindCommon();

    function drawNth(n, stats) {
      var box = document.getElementById("nthBox");
      if (!box) return;
      if (n) {
        box.innerHTML = '<p class="nth-lead">あなたは</p>' +
          '<p class="nth-main"><b>' + esc(pref.name) + '</b>で<span class="nth-num latin">' + fmt(n) + "</span>人目の</p>" +
          '<p class="nth-type"><b class="latin">' + v.type + '</b><span class="nw">（' + esc(t.nick) + '）</span><span class="nw">タイプなのだ！</span></p>';
        return;
      }
      box.innerHTML = '<p class="nth-main"><b>' + esc(pref.name) + "・" + v.type + "タイプ</b>で投票したのだ。</p>" +
        '<p class="small muted">' + (stats.error ? "いま集計を読み込めなかったので、何人目かは少しあとで出すのだ。" : "集計に入るまで、少し時間がかかっているみたいなのだ。") + "</p>" +
        '<button class="btn btn-sm" type="button" data-action="recheck" style="margin-top:var(--s2)">' + icon("refresh") + "もう一度たしかめる</button>";
      box.querySelector('[data-action="recheck"]').addEventListener("click", function () { load(0); });
    }
    function drawTally(stats) {
      var el = document.getElementById("prefTally");
      if (!el) return;
      el.innerHTML = stats.error
        ? '<div class="notice">' + icon("warn") + "<span>集計を読み込めなかったのだ…。時間をおいて、もう一度開いてみてね。</span></div>"
        : tallyHtml(pref.name, stats.prefs[pref.code] || {}, v.type);
    }

    var timer = null;
    cleanup.push(function () { clearTimeout(timer); });
    function load(tries) {
      TF.stats.getStats({ fresh: !store.vote.nth }).then(function (stats) {
        if (!document.getElementById("nthBox") || !hasVote()) return; // 画面が変わっていたら何もしない
        if (!stats.error) statsCache = stats;
        var n = store.vote.nth || (stats.error ? null : C.nthVoter(stats, v.pref, v.type));
        // 自分の票がまだ集計に入っていなければ、少し待ってから取り直す
        if (!n && !stats.error && tries < 3) {
          timer = setTimeout(function () { load(tries + 1); }, 1500);
          return;
        }
        if (n && !store.vote.nth) { store.vote.nth = n; save(); } // 最初に出した数字を覚えておく
        drawNth(n, stats);
        drawTally(stats);
      });
    }
    load(0);
    return "投票ありがとう";
  }

  // ============================================================
  //  都道府県ランキング
  // ============================================================
  var statsCache = null;
  function withStats(cb) {
    if (statsCache) { cb(statsCache); return; }
    TF.stats.getStats().then(function (s) { statsCache = s; cb(s); });
  }

  function renderRanking(query) {
    var tab = query.get("tab") === "type" ? "type" : "pref";
    var mine = myType();
    var votedPref = store.vote && store.vote.pref;
    var selPref = query.get("pref") === "all" ? "all" : Number(query.get("pref")) || votedPref || 13;
    var selType = TYPES[String(query.get("type") || "").toUpperCase()] ? String(query.get("type")).toUpperCase() : mine || "INFP";

    var head = '<div class="page-head"><span class="eyebrow">PREFECTURE RANKING</span><h1 class="page-title">都道府県タイプランキング</h1>' +
      '<p class="page-lead">あなたの県で多いのは、どのタイプ？ 地図のマスをタップしてね。1つの県に' + C.minVotes() + "票集まるまでは、順位を出さずに「集計中」と表示します。</p></div>";
    var seg = '<div class="seg" role="group" aria-label="表示の切り替え">' +
      '<button type="button" data-tab="pref" aria-pressed="' + (tab === "pref") + '">県から見る</button>' +
      '<button type="button" data-tab="type" aria-pressed="' + (tab === "type") + '">タイプから見る</button></div>';

    main.classList.add("wide");
    if (!TF.stats.isLive()) {
      // 集計サーバーの準備ができるまでは、ランキングを出さない
      setView(head + '<div class="stack">' +
        '<section class="card tint" style="display:grid;gap:var(--s3)">' + talk([
          { who: "zunda", face: "normal", text: "都道府県ランキングは、ただいま準備中なのだ。" },
          { who: "metan", face: "smile", text: "スタートしたら、あなたの1票で県の順位が変わるわよ。もう少し待っていてね。" }
        ]) + "</section>" +
        '<div class="btn-row"><a class="btn" href="#/">ホームへ</a></div></div>');
      bindCommon();
      return "都道府県ランキング";
    }
    setView(head + '<div class="stack">' + '<div id="rankNotice"></div>' + seg + '<div id="rankBody"><div class="card center muted">集計データを読み込み中なのだ…</div></div></div>');

    main.querySelectorAll("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-tab");
        go("#/ranking?tab=" + t + (t === "type" ? "&type=" + selType : "&pref=" + selPref), true);
      });
    });

    withStats(function (stats) {
      if (!document.getElementById("rankBody")) return; // 画面が変わっていたら何もしない
      var notice = document.getElementById("rankNotice");
      var total = C.rankCounts(C.nationalCounts(stats)).total;
      if (stats.error) {
        statsCache = null; // 次回また読み込みを試す
        notice.innerHTML = '<div class="notice">' + icon("warn") + "<span>ランキングを読み込めなかったのだ…。時間をおいて、もう一度開いてみてね。</span></div>";
      } else if (!total) {
        notice.innerHTML = '<div class="notice">' + icon("vote") + "<span>まだ投票が集まっていないのだ。診断して、あなたの県の最初の1人になってほしいのだ！</span></div>";
      } else {
        notice.innerHTML = '<p class="small muted">全国の回答 ' + fmt(total) + "人" + (stats.updatedAt ? " ・ " + updatedLabel(stats.updatedAt) + "更新" : "") + "</p>";
      }
      var body = document.getElementById("rankBody");
      body.innerHTML = tab === "pref" ? prefView(stats, selPref) : typeView(stats, selType);
      bindRanking(stats, tab, selPref, selType);
    });
    return "都道府県ランキング";
  }

  function tileMap(stats, opts) {
    // opts.color(pref) -> { cls, style, code, label, tip }
    var tiles = TF.PREFECTURES.map(function (p) {
      var c = opts.color(p);
      var span = p.w ? "grid-column:" + (p.x + 1) + " / span " + p.w + ";grid-row:" + (p.y + 1) + " / span " + p.h + ";" : "grid-column:" + (p.x + 1) + ";grid-row:" + (p.y + 1) + ";";
      var cls = "jtile " + (c.cls || "") + (p.w ? " big" : "") + (p.short.length > 2 && !p.w ? " long" : "") + (store.vote && store.vote.pref === p.code ? " mine" : "");
      return '<button type="button" class="' + cls + '" style="' + span + (c.style || "") + '" data-pref="' + p.code + '"' +
        ' data-tip-name="' + esc(p.name) + '" data-tip="' + esc(c.tip || c.label || "") + '"' + (c.code ? ' data-tip-type="' + c.code + '"' : "") +
        ' aria-pressed="' + (opts.selected === p.code) + '" aria-label="' + p.name + (c.label ? "：" + c.label : "") + '">' +
        "<span>" + p.short + "</span></button>";
    }).join("");
    return '<div class="map-legend">' + opts.legend + "</div>" +
      '<div class="map-wrap"><div class="jmap">' + tiles + '</div><div class="map-tip" aria-hidden="true" hidden></div></div>' +
      '<p class="map-hint small muted">マスにカーソルを合わせると、くわしく表示されるのだ。</p>';
  }

  // 地図のマスにカーソル（またはフォーカス）を当てたとき、大きな吹き出しで中身を見せる
  function bindMapTips() {
    main.querySelectorAll(".map-wrap").forEach(function (wrap) {
      var tip = wrap.querySelector(".map-tip");
      function show(tile) {
        var type = tile.getAttribute("data-tip-type");
        tip.innerHTML = (type ? typeMark(type, 42) : "") +
          '<span class="tip-text"><b>' + esc(tile.getAttribute("data-tip-name")) + "</b>" +
          "<span>" + esc(tile.getAttribute("data-tip") || "データなし") + "</span></span>";
        tip.hidden = false;
        var x = tile.offsetLeft + tile.offsetWidth / 2;
        var half = tip.offsetWidth / 2;
        x = Math.max(half, Math.min(wrap.clientWidth - half, x));
        var above = tile.offsetTop - tip.offsetHeight - 8;
        tip.style.left = x + "px";
        tip.style.top = (above < 0 ? tile.offsetTop + tile.offsetHeight + 8 : above) + "px";
      }
      function hide() { tip.hidden = true; }
      wrap.querySelectorAll(".jtile").forEach(function (tile) {
        tile.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") show(tile); });
        tile.addEventListener("pointerleave", hide);
        tile.addEventListener("focus", function () { if (kbMode) show(tile); });
        tile.addEventListener("blur", hide);
      });
    });
  }

  function rankRows(list, limit, mine) {
    return '<ol class="rank-rows">' + list.slice(0, limit).map(function (x) {
      var max = list[0].pct || 1;
      return '<li class="rank-row ' + g(x.type) + (x.rank <= 3 ? " top" : "") + (x.type === mine ? " mine" : "") + '">' +
        '<span class="rn">' + x.rank + "</span>" +
        typeMark(x.type, 44) +
        '<div><div class="r-label"><span>' + x.type + " " + esc(TYPES[x.type].nick) + (x.type === mine ? "（あなた）" : "") + "</span><small>" + pct1(x.pct) + "%</small></div>" +
        '<div class="r-bar"><span style="width:' + (x.pct / max) * 100 + '%"></span></div></div></li>';
    }).join("") + "</ol>";
  }

  function prefView(stats, selPref) {
    var mine = myType();
    var legend = '<h3>色は、その県でいちばん多いタイプのグループ</h3><div class="legend-items">' +
      TF.GROUP_ORDER.map(function (gk) { return '<span class="g-' + gk + '"><i></i>' + TF.GROUPS[gk].name + "</span>"; }).join("") +
      '<span class="pending"><i></i>集計中（' + C.minVotes() + "票まで）</span></div>";
    var map = tileMap(stats, {
      selected: selPref,
      legend: legend,
      color: function (p) {
        var r = C.rankCounts(stats.prefs[p.code]);
        if (!r.total) return { cls: "", label: "データなし" };
        var st = C.tallyStatus(stats.prefs[p.code]);
        if (!st.ready) return { cls: "pending", label: "集計中（あと" + st.remaining + "票）" };
        var top = r.list[0];
        return { cls: g(top.type), code: top.type, label: "1位 " + top.type, tip: "1位 " + top.type + "（" + TYPES[top.type].nick + "）" + pct1(top.pct) + "%" };
      }
    });

    var title, counts;
    if (selPref === "all") { title = "全国"; counts = C.nationalCounts(stats); }
    else { var pref = TF.prefByCode(selPref) || TF.prefByCode(13); title = pref.name; counts = stats.prefs[pref.code] || {}; }
    var r = C.rankCounts(counts);
    var st = C.tallyStatus(counts);
    var myRow = mine ? r.list.filter(function (x) { return x.type === mine; })[0] : null;
    var shareText = st.ready
      ? title + "でいちばん多い性格タイプは " + r.list[0].type + " ！ " + hashtags()
      : title + "の性格タイプを集計中！ あなたも参加してね " + hashtags();

    var detail = '<section class="card" aria-labelledby="prefTitle" id="prefDetail">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap">' +
      '<h2 class="sec-title" id="prefTitle">' + esc(title) + "で多いタイプ</h2>" +
      '<span class="small muted">回答 ' + fmt(r.total) + "人</span></div>" +
      (r.total === 0
        ? '<p class="muted" style="margin-top:12px">まだデータがないのだ。最初の1人になってほしいのだ！</p>'
        : !st.ready
        ? tallyHtml(title, counts, mine)
        : (r.total < 30 ? '<p class="small muted" style="margin-top:6px">※回答数が少ないため参考値です</p>' : "") +
          (myRow ? '<p style="margin:10px 0 4px;font-weight:700">あなたの <b>' + mine + "</b> は " + esc(title) + " で <b>" + myRow.rank + "位</b>（" + pct1(myRow.pct) + "%）</p>" : "") +
          '<div style="margin-top:12px" id="rankList">' + rankRows(r.list, 5, mine) + "</div>" +
          '<div class="btn-row" style="margin-top:14px"><button class="btn btn-sm" type="button" data-action="rank-all">16タイプすべて見る</button></div>') +
      '<div class="btn-row" style="margin-top:10px">' +
      (selPref !== "all" ? '<button class="btn btn-sm btn-ghost" type="button" data-pref-go="all">全国のランキング</button>' : "") +
      '<button class="btn btn-sm btn-ghost" type="button" data-share="pref" data-share-text="' + esc(shareText) + '" data-share-url="' + esc(appUrl("#/ranking?pref=" + selPref)) + '">' + icon("share") + "シェア</button></div>" +
      "</section>";

    return '<div class="info-grid two">' +
      '<section class="card" aria-label="都道府県タイル地図">' + map + "</section>" +
      detail + "</div>" + voteCta();
  }

  function typeView(stats, selType) {
    var t = TYPES[selType];
    var nat = C.rankCounts(C.nationalCounts(stats));
    var natReady = C.tallyStatus(C.nationalCounts(stats)).ready;
    var natRow = nat.list.filter(function (x) { return x.type === selType; })[0];
    var list = C.prefRankingForType(stats, selType, null, C.minVotes()); // 票が足りない県は並べない
    var maxPct = list.length ? list[0].pct : 1;
    var minPct = list.length ? list[list.length - 1].pct : 0;

    var picker = '<div class="type-picker" role="group" aria-label="タイプをえらぶ">' + TF.TYPE_ORDER.map(function (c) {
      return '<button type="button" class="' + g(c) + '" data-type-go="' + c + '" aria-pressed="' + (c === selType) + '">' + c + "</button>";
    }).join("") + "</div>";

    var legend = '<h3>' + selType + '（' + esc(t.nick) + '）が多い県ほど色が濃い</h3><div class="legend-items"><span>少 <i style="background:color-mix(in srgb, var(--g) 10%, var(--paper))"></i><i style="background:color-mix(in srgb, var(--g) 50%, var(--paper))"></i><i style="background:var(--g)"></i> 多</span><span class="pending"><i></i>集計中（' + C.minVotes() + '票まで）</span></div>';
    var map = '<div class="' + g(selType) + '">' + tileMap(stats, {
      selected: null,
      legend: legend,
      color: function (p) {
        var item = list.filter(function (x) { return x.pref.code === p.code; })[0];
        if (!item) {
          var st = C.tallyStatus(stats.prefs[p.code]);
          return st.total ? { cls: "pending", label: "集計中（あと" + st.remaining + "票）" } : { label: "データなし" };
        }
        var k = maxPct === minPct ? 0.5 : (item.pct - minPct) / (maxPct - minPct);
        var mix = Math.round(10 + k * 85);
        return { style: "background:color-mix(in srgb, var(--g) " + mix + "%, var(--paper));" + (k > 0.6 ? "color:var(--g-on);" : ""), label: pct1(item.pct) + "%", tip: selType + " " + pct1(item.pct) + "%（" + item.rank + "位 / 47）", code: selType };
      }
    }) + "</div>";

    var rows = '<ol class="rank-rows">' + list.slice(0, 10).map(function (x) {
      return '<li class="rank-row ' + g(selType) + (x.rank <= 3 ? " top" : "") + '">' +
        '<span class="rn">' + x.rank + "</span>" +
        '<span class="disc-sm" style="font-weight:900;font-size:12px">' + esc(x.pref.short) + "</span>" +
        '<div><div class="r-label"><span>' + esc(x.pref.name) + "</span><small>" + pct1(x.pct) + "%</small></div>" +
        '<div class="r-bar"><span style="width:' + (x.pct / (maxPct || 1)) * 100 + '%"></span></div></div></li>';
    }).join("") + "</ol>";

    return '<section class="card">' + picker + "</section>" +
      '<div class="info-grid two" style="margin-top:14px">' +
      '<section class="card" aria-label="' + selType + 'の割合の地図">' + map + "</section>" +
      '<section class="card ' + g(selType) + '" aria-labelledby="typeRankTitle">' +
      '<div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">' + typeMark(selType, 64) +
      '<div><h2 id="typeRankTitle" style="font-size:18px">' + selType + "（" + esc(t.nick) + "）が多い県</h2>" +
      (natReady ? '<p class="small muted">全国平均 ' + (natRow ? pct1(natRow.pct) : "0.0") + "%</p>" : "") + "</div></div>" +
      (list.length ? rows : '<p class="muted">まだ集計中なのだ。1つの県に' + C.minVotes() + "票集まると、ここに並ぶのだ。</p>") +
      "</section></div>" + voteCta();
  }

  function voteCta() {
    var mine = myType();
    if (!TF.stats.isLive()) return "";
    if (hasVote()) {
      return '<section class="card tint" style="margin-top:14px">' + votedLine() +
        '<div class="btn-row" style="margin-top:8px"><a class="btn btn-sm" href="#/vote/done">投票した結果を見る</a>' +
        '<a class="btn btn-sm btn-ghost" href="#/vote/pref?type=' + store.vote.type + "&pref=" + store.vote.pref + '">変更する（票は増えません）</a></div></section>';
    }
    return '<section class="card" style="background:var(--zunda-tint);margin-top:14px;display:flex;gap:12px;align-items:center">' + avatar("zunda", "happy") +
      '<div style="flex:1"><b>あなたの1票で、県の集計が進むのだ！</b><div class="btn-row" style="margin-top:8px">' +
      (mine
        ? '<a class="btn btn-sm btn-zunda" href="#/vote/pref?type=' + mine + '">' + mine + "で参加する</a>"
        : '<button class="btn btn-sm btn-zunda" type="button" data-action="restart">診断する（約3分）</button>') +
      '<a class="btn btn-sm btn-metan" href="#/vote">自分のタイプを知っている</a></div></div></section>';
  }

  function bindRanking(stats, tab, selPref, selType) {
    bindCommon();
    bindMapTips();
    main.querySelectorAll("[data-pref]").forEach(function (b) {
      b.addEventListener("click", function () {
        var code = Number(b.getAttribute("data-pref"));
        if (tab === "type") { go("#/ranking?pref=" + code, false); return; }
        go("#/ranking?pref=" + code, true);
        var d = document.getElementById("prefDetail");
        if (d && window.matchMedia("(max-width: 639px)").matches) d.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    main.querySelectorAll("[data-pref-go]").forEach(function (b) {
      b.addEventListener("click", function () { go("#/ranking?pref=" + b.getAttribute("data-pref-go"), true); });
    });
    main.querySelectorAll("[data-type-go]").forEach(function (b) {
      b.addEventListener("click", function () { go("#/ranking?tab=type&type=" + b.getAttribute("data-type-go"), true); });
    });
    var all = main.querySelector('[data-action="rank-all"]');
    if (all) all.addEventListener("click", function () {
      var counts = selPref === "all" ? C.nationalCounts(stats) : stats.prefs[selPref] || {};
      document.getElementById("rankList").innerHTML = rankRows(C.rankCounts(counts).list, 16, myType());
      all.remove();
    });
  }

  // ============================================================
  //  このサイトについて
  // ============================================================
  function renderAbout() {
    var html = '<div class="page-head"><span class="eyebrow">ABOUT</span><h1 class="page-title">このサイトについて</h1>' +
      '<p class="page-lead">住んでいる県ごとに、どのタイプの人が多いかを集めて見せるサイトです。</p></div>' +
      '<div class="stack-lg">' +
      '<div class="nav-duo">' +
      '<figure>' + TF.navArt("zunda", {}) + '<figcaption>ずんだもん</figcaption></figure>' +
      '<figure class="metan">' + TF.navArt("metan", {}) + '<figcaption>四国めたん</figcaption></figure></div>' +
      '<section class="card prose"><h2 class="sec-title">県ごとの集計について</h2>' +
      "<p>参加した人（診断した人・自分のタイプをえらんだ人）が、住んでいる県をえらんで投票した数を、県ごとに集計しています。</p>" +
      "<p>集めるのはタイプと住んでいる県だけです。名前や連絡先は集めません（1人1票にするため、端末ごとに作ったランダムな番号をいっしょに送ります）。</p>" +
      "<p>投票は1つの端末から1票です。県やタイプを変えると、前の投票と入れ替わります（票は増えません）。</p>" +
      "<p>1つの県に" + C.minVotes() + "票集まるまでは、その県の順位は出さずに「集計中」と表示します。</p>" +
      "<p>参加は任意なので、参加した人にかたよりがあります。実際の人口の分布を正確に表すものではありません。</p></section>" +
      '<section class="card prose"><h2 class="sec-title">どんな診断？</h2>' +
      "<p>「外向／内向」など4つの指標それぞれについて、あなたがどちら寄りかを20問の回答から計算し、16タイプのどれに近いかを判定します。</p>" +
      "<p>各指標は5問ずつ。「とてもそう思う」〜「まったくそう思わない」の5段階の回答を点数にして、どちらにどれくらい傾いているかを％で表示しています。</p></section>" +
      '<section><h2 class="sec-title">4つの指標</h2><div class="axis-explain">' +
      TF.AXES.map(function (ax) {
        return '<div class="card"><b>' + esc(ax.title) + '</b><div class="pair">' +
          [ax.left, ax.right].map(function (l) {
            return '<div class="pole"><b><span>' + l + "</span>" + ax.names[l] + "</b>" + esc(ax.desc[l]) + "</div>";
          }).join("") + "</div></div>";
      }).join("") + "</div></section>" +
      '<section class="card prose"><h2 class="sec-title">4つのグループ（地図の色）</h2>' +
      TF.GROUP_ORDER.map(function (gk) { return '<p class="g-' + gk + '"><b style="color:var(--g-ink)">' + TF.GROUPS[gk].name + "</b>：" + esc(TF.GROUPS[gk].desc) + "</p>"; }).join("") + "</section>" +
      '<section class="card prose"><h2 class="sec-title">ご注意</h2>' +
      "<p>この診断はエンターテインメントを目的とした非公式のものです。結果はあなたの性格の一面を切り取ったもので、能力や適性を決めつけるものではありません。</p>" +
      "<p>MBTI<sup>®</sup>は The Myers-Briggs Company の登録商標です。本サイトは同社および公式のMBTI検査とは関係ありません。</p></section>" +
      '<section class="card"><h2 class="sec-title">ナビゲーター</h2>' +
      talk([
        { who: "zunda", face: "happy", text: "ずんだもんなのだ！ ずんだ餅の妖精なのだ。" },
        { who: "metan", face: "smile", text: "四国めたんよ。この子のお目付け役ってところね。" }
      ]) +
      '<p class="small muted" style="margin-top:var(--s4)">ずんだもん・四国めたん © <a class="text-link" href="https://zunko.jp/guideline.html" target="_blank" rel="noopener">東北ずん子・ずんだもんプロジェクト</a>（SSS合同会社）。キャラクター利用ガイドラインに基づいて使用しており、公式のサービスではありません。</p></section>' +
      '<div class="btn-row"><button class="btn btn-zunda btn-lg" type="button" data-action="restart">診断する（20問・約3分）' + icon("arrowR") + "</button>" +
      '<a class="btn btn-metan btn-lg" href="#/vote">自分のタイプを知っている' + icon("arrowR") + "</a></div>" +
      "</div>";
    setView(html);
    bindCommon();
    return "このサイトについて";
  }

  // ============================================================
  //  共通のボタン動作
  // ============================================================
  function bindCommon() {
    main.querySelectorAll('[data-action="restart"]').forEach(function (b) {
      b.addEventListener("click", restartQuiz);
    });
    main.querySelectorAll("[data-share]").forEach(function (b) {
      b.addEventListener("click", function () {
        var text = b.getAttribute("data-share-text");
        var url = b.getAttribute("data-share-url");
        if (navigator.share) {
          navigator.share({ title: TF.CONFIG.SITE_NAME, text: text, url: url }).catch(function () {});
        } else {
          copyText(text + "\n" + url).then(function (ok) {
            toast(ok ? "シェア用の文章をコピーしたのだ！" : "コピーできなかったのだ…");
          });
        }
      });
    });
  }

  // ============================================================
  //  テーマ切り替え
  // ============================================================
  function currentTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t) return t;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function syncThemeBtn() {
    var btn = document.getElementById("themeBtn");
    btn.setAttribute("aria-label", currentTheme() === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え");
  }
  document.getElementById("themeBtn").addEventListener("click", function () {
    var next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    syncThemeBtn();
  });
  syncThemeBtn();

  // ============================================================
  //  起動
  // ============================================================
  try { localStorage.removeItem("mbti_state"); } catch (e) {} // 旧バージョンの保存データを掃除

  window.addEventListener("hashchange", route);
  route();
})();
