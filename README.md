# 论径（PaperPath）

论径是面向本科生的自适应论文阅读学习智能体。它通过问卷了解读者当前想学的主题、阅读目标和困难，推荐合适的论文，再用读前测试和阅读中的反馈更新篇内画像，帮助读者决定先读什么、遇到难点时怎么读。

## 可以用论径做什么

1. **填写手账，查看推荐。** 从首页进入手账，填写兴趣方向、阅读目的、英文阅读和公式讲解偏好等信息。系统优先匹配明确写下的当前兴趣，再按阅读目标排序。已配置模型时可在候选书单内重排，模型不可用时保留规则推荐。
2. **浏览书单或主动检索。** 精选书单涵盖半监督学习、图神经网络、知识蒸馏、计算机视觉和自然语言处理，每个方向 3 篇中文、2 篇英文，共 25 篇。半监督学习关注伪标签与一致性训练，图神经网络关注节点表示与邻居聚合，知识蒸馏关注教师与学生模型之间的知识传递。书架可打开站内文字版或导读，导读附论文原文链接。「搜书目」通过 Crossref 查题名、关键词或 DOI，「搜正文」定位站内收录文本。可输入 DOI `10.1371/journal.pone.0316019` 打开站内收录的 PLOS 论文。[精选书单](论径后端/recommendation/paper-catalog.mjs)
3. **做读前测试。** 系统结合已保存的画像、阅读目标与论文的概括、阅读目录和候选考点，默认生成 5 道单选题。新方向的材料同时保存了关键词和论文来源。可以选择「不确定」或跳过测试，判分结果会纳入本篇画像。[论文出题材料](论径后端/recommendation/paper-materials.json)
4. **边读边补讲。** 阅读页支持查找正文、调整字号、划线和选段问答。薄弱概念可点击查看补讲和「为什么这样讲」，并用「懂了」或「还是不懂」反馈。在线解释不可用时，阅读页可以返回可定位的原文摘录。

## 在本地运行

需要 Node.js 22.13 或更新版本，以及 Python 3。在仓库根目录运行下面的命令安装 Python 依赖。

```sh
python -m pip install -r "./论径后端/requirements.txt"
```

如果服务使用的 Python 不在 PATH 中，可通过 `LUNJING_PYTHON` 指定解释器路径。

### Windows 一键启动

双击根目录的 [`start.bat`](start.bat)。脚本会检查 Node.js，并在缺少 `node_modules` 或 `dist` 时安装前端依赖或执行构建。服务默认在 `http://localhost:8765`，关闭命令行窗口即可停止。修改前端代码后，可在 `blog-v3` 重新运行 `npm run build` 更新构建产物。

### 手动启动

在 `blog-v3` 下安装一次依赖，之后按需启动开发服务或构建产物。

```sh
npm install
npm run serve
```

开发地址以终端输出为准。运行 `npm run build` 后，可用 `node server.js` 启动生产构建，默认端口为 `8765`。

### 配置在线模型

- **兼容 Chat Completions 的服务**。在 `论径后端/llm.local.json` 填写 `url`（完整接口地址）、`model` 和 `api_key`。同时设置 `PLAN_LLM_URL` 和 `PLAN_LLM_MODEL` 时，服务使用整组环境配置，密钥读取 `PLAN_LLM_API_KEY`。`llm.local.json` 已被 Git 忽略。
- **本机 Codex CLI**。确认本机 CLI 已登录，再在 `blog-v3` 运行 `npm run serve:codex`。这个模式支持在线读前出题，默认地址为 `http://127.0.0.1:8080`，可通过 `PORT` 修改。找不到 CLI 时可设置 `QUESTIONNAIRE_CODEX_BIN`。Python 缺少依赖时，可在 `blog-v3` 执行 `npm run setup:python`，必要时先用 `LUNJING_PYTHON` 指定解释器。

启动后可打开 `/#/article?paper=hinton-distillation`，点击「生成个性化读前测试」验证在线出题。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [blog-v3](blog-v3/) | Vue 3 和 Vite 主站，包含藤蔓首页、推荐卡片、论文阅读页和篇内画像 |
| [复杂前端/lun-path](复杂前端/lun-path/) | 问卷手账、论文检索、站内收录文本和 Node 阅读接口 |
| [论径后端](论径后端/) | Python 阅读方案、出题判分、补讲和问答，以及论文推荐规则与书单 |
| [项目文档](项目文档/) | 产品需求、阅读流程和阅读行为采集说明 |

阅读接口由同源 `/api/reader/*` 提供。画像、方案、测验和阅读事件默认存入本地 SQLite，可用 `LUNJING_DATA_DIR` 指定数据目录。[前后端接口约定](论径后端/前后端接口约定.md)

## 测试

在仓库根目录运行后端和阅读接口回归，安装 Python 依赖后即可离线执行。

```sh
python -B -m unittest discover -s "./论径后端"
node --test "./复杂前端/lun-path/scripts/test-reader-api.mjs"
```

如需检查前端构建，可在 `blog-v3` 运行 `npm run build`。藤蔓页面的浏览器测试可在 `复杂前端/lun-path` 运行 `npm test`，需本机安装 Microsoft Edge。
