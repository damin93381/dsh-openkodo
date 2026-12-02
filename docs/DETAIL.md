# OpenKodo 订阅

把 [OpenKodo](https://openkodo.dev) 订阅接入 DeepSeek Harness：新增 `openkodo` 模型路由，并在左侧栏用户名正上方常驻一块订阅用量（模型 / 额度 / 5 小时 / 7 天固定展开，点开看详情）。块里第一行会跟着当前会话用的模型走：用什么模型就显示那个模型的 5 小时额度，其余总额度一直常驻。侧边栏 **Plugins** 页里的 **OpenKodo usage** 卡片提供同一份用量和 Key 输入。没有 OpenKodo 账号时，插件仍会显示「未连接」，输入 API Key 后立即生效。

> 说明：你提到的 “openkobo” 在公网不存在（`openkobo.dev`、`api.openkobo.dev` 均无法建立 TLS 连接），真正在线的是 **OpenKodo**（`openkodo.dev`）。本插件按 OpenKodo 官方 API 实现，若你确实指的是其他服务，把地址和字段发我即可改。

## 一、配置 API Key

四种方式，任选其一：

1. **用量条里填**：点左侧栏用户名上方的 OpenKodo 条，在 `OpenKodo API Key` 输入框粘贴 `ok_live_…` 开头的 Key，按 Save；主机端会先用它请求一次用量接口做校验，通过才写入 DSH 凭据库（`$DSH_HOME/.credentials.yaml` 的 ref `OPENKODO_API_KEY`），不写插件文件。
2. **「插件」页里填**：侧边栏 → **Plugins** → **Built-in plugin settings** → **OpenKodo usage**，卡片里同样有 `OpenKodo API Key` 输入框和 Save。侧边栏收起或不方便点时用这个入口。
3. **设置页里填**：Settings → Models → **OpenKodo**（标着 `Custom`）→ Edit → `API key` → Apply。未配置时该行为红色状态点，并提示 `OPENKODO_API_KEY` 未检测到。
4. **环境变量**：启动 DSH 前设置 `OPENKODO_API_KEY=ok_live_…`。四个入口解析的是同一份凭据。

凭据解析顺序：凭据库文件 → 启动环境变量 → 项目/用户 `.env`。

## 二、模型路由

`cordis.patch.yml` 在已有的 `llm-pi-ai` 行上补一个 `providers.openkodo` 路由：

- 协议：OpenAI Chat Completions（`https://api.openkodo.dev/v1`）
- 模型：OpenKodo 公开目录里的 29 个 chat 模型（DeepSeek、GLM、Kimi、Qwen、MiniMax、GPT-6 系等），带上下文窗口、最大输出、推理档位与图片输入能力
- 填好 Key 后，选择器里出现 **OpenKodo** 分组；未填 Key 时 pi-ai 的 `listModels` 返回空列表，所以分组不会出现在模型选择器里（Settings → Models 里仍能看到这一行，便于填 Key）
- 29 个模型写死在 `cordis.patch.yml` 里，便于离线安装；OpenKodo 上新模型后按 `https://api.openkodo.dev/api/public/models` 的字段补一行即可

## 三、用量入口

### 侧边栏常驻块（用户名上方）

挂载在 `sidebar.footer.action` 槽位，紧贴账号行（`drm`）上方，**常驻展开、不需要点开才看见数字**（与 clinebot 插件的底栏额度块同一形态）：

- 标题行：状态点（绿=充足 / 黄=剩余 ≤30% / 红=剩余 ≤10% 或出错 / 灰=未配置）、`OpenKodo`、套餐（Go / Pro）、展开箭头
- 第一行 `模型`：**当前会话正在运行的模型**的 5 小时请求上限「已用请求数 / 上限」，下一行灰字是模型 id；换模型（模型选择器里改成别的 OpenKodo 模型）时这一行自动换成新模型的额度，不需要刷新页面。上游没给该模型 `limit` 时显示 `已用 / —`，详情面板会注明「该模型 5 小时内无用量」
- 三行总额度，每行右侧是「已用 / 上限」，下面是细进度条：
  - `额度`：本期剩余 / 总额度
  - `5 小时`：5 小时窗口已用 / 上限
  - `7 天`：7 天窗口已用 / 上限（上游没给 7 天上限时，常驻块里不显示这一行，详情面板里显示成 `已用 / —`）

当前模型从会话的 `modelSelection` 投影里读（`next` 优先、其次 `lastUsed`），只有 provider 是 `openkodo` 时才出现 `模型` 那一行；会话还没选过模型（空白会话）时这一行隐藏。模型行和总额度都来自同一次 `GET /openkodo/usage?model=<当前模型>`，主机端 15 秒缓存的是原始响应，所以切换模型不会额外打上游。

点整块打开详情面板：各窗口重置时间、5 小时请求数与上限、输入/输出 token、当前模型、刷新、移除 Key、数据抓取时间。

侧边栏收起成窄条时宿主只留 30px 宽，这个块随之变成圆形状态点，点击后面板从右侧弹出。

![侧边栏常驻用量块与详情面板](preview-sidebar.png)

![侧边栏收起时的圆形状态点](preview-sidebar-collapsed.png)

### Plugins 页卡片

侧边栏 → **Plugins** → **Built-in plugin settings** → **OpenKodo usage**：列表行显示 `$剩余 / $总额 · 5 小时已用 / 上限`，点进详情页是同一套明细（当前模型的 5 小时请求上限、额度、5h/7d 窗口、请求数、token、模型）和刷新 / 移除 Key 按钮；未配置 Key 时直接显示输入框。它不依赖侧边栏那条浮层，适合侧边栏收起时使用。

![Plugins 页卡片](preview-settings-card.png)

## 四、主机接口

插件在本地 Web 服务上注册两个只读/写入端点（同源，前端直接 `fetch`）：

- `GET /openkodo/usage` — 返回整理后的用量 JSON；`?model=<模型 id>` 指定用哪个模型来填 `modelWindow`，`?refresh=1` 跳过 15 秒缓存
- `POST /openkodo/key` — `{"key":"ok_live_…"}` 校验后写入凭据库
- `DELETE /openkodo/key` — 移除已保存的 Key

返回的 `modelWindow` 是 `{model, used, limit, ratio}`（金额字段为微美元，模型窗口的 `used` / `limit` 是请求数），`modelWindows` 是上游 `model_windows` 的全量列表；`?model=` 命中不到时 `modelWindow` 为 `null`（用哪个模型查不到就显示 `—`，不会退回别的模型的数字）。上游没给 `limit` 等于 0 时按 `已用 / —` 渲染，不画进度条。

上游只调用 OpenKodo 官方只读接口 `GET https://api.openkodo.dev/api/plugin/usage`（Bearer），不代理模型请求、不记录对话内容。

## 五、卸载

在插件管理里停用或卸载本 bundle 即可；已保存的 Key 可先点「移除 Key」，或直接在 Models 设置里清除 `OPENKODO_API_KEY`。

---

## English

Adds the OpenKodo subscription to DeepSeek Harness: an `openkodo` model route (OpenAI-compatible, `https://api.openkodo.dev/v1`, 29 chat models) plus a permanently expanded usage block pinned above the account row in the left sidebar (`sidebar.footer.action`), modelled on the clinebot footer: a status dot, the plan name, a `Model` row that follows the model the current session is running (its 5-hour window, with the model id underneath) and three always-visible totals (credits, 5-hour window, 7-day window) with thin consumption bars and `used / limit` amounts. The model row re-reads the session's `modelSelection` projection, so switching models in the picker swaps the numbers without a reload; the totals stay put. Clicking the block opens a details popover with reset countdowns, requests, tokens, the current model, refresh and key removal. When the sidebar is collapsed the block becomes a 30px status dot that opens the popover to the right. The same usage and key form are also available as an **OpenKodo usage** card on the Plugins page (Built-in plugin settings). Paste an `ok_live_…` key in the popover (stored in the DSH credential store as `OPENKODO_API_KEY`) or provide it via environment. Host endpoints: `GET /openkodo/usage[?model=<id>]` (returns `model`, `modelWindow`, `modelWindows`), `POST|DELETE /openkodo/key`. Upstream calls only the read-only `/api/plugin/usage` endpoint.
