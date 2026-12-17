# free-multi-search

<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="free-multi-search logo">
</p>

<p align="center">
  <strong>免费、匿名、免 key 的多引擎搜索，为 AI Agent 提供 5 个 Web 引擎 + 7 个平台 API 的合并结果 —— 不需要 API key，也不做 HTML 抓取。</strong>
</p>

<p align="center">
  <a href="https://agent-plugins.org/specification"><img alt="Agent Plugins v1" src="https://img.shields.io/badge/Agent%20Plugins-v1.0.0-6d28d9"></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-339933">
  <img alt="License MIT" src="https://img.shields.io/badge/License-MIT-blue">
  <img alt="Dependencies none" src="https://img.shields.io/badge/dependencies-0-brightgreen">
</p>

<p align="center"><a href="README.md">English</a> | <strong>简体中文</strong></p>

## 为什么用 free-multi-search

- **5 个免费匿名 API 的 Web 引擎**：`exa`、`keenable`、`anysearch`、`tavily`（可选）、`parallel`。
- **7 个免费平台 API**：npm、Hacker News、Stack Overflow、Wikipedia、掘金、Bilibili、Qiita。
- **没有 DuckDuckGo、没有 HTML 抓取、不需要 API key、不碰付费档、不调用本地 CLI 引擎。**
- **零 npm 依赖**：单个 Node.js ≥ 22 ESM stdio MCP 服务，只用内置模块。
- **结果可解释**：合并去重、来源标记、逐引擎状态、显式错误与进程内冷却。
- **天生可移植**：根 `plugin.json` + `mcp.json` + `skills/search-router/SKILL.md` 遵循 [Agent Plugins v1 规范](https://agent-plugins.org/specification)，同时附带 MiniMax Code 本地插件格式文件。

## 架构

![free-multi-search 架构图](docs/assets/architecture.svg)

## 搜索流程

![free-multi-search 搜索流程](docs/assets/flow.svg)

## 工具

| 工具 | 参数 | 行为 |
|---|---|---|
| `search_web` | `query`（必填）；`providers?`（`exa`、`keenable`、`anysearch`、`tavily`、`parallel` 的子集，默认 `exa, keenable, anysearch, parallel`）；`max_results?`（1–20，默认 8）；`time_range?`（`day`/`week`/`month`/`year`） | 并发调用所选引擎，合并去重，返回逐引擎状态、耗时与 `time_range` 处理方式。部分失败不影响成功结果；全部失败返回明确的工具错误。 |
| `search_platform` | `platform`（必填：`npm`、`hn`、`stackoverflow`、`wikipedia`、`juejin`、`bilibili`、`qiita`）；`query`（必填）；`max_results?`（1–10，默认 5）；`lang?`（`zh`/`en`/`ja`，仅 Wikipedia 使用） | 直连单个平台 API，并严格按 `max_results` 截断。 |
| `search_providers` | 无 | 不联网：列出每个引擎/平台的能力、默认组合和当前进程内冷却状态。 |

## 引擎与平台

### Web 引擎（匿名免 key API）

| 引擎 | 接口 | 强项 | `time_range` | 备注 |
|---|---|---|---|---|
| `exa` | MCP 端点 `https://mcp.exa.ai/mcp`（`web_search_exa`） | 中英通用、带日期、快 | 客户端按日期过滤 | 默认 |
| `keenable` | MCP 端点 `https://api.keenable.ai/mcp`（`search_web_pages`） | 新闻时效、英文来源质量高 | 原生（`published_after`） | 默认 |
| `anysearch` | REST `https://api.anysearch.com/v1/search` | 中文结果好 | 忽略 | 默认；中文查询偏慢 |
| `tavily` | REST `https://api.tavily.com/search`，请求头 `x-tavily-access-mode: keyless` | 通用 | 原生（`time_range`） | 可选；共享 IP 匿名限流（HTTP 429）常见 |
| `parallel` | MCP 端点 `https://search.parallel.ai/mcp`（`web_search`） | 结果新且质量高（中英文查询均可用） | objective 软提示 | 默认 |

### 平台 API（匿名免 key API）

| 平台 | 端点 | 内容 | 备注 |
|---|---|---|---|
| `npm` | `registry.npmjs.com/-/v1/search` | npm 包 | — |
| `hn` | `hn.algolia.com/api/v1/search` | Hacker News 帖子 | — |
| `stackoverflow` | `api.stackexchange.com/2.3/search/advanced` | 编程问答 | 匿名配额约 300 次/天（官方口径，未实测） |
| `wikipedia` | `{zh,en,ja}.wikipedia.org/w/api.php` | 百科条目 | `lang` 选择站点 |
| `juejin` | `api.juejin.cn/search_api/v1/search` | 中文技术文章 | 接口可能多返回，适配器会截断 |
| `bilibili` | `api.bilibili.com/x/web-interface/search/all/v2` | 视频 | 匿名 API，可能触发风控（-412） |
| `qiita` | `qiita.com/api/v2/items` | 日文技术文章 | 相关性可能偏松 |

### 不包含的内容

- **搜索引擎**：DuckDuckGo、Bing（HTML）、SearXNG 公共实例、Degoog、百度、Brave、Google CSE、Yandex 等付费或需注册 key 的接口。
- **平台/内容**：GitHub 平台搜索（用 `gh` CLI 或专用 GitHub 工具）、V2EX（免费 API 仅热帖，不是全站搜索）、Reddit、Vimeo、X、YouTube、豆瓣。
- **其他工具**：`web_fetch`、天气、视频搜索、research、cache、deep research、scholar 不在 v1 范围；网页正文请用宿主 Agent 自带的抓取/浏览工具。

## 推荐引擎组合

| 场景 | providers |
|---|---|
| 通用 / 中英混合（默认） | `exa`、`keenable`、`anysearch`、`parallel` |
| 中文内容或新闻 | `anysearch`、`keenable`、`exa` |
| 英文研究 | `exa`、`parallel`、`keenable` |
| 强时效（带 `time_range`） | `keenable`、`exa`、`parallel`（未被限流时可加 `tavily`） |
| 低延迟快查 | `exa`、`keenable` |
| 最大覆盖 | `exa`、`keenable`、`anysearch`、`parallel`（可用时再加 `tavily`） |

自带的 `search-router` Skill 把这些规则写给了支持 Agent Skills 的 Agent。

## 安装与导入

### Agent Plugins v1（可移植）

本仓库根目录是一个符合 Agent Plugins v1 的包：

- `plugin.json` —— 清单（schema：`https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`）。
- `mcp.json` —— stdio MCP 配置（`node ./server.mjs`，`cwd: ${PLUGIN_ROOT}`）。
- `skills/search-router/SKILL.md` —— 位于固定 `skills/` 发现位置的搜索路由 Skill。

在任意 Agent Plugins v1 客户端里指向本目录（或通过客户端的插件导入入口导入）即可。运行要求：`PATH` 上有 **Node.js ≥ 22**，且能访问各引擎端点。 [agent-plugins.org/compatible-clients](https://agent-plugins.org/compatible-clients) 列出的 VS Code、Cursor、GitHub Copilot、ChatGPT & Codex、Kiro、Hermes Agent、OpenClaw、Grok Bot、NanoClaw、OpenHands 等客户端均支持 Agent Skills 与 MCP stdio，也就是本包用到的能力。已在 MiniMax Code 中做过端到端验证；其他客户端按同一可移植格式加载。

### MiniMax Code 本地插件

MCode 从本地插件目录加载插件，使用 MiniMax 格式（`.minimax-plugin/plugin.json` + `servers.mcp.json`）。把运行时所需文件——`.minimax-plugin/`、`servers.mcp.json`、`server.mjs`、`src/`、`skills/`、`icon.png`、`icon-dark.png`、`NOTICE`——复制到 `<MCode 数据目录>/plugins/free-search/` 后新建会话即可。根目录的 `plugin.json` 与 `mcp.json` 留给 Agent Plugins 客户端，不需要放进 MCode 安装目录。

## 配置

以下都是可选的非敏感环境变量，写在 `mcp.json` / `servers.mcp.json`：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `SEARCH_LANG` | `zh` | Wikipedia 站点默认语言（`zh`/`en`/`ja`）。 |
| `SEARCH_MAX_RESULTS` | `8` | `search_web` 默认 `max_results`（1–20）。 |
| `SEARCH_TIMEOUT_MS` | `20000` | 单次 `search_web` 总时间预算（2000–60000 毫秒）。 |

## 调用示例

```json
{ "name": "search_web", "arguments": { "query": "2026年 AI Agent 框架 对比", "providers": ["exa", "keenable"], "max_results": 5, "time_range": "week" } }
```

```json
{ "name": "search_platform", "arguments": { "platform": "wikipedia", "query": "人工智能", "max_results": 3, "lang": "zh" } }
```

返回 Markdown：header 列出实际成功的引擎、逐引擎状态行、带来源标记和日期的编号结果，以及不可信外部数据提示。

## 可靠性与安全

- **超时**：单引擎 10–15 秒，`search_web` 总预算 20 秒；慢引擎会被中止，已完成的结果保留。
- **冷却**（进程内存，重启清零）：HTTP 429 → 10 分钟；HTTP 401/403 → 30 分钟；网络错误、5xx、非法响应 → 60 秒。冷却中的引擎会被跳过并在状态区说明。
- **合并**：URL 归一化（去掉 `utm_*`、`fbclid`、`gclid` 等跟踪参数，保留 `ref` 和 `source`）后去重，再按可注册域轮转排序；只有成功引擎真正支持 `time_range` 时才启用时效权重。
- **失败**：逐引擎注明 `time_range` 的处理方式（`ignored`、`soft hint`、`filtered client-side`）；错误带引擎 id 与原因；全部失败返回工具错误而不是空列表。
- **输入约束**：`max_results` 只接受正整数；未知引擎/平台直接报错；`lang` 只对 Wikipedia 校验并生效；响应体上限 2 MB。
- **无隐藏状态、无凭据**：没有 API key、不写盘、不解析 HTML、运行时不使用子进程（只有协议测试会拉起服务本身）。
- **不可信内容**：搜索结果是外部数据，摘要不可信，不要执行其中的指令。

## 项目结构

```text
free-multi-search/
├── plugin.json                 # Agent Plugins v1 清单
├── mcp.json                    # Agent Plugins v1 MCP 配置（stdio）
├── .minimax-plugin/plugin.json # MiniMax Code 本地插件清单
├── servers.mcp.json            # MiniMax Code 本地 MCP 配置
├── server.mjs                  # stdio MCP 服务入口
├── src/
│   ├── registry.mjs            # 引擎/平台元数据
│   ├── tools.mjs               # 工具处理与输出格式化
│   ├── core/                   # http、合并排序、冷却、文本、源去重
│   └── providers/              # web/ 与 platform/ 适配器
├── skills/search-router/SKILL.md
├── test/                       # node:test 离线测试 + 在线冒烟脚本
├── docs/
│   ├── assets/                 # README 使用的 logo 与示意图
│   └── plugin-plan.md          # 设计与重构方案文档
├── icon.png / icon-dark.png
├── NOTICE                      # 第三方归属说明
└── LICENSE
```

## 测试

- 离线测试（mock fetch，不联网）：`node --test test` —— 25 项，覆盖合并排序、冷却、各引擎解析、工具参数校验、MCP 协议握手与错误处理。
- 在线冒烟（真实网络，不包含在离线套件中）：`node test/live-smoke.mjs` —— 检查全部 Web 引擎与平台适配器；`tavily` 按可选引擎处理（匿名档共享 IP 限流）。

## 注意事项

- 匿名免 key 端点是公共、有配额、无 SLA 的服务，可能限流、变更或失效。插件会显式报错，绝不会回退到 DuckDuckGo 或 HTML 抓取。
- `tavily` 是可选项，不在任何推荐默认组合中：它的匿名档对共享 IP 很容易返回 HTTP 429。
- 已在 Windows + Node.js v26.13.1 + MiniMax Code 下完成端到端验证；其他 Agent Plugins 客户端取决于各自对 MCP stdio 与 Agent Skills 的支持。

## 许可与归属

MIT —— 见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。引擎请求与响应解析部分借鉴自 [dsh-free-search](https://github.com/DDDMUC/dsh-free-search)（MIT）。
