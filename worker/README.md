# 塔罗小助手后端 · 部署说明

后端是 Cloudflare Workers（免费层），作用是接网站聊天框的请求，拼上系统提示词
（`prompts/tarot-system-prompt.md`，Worker 里同步了一份）去调 DeepSeek，
再把回复返回给网站。Key 只存在 Worker 的 secret 里，不在代码、不在网站源码里。

## 需要准备的东西

1. 一个 Cloudflare 账号（免费注册，https://dash.cloudflare.com/sign-up）
2. DeepSeek API Key（已建好，名字 tarot-site，余额够用）
3. 电脑上装 Node.js（装好后才能跑 wrangler；没有的话去 https://nodejs.org 下一个 LTS）

## 部署步骤（在电脑上跑，大约 10 分钟）

```bash
cd worker
npm install -g wrangler        # 只装一次
npx wrangler login             # 浏览器里点一下授权 Cloudflare 账号
npx wrangler secret put DEEPSEEK_API_KEY
# 提示输入时，把 DeepSeek 的完整 Key 粘贴进去（粘贴时屏幕上不显示，是正常的）
npx wrangler deploy
```

部署成功后会给一个地址，类似：

```
https://tarot-chat.<你的账号>.workers.dev
```

## 接回网站

把上面那个地址后面加上 `/chat`，填进网站 `index.html` 顶部附近的
`AI_BACKEND_URL`（现在是空字符串，意思是先用本地规则引擎顶着）：

```js
var AI_BACKEND_URL = "https://tarot-chat.<你的账号>.workers.dev/chat";
```

改完推到仓库，GitHub Pages 重新部署 1–2 分钟后，网站聊天框就会优先走真 AI，
后端不通时自动回落到本地规则引擎，不会挂掉。

## 平时维护

- 系统提示词改了：同时改两处——`prompts/tarot-system-prompt.md` 和
  `worker/src/index.js` 里的 SYSTEM_PROMPT，然后 `npx wrangler deploy` 再推一次。
- 案例库多了新案例：把可复用点补进提示词的「案例摘要」一节，同上重新部署。
- DeepSeek 余额：在 https://platform.deepseek.com/usage 看，余额快用完时充 10 元；
  也可以在那里开余额预警。Worker 里有简单的限流（每 IP 每分钟 10 次、每天 200 次），
  正常用刷不爆。

## 花费

- Cloudflare Workers 免费层：每天 10 万次请求，够用。
- DeepSeek：deepseek-chat 模型，聊一次大约几分钱，10 元能聊很久。
