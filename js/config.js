// ============================================================
//  サイト設定
//  公開URLや集計サーバーを変えたいときは、ここだけ書き換えればOK。
// ============================================================
var TF = (globalThis.TF = globalThis.TF || {});

TF.CONFIG = {
  // サイト名
  SITE_NAME: "16タイプ せいかくラボ",

  // 公開URL（末尾スラッシュあり）。シェア用のURLやOGP画像の絶対URLに使います。
  // Cloudflare Pages で公開しています（プロジェクト名 seikaku-lab）。
  SITE_URL: "https://seikaku-lab.pages.dev/",

  // 都道府県ランキングの集計サーバー（Google Apps Script のウェブアプリURL）。
  // 空文字のあいだは、ランキングを「準備中」と表示し、投票フォームも出しません。設定方法は README を参照。
  STATS_ENDPOINT: "https://script.google.com/macros/s/AKfycbwQHKJi2b7081fMEu8tXNj2fJqidP4aG3FdPyq18P7ELc4PhF414rLstq40OtodtqZ9_w/exec",

  // 県ごとの順位・割合を出しはじめる票数。
  // この数に届くまでは「集計中・あと◯票」とだけ表示します（少ない票で「◯◯県の1位は…」と出さないため）。
  MIN_VOTES_TO_SHOW: 20,

  // タイプの印の見せ方。
  //   "none"  … グループの色の丸に、タイプの4文字を入れる（いまはこちら）
  //   "image" … img/types/<小文字のタイプ>.webp（例：img/types/intp.webp）を丸の中に出す
  //             画像が読めないタイプは、4文字の丸のまま表示します。
  TYPE_ART: "none",

  // シェア時のハッシュタグ
  HASHTAGS: ["せいかくラボ", "16タイプ診断"]
};
