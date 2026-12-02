# 论径（PaperPath）

论径是一个自适应的论文阅读学习智能体。它先通过问卷采集你的学习画像，推荐适合的论文，生成个性化读前测试，再在阅读中按你的偏好补讲薄弱概念、回答原文问题，并随「懂了/还是不懂」更新画像，形成「画像 → 推荐 → 读前测试 → 阅读补讲 → 画像更新」的闭环。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [blog-v3](blog-v3/) | 前台（Vue 3 + Vite），论径整合入口：藤蔓首页、推荐卡片、论文阅读页、读前测试与篇内画像 |
| [复杂前端/lun-path](复杂前端/lun-path/) | 论径前端：藤蔓场景、问卷手账、画像、推荐与检索，以及挂载在博客下的 Node 阅读接口 |
| [论径后端](论径后端/) | Python 阅读方案、读前测试、篇内画像、在线补讲与问答；`recommendation/` 为论文推荐算法 |
| [项目文档](项目文档/) | 产品需求、阅读页与 Agent 闭环、阅读行为采集与时间轴 |

`blog-server/`（原博客后端）与 `blog-v3-admin/`（原博客管理后台）保留在根目录，未接入论径流程，仅供原博客功能参考。

## 运行

- **一键启动（Windows）**：双击根目录的 `start.bat`。首次会自动构建前端，随后在 `http://localhost:8765` 打开论径；关闭命令行窗口即停止服务。

手动方式：

1. 安装依赖：在 `blog-v3` 执行 `npm install`（Node ≥ 22.13）；在 `论径后端` 执行 `pip install -r requirements.txt`。
2. 配置模型：在 `论径后端/llm.local.json` 填写 `url`（Chat Completions 地址，通常以 `/v1/chat/completions` 结尾）、`model`、`api_key`。此文件由 Git 忽略。同时设置 `PLAN_LLM_URL` 和 `PLAN_LLM_MODEL` 时，使用整组环境配置，密钥取自 `PLAN_LLM_API_KEY`。
3. 启动：在 `blog-v3` 执行 `npm run serve` 启动开发预览，或 `npm run build` 后用 `node server.js` 启动生产构建。

## 功能流程

1. 首页藤蔓 → 「开始」进入问卷手账，填写阅读目的、兴趣方向、英文水平、公式偏好、讲解详细度、卡住偏好、时间节点等。
2. 提交后生成初始画像，并推荐论文（规则先按方向筛候选，再由大模型按完整画像重排并写推荐理由）。
3. 打开一篇论文，生成个性化读前测试（大模型按画像与阅读目标出题），测出薄弱概念。
4. 进入阅读前弹「补讲提示卡」；正文在薄弱概念首次出现处加下划线，点击弹出补讲卡，由大模型按「问卷偏好 + 本篇阅读目标」生成讲法，结尾给一句可复述的话。
5. 补讲卡可展开「为什么这样讲」查看个性化依据、标记「懂了 / 还是不懂」；「懂了」会把该概念标记为已掌握并同步更新画像。
6. 右侧「问 AI」可针对选中原文提问，回答会按篇内画像个性化。

## 模型与接口

- 模型调用统一经 [reader_worker.py](论径后端/reader_worker.py) 的 `complete_json`（读前出题、阅读方案、篇内问答、补讲、画像一句话、推荐重排）。
- HTTP 接口为同源 `/api/reader/*`，完整约定见 [前后端接口约定](论径后端/前后端接口约定.md)。
- 可用本机 Codex CLI 测试模型：在 `blog-v3` 运行 `node scripts/setup-python.mjs` 安装本地依赖，再 `node scripts/serve-codex.mjs`；找不到 CLI 时用 `QUESTIONNAIRE_CODEX_BIN` 指定路径，Python 用 `LUNJING_PYTHON` 指定。

## 测试

- 后端：在 `论径后端` 运行 `python -B -m unittest discover`。
- 前端：在 `复杂前端/lun-path` 运行 `npm test`（需本机无界面 Edge）。
