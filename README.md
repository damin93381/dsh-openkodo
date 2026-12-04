<p align="center">
  <a href="README.md"><img alt="简体中文" src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-2f6fed?style=for-the-badge"></a>
  <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/English-8b93a7?style=for-the-badge"></a>
</p>

# dsh-openkodo

把 [OpenKodo](https://openkodo.dev) 订阅接入 DeepSeek Harness：新增一条 `openkodo` 模型路由，并在左侧栏账号行上方常驻一块订阅用量（当前模型 / 额度 / 5 小时 / 7 天）。

![侧边栏常驻用量块与详情面板](docs/preview-sidebar.png)

## 功能

- **模型路由**：在 `llm-pi-ai` 上补一个 `providers.openkodo` 路由，走 OpenAI Chat Completions（`https://api.openkodo.dev/v1`），带 OpenKodo 公开目录里的 29 个 chat 模型：DeepSeek V4 系、GLM、Kimi、Qwen、MiniMax、GPT-6 系等，含上下文窗口、最大输出、推理档位和图片输入能力。
- **常驻用量块**：挂在 `sidebar.footer.action` 槽位（账号行正上方，与 clinebot 插件同一形态），固定展开、不需要点开才看见数字：
  - `模型`：当前会话正在跑的模型的 5 小时请求上限「已用请求数 / 上限」，换模型自动跟着换（上游没给上限时显示 `已用 / —`）；
  - `额度`、`5 小时`、`7 天`：套餐总额度，每行一条细进度条；
  - 状态点：绿=充足、黄=剩余 ≤30%、红=剩余 ≤10% 或出错、灰=未配置。
- **详情面板**：点用量块打开，显示各窗口重置时间、请求数、输入/输出 token、当前模型、刷新、同步模型、移除 Key。
- **同步模型列表**：面板里的 **同步模型** 直接从订阅拉当前可用模型（视频模型按公开目录的 `kind` 过滤掉），写进 `providers.openkodo.models`，套餐上新/下线模型时不用改配置；结果会提示 `已同步 13 · 新增 2 · 移除 1`。
- **Plugins 页卡片**：侧边栏 → Plugins → Built-in plugin settings → **OpenKodo usage**，同一份用量 + Key 输入 + 同步模型，侧边栏收起时也能用。
- **侧边栏收起时**：块变成 30px 圆形状态点，点开面板从右侧弹出。

| 详情面板 | 模型列表 |
| --- | --- |
| ![详情面板](docs/preview-sidebar.png) | ![Settings → Models 里的 OpenKodo](docs/preview-models.png) |

## 安装

```sh
dsh plugin add github:damin93381/dsh-openkodo
```

或在 DSH 的插件页安装本仓库。装完重启一次 DSH，让宿主侧带上新的用量接口（前端部分会热更新）。要求 DSH `>= 0.2.2-rc.5`。

## 配置 API Key

四种方式任选其一，解析的是同一份凭据（ref `OPENKODO_API_KEY`）：

1. **用量块里填**：点左侧栏的 OpenKodo 块 → 粘贴 `ok_live_…` → Save。宿主会先拿它请求一次用量接口校验，通过才写入凭据库，不写插件文件。
2. **Plugins 页卡片**：Plugins → Built-in plugin settings → OpenKodo usage → 同样的输入框。
3. **Settings → Models → OpenKodo**（标着 `Custom`）→ Edit → API key → Apply。
4. **环境变量**：启动 DSH 前设置 `OPENKODO_API_KEY=ok_live_…`。

凭据解析顺序：凭据库文件 → 启动环境变量 → 项目/用户 `.env`。

Key 只在宿主进程里使用，浏览器侧永远读不到；插件只调用 OpenKodo 官方只读接口 `GET https://api.openkodo.dev/api/plugin/usage`，不代理模型请求、不记录对话内容。

## 主机接口

插件在本地 Web 服务上注册这些同源端点：

- `GET /openkodo/usage` — 整理后的用量 JSON；`?model=<模型 id>` 指定用哪个模型填 `modelWindow`，`?refresh=1` 跳过 15 秒缓存。
  返回里 `modelWindow` 是 `{model, used, limit, ratio}`，`modelWindows` 是上游 `model_windows` 的全量列表；`?model=` 命中不到时 `modelWindow` 为 `null`。
- `POST /openkodo/key` — `{"key":"ok_live_…"}`，校验通过后写入凭据库。
- `DELETE /openkodo/key` — 移除已保存的 Key。
- `GET /openkodo/models` — 只读预演：返回订阅当前可用的模型，以及相对已声明列表的 `added` / `removed` / `updated`。
- `POST /openkodo/models` — 拉取并写入 `providers.openkodo.models`（走设置服务，失败会回滚），返回 `{applied, total, added, removed, updated, models}`。

## 模型额度的来源

OpenKodo 的用量接口除了套餐总额度，还会返回 `model_windows`（每个当前有流量的模型各自的 5 小时请求上限，`used` / `limit` 都是请求数）。前端从当前会话的 `modelSelection` 投影读到正在跑的模型（`next` 优先、其次 `lastUsed`，且 provider 必须是 `openkodo`），把它作为 `?model=` 传给宿主，块里第一行就显示这个模型的「已用请求数 / 上限」，`limit` 为 0 时显示 `已用 / —`。没选中过模型的空白会话不显示这一行；换模型时该行随会话状态更新，不需要刷新页面。

## 卸载

在插件管理里停用或卸载即可；已保存的 Key 可以先在面板里点「移除 Key」，或在 Settings → Models 里清掉 `OPENKODO_API_KEY`。

## License

MIT
