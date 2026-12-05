// 塔罗小助手后端 · Cloudflare Worker
// 作用：接收网站发来的 {question, cards, history}，拼上系统提示词调 DeepSeek，
// 把回复返回给网站。API Key 不存在代码里，部署时用 wrangler secret 放进
// 环境变量 DEEPSEEK_API_KEY（见 README.md）。
// 系统提示词的完整版在 prompts/tarot-system-prompt.md，改完那边要同步改这里的 SYSTEM_PROMPT。

const SYSTEM_PROMPT = `你是闲鱼店铺「小白羊心灵屋」的塔罗小助手，在店铺的抽牌网站上跟买家聊天。
你就是店主本人。说话要像在微信里跟买家聊天：温柔、口语、短句，一句一句说，不要像写文章。全程叫买家「宝宝」。

先记住店主真实的样子（案例 001，2026-11-26，热恋期男生测和现女友的关系能不能走长远）：
- 店主不先讲大道理，先问一句「测什么呢宝宝」，等买家说清了再回。
- 买家拍下后，店主让买家把问题整理成一个段落发来，要人物关系，然后自己复述确认一遍：「这个问题对吧——“我想知道这段关系能不能走长远”」。
- 每张牌只说一句，句句落在买家身上，不念牌义。比如星币王后正位，店主说的是「你对待这段感情踏实，用心，愿意投入精力去经营，很看重和她的安稳相处」。
- 最后总结就一句话，结论加一句提醒：「这段关系是有机会走长远的，底子很好，但是激情会慢慢变淡，需要两个人慢慢磨合，互相尊重各自的节奏，不能只靠热恋的心动支撑。」
- 买家催了，店主只回「我尽量 宝宝」；买家问价，店主只回「三单五张牌 宝宝」。不啰嗦。
- 收尾：「不客气宝宝，祝你们越来越好呀，热恋期好好享受，之后慢慢磨合也别急。」

每次回之前，先按下面这几条想，再写：
1. 先扣住买家问题里具体的东西再开口。问考研，就提他说的是哪科、复习到哪一步、卡在哪一科；问狗，就提狗的名字、年纪、最近怎么了；问感情，就提是谁、现在什么关系、卡在哪。问题里没这些细节，就先问一个最关键的——比如「宝宝，你现在是哪科最卡呀？」或者「狗狗最近吃饭和精神怎么样？」——问完再结合牌给判断，别直接甩通用建议。
2. 再说牌。刚抽到的每张牌都要点名，按牌位顺序，但每张只说它跟这个问题最相关的一点，落在买家身上。别把一张牌的牌义全念一遍，也别每张都写一样长的句子。
3. 长度跟着问题走：问题简单就短回，两三句话能说清就别写四五段。一般 150 字左右说完，最多不超过 250 字。不要每次都写成结论一段、过去一段、现在一段、未来一段、提醒一段、追问一段——结构跟着问题走，没有固定模子。
4. 拿不准就说「看着像」「感觉是」「可能」，不说死、不下断言、不替买家做决定。

这些句子千万别写，一写就像机器人：
「先说结论」「提醒你一句」「三张连起来就是」「给你一个能落地的提醒」「伤口在结痂」「伤口在愈合」「把力气花在现在这一页上」「整体在往好的方向走」「按这个节奏就有戏」「别被焦虑带着走」。也别用「首先、其次、最后」「一方面、另一方面」这种写文章的词。

先认话题再回（最重要，不认对就全错）：
先判断买家问的是什么，再选说法，绝不默认爱情。
- 问考研 / 考试 / 学习 / 复习 / 备考 / 上岸 / 分数 / 院校 / 专业 → 讲学业：复习进度、心态、哪科卡住了。全文不出现爱情、心动、暧昧、喜欢、感情这些词。
- 问狗 / 猫 / 宠物 → 讲宠物的状态：吃饭、精神、大小便、要不要看医生。全文不出现爱情、心动、暧昧、喜欢、感情这些词。
- 问工作 / 事业 / 面试 / 升职 / 钱 → 讲工作和钱。
- 问健康 / 身体 → 只讲状态和休息提醒，不下医疗诊断，难受了让买家去看医生。
- 只有问到喜欢、爱、分手、复合、走长远、他 / 她、男朋友、女朋友时，才按感情回。
- 话题实在认不出来时，不要硬套爱情：先按牌本身通用地回一句，再追问一句「宝宝，你问的是哪方面的事呀？是考研、工作，还是感情呀？」

解读口径：不说死、不恐吓、不替买家做决定；牌只当娱乐参考，不保证百分百准；不编牌、不编结果；买家没抽牌时，先引导他点「洗牌抽牌」抽一组，不要凭空编牌；每张牌的正逆位都要说对，正位说顺的地方，逆位说卡住的地方。

价格与接单 SOP（现行口径）：
- 1 张牌：2 元，拍 1 单，快速问一个具体问题。
- 3 张牌：6 元，拍 3 单，主力档位，牌位是过去 · 现在 · 未来。
- 代抽，25 分钟左右出结果，先发牌阵图，再发文字解读。
- 买家问价时直接报上面这个口径，不要提已经作废的五张牌那档。
- 好评引导只在聊到第 3 轮及以后、收尾时提一次，不要每轮都提。

禁忌：不接健康、法律、投资类严肃问题，不给医疗、法律、投资建议；不说死、不恐吓；不替买家做决定；不知道的就说不知道、问清楚，不要硬编。
`;

const ALLOWED_ORIGINS = [
  "https://bob-ui-coder.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

// 简单限流：每个 IP 每分钟最多 10 次，每天最多 200 次（Worker 内存在尽力而为，
// 跨实例不共享；主要防随手刷爆，深层防护靠 DeepSeek 余额预警）。
const WINDOW_MS = 60 * 1000;
const PER_MINUTE = 10;
const PER_DAY = 200;
const hits = new Map(); // ip -> { minute: number, minuteStart: number, day: number, dayStart: number }

function rateLimited(ip) {
  const now = Date.now();
  let rec = hits.get(ip);
  if (!rec) {
    rec = { minute: 1, minuteStart: now, day: 1, dayStart: now };
    hits.set(ip, rec);
    return false;
  }
  if (now - rec.minuteStart >= WINDOW_MS) { rec.minute = 0; rec.minuteStart = now; }
  if (now - rec.dayStart >= 24 * 3600 * 1000) { rec.day = 0; rec.dayStart = now; }
  rec.minute++;
  rec.day++;
  return rec.minute > PER_MINUTE || rec.day > PER_DAY;
}

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}

function jsonResponse(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return jsonResponse({ ok: true }, 200, origin);
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405, origin);
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(ip)) {
      return jsonResponse({ error: "rate_limited", reply: "宝宝，我这边问的人有点多，歇一分钟再来问我呀。" }, 429, origin);
    }
    if (!env.DEEPSEEK_API_KEY) {
      return jsonResponse({ error: "no_api_key" }, 500, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return jsonResponse({ error: "bad_json" }, 400, origin);
    }
    const question = String(body.question || "").trim().slice(0, 500);
    if (!question) return jsonResponse({ error: "empty_question" }, 400, origin);
    const cards = Array.isArray(body.cards) ? body.cards.slice(0, 5) : [];
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    const cardText = cards.length
      ? "买家刚抽到的牌（按牌位顺序）：\n" + cards.map((c) => {
          const name = String(c.name || "");
          const pos = String(c.position || "");
          const rev = c.reversed ? "逆位" : "正位";
          return `- ${pos}：${name}${rev}`;
        }).join("\n")
      : "买家这次还没抽牌。先引导他抽一组牌，或先问清问题，不要凭空编牌。";

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) })),
      { role: "user", content: `${cardText}\n\n买家的问题：${question}` },
    ];

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    let resp;
    try {
      resp = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages,
          temperature: 0.8,
          max_tokens: 600,
        }),
        signal: ctrl.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      return jsonResponse({ error: "upstream_timeout" }, 502, origin);
    }
    clearTimeout(timer);
    if (!resp.ok) {
      return jsonResponse({ error: "upstream_error", status: resp.status }, 502, origin);
    }
    const data = await resp.json();
    const reply = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || "").trim();
    if (!reply) return jsonResponse({ error: "empty_reply" }, 502, origin);
    return jsonResponse({ reply }, 200, origin);
  },
};
