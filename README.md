# 16タイプ せいかくラボ

「あなたの県には、どのタイプが多い？」——住んでいる県ごとに、どの16タイプの人が多いかを集めて見せるサイトです。
ずんだもん＆四国めたんが案内します。ビルド不要の静的サイト（HTML / CSS / JavaScript）なので、Cloudflare Pages などにそのまま置けば動きます。

## できること

| 画面 | 内容 |
| --- | --- |
| ホーム | 入口は2つ：「診断する（20問・約3分）」／「自分のタイプを知っている」。下にいまの集計（全国の回答数・小さい地図） |
| 診断 → 結果 | 4指標×5問＝20問。結果はタイプ・呼び名・ひとこと・4つの指標の傾き。すぐ下で住んでいる県をえらんで投票 |
| タイプをえらぶ → 県 → 投票 | 自分のタイプを知っている人用。16タイプからえらび、住んでいる県をえらんで投票 |
| 投票後 | 「あなたは ◯◯県で ◯人目の ◯◯タイプ」と、その県のいまの集計 |
| 県別ランキング | 47都道府県のマス目の地図。県から見る（多いタイプ）／タイプから見る（多い県） |
| このサイトについて | 集計のしかた・診断のしくみ・注意書き・クレジット |

- 1つの県に `MIN_VOTES_TO_SHOW`（20）票集まるまでは、その県の順位は出さずに「集計中・あと◯票」と表示します。
- 投票は1つの端末から1票。県やタイプを変えると前の投票と入れ替わります（票は増えません）。端末に番号を保存できないブラウザからは送りません。
- そのほか、ダークモード、キーボード操作（1〜5キーで回答）、「動きを減らす」設定への対応、途中保存（続きから再開）があります。

## タイプの印

タイプは `js/app.js` の `typeMark(code, size)` で表示しています（グループの色の丸にタイプの4文字）。
`js/config.js` の `TYPE_ART` を `"image"` にすると、`img/types/<小文字のタイプ>.webp`（例：`img/types/intp.webp`）を丸の中に出します。画像が読めないタイプは4文字の丸のままです。

## 公開する（Cloudflare Pages）

公開先は `https://seikaku-lab.pages.dev/`（Cloudflare Pages のプロジェクト名 `seikaku-lab`）です。

```bash
bash tools/deploy.sh
```

サイトに必要なファイル（`index.html`・`favicon.svg`・`css/`・`js/`・`img/`・`og/`）だけを `.deploy/` に集めて、`wrangler pages deploy` で送ります。テストに通らないと送りません。

公開URLを変える場合は、次の3か所を書き換えてください。

- `index.html` の `canonical`・`og:url`・`og:image`
- `js/config.js` の `SITE_URL`
- `tools/deploy.sh` の `PROJECT`

## 都道府県ランキングを本物のデータにする（任意）

設定しないあいだは、ランキングのページは「準備中」と表示され、投票もできません。
Google スプレッドシートと Apps Script を使うと、無料で本物の集計に切り替えられます。

1. Google スプレッドシートを新規作成します（名前は自由）。
2. メニューの **拡張機能 → Apps Script** を開き、`gas/Code.gs` の中身を全部貼り付けて保存します。
3. 右上の **デプロイ → 新しいデプロイ** を選び、種類を「ウェブアプリ」にします。
   - 次のユーザーとして実行：**自分**
   - アクセスできるユーザー：**全員**
4. 「デプロイ」を押し、表示された **ウェブアプリのURL** をコピーします（Google のアクセス許可を求められたら許可してください）。
5. `js/config.js` の `STATS_ENDPOINT: ""` の `""` の中に、そのURLを貼り付けて公開します。

集計されるのは「端末ごとのランダムID・都道府県・タイプ・日時」だけです。同じ端末から何度投票しても1票として上書きされます。
なお、このサイトで診断した人の投票なので、実際の人口分布とは異なります（サイト上でもそう説明しています）。

## 開発

```
index.html            画面の骨組み
css/style.css         デザイン（ライト／ダーク）
js/config.js          公開URL・集計サーバーURLなどの設定
js/data/*.js          質問・16タイプ（呼び名・ひとこと）・都道府県のデータ
js/art/navigators.js  ナビゲーター画像の表示
img/                  ずんだもん・四国めたんの画像
js/lib/core.js        スコア計算・集計・1端末1票などのロジック（画面に依存しない）
js/lib/stats.js       集計サーバーとの通信
js/app.js             画面の切り替えと描画
gas/Code.gs           集計サーバー（Google Apps Script）
og/default.png        SNSシェア用画像
tools/                OGP画像の生成スクリプト
tests/                ロジックのテスト
```

ローカルで見るときは `index.html` をブラウザで開くだけでOKです。

```sh
npm test               # ロジックのテスト（Node.js 18 以上）
npm install            # OGP画像の生成に使う playwright-core を入れる
npm run build:og       # og/default.png を作り直す（CHROMIUM_PATH で Chromium の場所を指定可）
```

## クレジット・注意

- 本サイトはエンターテインメントを目的とした非公式の性格診断です。
- MBTI® は The Myers-Briggs Company の登録商標です。本サイトは同社および公式のMBTI検査とは関係ありません。
- ずんだもん・四国めたん © 東北ずん子・ずんだもんプロジェクト（SSS合同会社）。[キャラクター利用ガイドライン](https://zunko.jp/guideline.html)に基づいて使用しています。ナビゲーターのイラストは `img/` の画像です。画像の入手元に別の規約やクレジット表記の指定がある場合は、それに従ってフッターにも追記してください。商用利用する場合などは、必ず最新のガイドラインを確認してください。
- フォント：[Mochiy Pop One](https://fonts.google.com/specimen/Mochiy+Pop+One)、[M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c)、[Fredoka](https://fonts.google.com/specimen/Fredoka)（SIL Open Font License）
