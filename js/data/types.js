// ============================================================
//  16タイプのデータ（グループ・呼び名・ひとこと）
//  呼び名は一般的に使われているものを使用。
// ============================================================
var TF = (globalThis.TF = globalThis.TF || {});

TF.GROUPS = {
  NT: { name: "知性派", en: "Thinkers", desc: "論理とアイデアで、世界の仕組みを解き明かす好奇心のかたまり。" },
  NF: { name: "理想派", en: "Idealists", desc: "人の心と“意味”を大切にし、理想に向かって歩くロマンチスト。" },
  SJ: { name: "堅実派", en: "Guardians", desc: "ルールと信頼を重んじ、毎日をしっかり支える縁の下の力持ち。" },
  SP: { name: "冒険派", en: "Adventurers", desc: "“いま・ここ”を全力で楽しむ、行動力と柔軟さの持ち主。" }
};

TF.GROUP_ORDER = ["NT", "NF", "SJ", "SP"];

TF.TYPE_ORDER = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP"
];

TF.groupOf = function (code) {
  if (code[1] === "N") return code[2] === "T" ? "NT" : "NF";
  return code[3] === "J" ? "SJ" : "SP";
};

// nick：呼び名 / title：診断結果に出すひとこと
TF.TYPES = {
  INTJ: { nick: "建築家", title: "静かな確信で未来を組み立てる戦略家" },
  INTP: { nick: "論理学者", title: "頭の中で世界を分解して組み立てる探究者" },
  ENTJ: { nick: "指揮官", title: "大きな目標へ仲間を導く、生まれながらのリーダー" },
  ENTP: { nick: "討論者", title: "議論とアイデアで常識をアップデートする挑戦者" },
  INFJ: { nick: "提唱者", title: "静かな情熱で、人と世界をより良くする理想家" },
  INFP: { nick: "仲介者", title: "やさしさと想像力で、心の世界を育てる人" },
  ENFJ: { nick: "主人公", title: "人の可能性を信じて、みんなを照らすリーダー" },
  ENFP: { nick: "運動家", title: "好奇心と情熱で、人生を冒険する自由人" },
  ISTJ: { nick: "管理者", title: "誠実さと責任感で、日常を支えるしっかり者" },
  ISFJ: { nick: "擁護者", title: "やさしさと気配りで、大切な人を守る人" },
  ESTJ: { nick: "幹部", title: "秩序と実行力で、みんなをまとめる現場リーダー" },
  ESFJ: { nick: "領事", title: "気配りとあたたかさで、人の輪をつくる人" },
  ISTP: { nick: "巨匠", title: "冷静な観察眼と腕前で、何でもこなす職人肌" },
  ISFP: { nick: "冒険家", title: "やわらかな感性で、“いま”を彩るアーティスト" },
  ESTP: { nick: "起業家", title: "行動力と度胸で、いまを駆けぬける挑戦者" },
  ESFP: { nick: "エンターテイナー", title: "明るさとノリで、その場を輝かせるムードメーカー" }
};
