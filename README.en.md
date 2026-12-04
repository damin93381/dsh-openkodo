<p align="center">
  <a href="README.md"><img alt="简体中文" src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-8b93a7?style=for-the-badge"></a>
  <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/English-2f6fed?style=for-the-badge"></a>
</p>

# dsh-openkodo

Bring the [OpenKodo](https://openkodo.dev) subscription into DeepSeek Harness: an `openkodo` model route plus a permanently expanded usage block pinned above the account row in the left sidebar (current model / credits / 5-hour / 7-day).

![Sidebar usage block and details panel](docs/preview-sidebar.png)

## Features

- **Model route**: adds a `providers.openkodo` route to `llm-pi-ai` over OpenAI Chat Completions (`https://api.openkodo.dev/v1`), carrying the 29 chat models in OpenKodo's public catalog — DeepSeek V4, GLM, Kimi, Qwen, MiniMax, GPT-6 and more — with context window, max output, reasoning efforts and image input.
- **Pinned usage block**: mounted in the `sidebar.footer.action` slot (directly above the account row, the same shape the clinebot plugin uses), always expanded so the numbers are visible without a click:
  - `Model`: the 5-hour request cap of the model the current session is running — "requests used / cap" — and it follows model switches automatically (shows `used / —` when the upstream reports no cap);
  - `Credits`, `5-hour`, `7-day`: the plan-wide windows, each with a thin consumption bar;
  - status dot: green = comfortable, amber = ≤30% left, red = ≤10% left or error, grey = not configured.
- **Details panel**: click the block to see reset countdowns per window, requests, input/output tokens, the current model, refresh, **sync models** and key removal.
- **Model list sync**: **Sync models** reads the live subscription catalog (`/v1/models`, with video models filtered out via the public catalog's `kind`), writes it into `providers.openkodo.models` through the settings service, and reports `Synced 13 · added 2 · removed 1` — no config editing when the plan gains or loses a model.
- **Plugins page card**: Sidebar → Plugins → Built-in plugin settings → **OpenKodo usage** — the same usage, key form and model sync, also usable when the sidebar is collapsed.
- **Collapsed sidebar**: the block becomes a 30px status dot; the panel opens to its right.

| Details panel | Model list |
| --- | --- |
| ![Details panel](docs/preview-sidebar.png) | ![OpenKodo in Settings → Models](docs/preview-models.png) |

## Install

```sh
dsh plugin add github:damin93381/dsh-openkodo
```

You can also install this repository from the DSH plugins page. Restart DSH once afterwards so the host side picks up the usage endpoints (the browser bundle hot-reloads). Requires DSH `>= 0.2.2-rc.5`.

## Configure the API key

Four entry points, one credential (ref `OPENKODO_API_KEY`):

1. **In the usage block**: click the OpenKodo block → paste `ok_live_…` → Save. The host validates it with one usage request before storing it in the credential store; no plugin files are written.
2. **Plugins page card**: Plugins → Built-in plugin settings → OpenKodo usage → same input.
3. **Settings → Models → OpenKodo** (marked `Custom`) → Edit → API key → Apply.
4. **Environment variable**: set `OPENKODO_API_KEY=ok_live_…` before starting DSH.

Credential resolution order: credential store file → launch environment → project/user `.env`.

The key is only used inside the host process and never reaches the browser. The plugin only calls OpenKodo's read-only `GET https://api.openkodo.dev/api/plugin/usage`; it does not proxy model requests and does not record conversations.

## Host endpoints

The plugin registers two same-origin endpoints on the local web server:

- `GET /openkodo/usage` — shaped usage JSON; `?model=<model id>` picks which model fills `modelWindow`, `?refresh=1` bypasses the 15-second cache.
  `modelWindow` is `{model, used, limit, ratio}`, `modelWindows` is the upstream `model_windows` list as-is, and `modelWindow` is `null` when `?model=` matches nothing.
- `POST /openkodo/key` — `{"key":"ok_live_…"}`, stored in the credential store once validation passes.
- `DELETE /openkodo/key` — removes the stored key.
- `GET /openkodo/models` — read-only preview: the subscription's available models plus the `added` / `removed` / `updated` diff against the declared list.
- `POST /openkodo/models` — fetches the same list and writes `providers.openkodo.models` through the settings service (with rollback on failure); returns `{applied, total, added, removed, updated, models}`.

## Where the per-model quota comes from

Besides the plan-wide window, OpenKodo's usage API returns `model_windows` — the 5-hour request cap for each model that currently has traffic (`used` / `limit` are request counts). The client reads the running model from the session's `modelSelection` projection (`next` first, then `lastUsed`, and only when the provider is `openkodo`), passes it to the host as `?model=`, and the first row of the block shows that model's "requests used / cap"; when `limit` is 0 it renders `used / —`. A blank session that has never selected a model shows no such row; switching models updates the row from session state without a page reload.

## Uninstall

Disable or uninstall it from the plugin manager. To clear the stored key first, use "Remove key" in the panel, or delete `OPENKODO_API_KEY` in Settings → Models.

## License

MIT
