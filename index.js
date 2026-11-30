/**
 * Host half of the OpenKodo subscription bundle.
 *
 * Serves the subscription snapshot the browser strip renders, and is the only
 * place the OpenKodo API key is read. The key lives in the harness credential
 * store under `apiKeyEnv`, so the same reference the pi-ai provider route uses
 * also feeds this endpoint, and the secret never reaches the page.
 */
export const inject = ['webServer']

const DEFAULT_BASE = 'https://api.openkodo.dev'
const DEFAULT_ENV = 'OPENKODO_API_KEY'
const CACHE_MS = 15_000
const TIMEOUT_MS = 15_000
const KEY_PATTERN = /^ok_(live|test)_[A-Za-z0-9._-]{8,}$/

const micro = (value) => Number(value || 0) / 1_000_000

/** Per-model 5-hour windows, oldest-API-proof: unknown fields stay optional. */
function modelWindows(raw) {
  const rows = Array.isArray(raw?.model_windows) ? raw.model_windows : []
  const windows = []
  for (const row of rows) {
    if (!row || typeof row.model !== 'string' || !row.model) continue
    windows.push({ model: row.model, used: Number(row.used ?? 0), limit: Number(row.limit ?? 0) })
  }
  const busiest = raw?.model_window
  if (busiest && typeof busiest.model === 'string' && !windows.some((row) => row.model === busiest.model)) {
    windows.push({ model: busiest.model, used: Number(busiest.used ?? 0), limit: Number(busiest.limit ?? 0) })
  }
  return windows
}

/**
 * `model` is the provider model id the page is currently running. The raw payload
 * is cached once; picking the row here keeps one upstream call for every model.
 */
function shape(raw, base, model) {
  const remaining = micro(raw.credits_remaining_micros)
  const included = micro(raw.credits_included_micros)
  const spend5h = micro(raw.cost_5h_micros)
  const cap5h = micro(raw.credits_per_5h_micros)
  const spend7d = micro(raw.cost_7d_micros)
  const cap7d = micro(raw.credits_per_7d_micros)
  const windows = modelWindows(raw)
  const wanted = typeof model === 'string' ? model.trim() : ''
  const busiest = raw?.model_window?.model
    ? windows.find((row) => row.model.toLowerCase() === String(raw.model_window.model).toLowerCase()) ?? null
    : null
  const current = wanted
    ? windows.find((row) => row.model.toLowerCase() === wanted.toLowerCase()) ?? null
    : busiest ?? windows[0] ?? null
  return {
    model: wanted || current?.model || null,
    modelWindow:
      current === null
        ? null
        : { ...current, ratio: current.limit > 0 ? Math.max(0, Math.min(1, current.used / current.limit)) : null },
    modelWindows: windows,
    configured: true,
    plan: raw.plan ?? null,
    planCode: raw.plan_code ?? null,
    email: raw.email ?? null,
    credits: {
      remaining,
      included,
      spent: Math.max(0, included - remaining),
      ratio: included > 0 ? Math.max(0, Math.min(1, remaining / included)) : null,
    },
    window5h: {
      used: spend5h,
      limit: cap5h,
      ratio: cap5h > 0 ? Math.max(0, Math.min(1, spend5h / cap5h)) : null,
      oldest: raw.oldest_5h ?? null,
    },
    window7d: {
      used: spend7d,
      limit: cap7d,
      ratio: cap7d > 0 ? Math.max(0, Math.min(1, spend7d / cap7d)) : null,
      oldest: raw.oldest_7d ?? null,
    },
    requests: {
      used: Number(raw.requests_5h ?? current?.used ?? 0),
      limit: Number(raw.requests_limit_5h ?? current?.limit ?? 0),
      model: current?.model ?? null,
    },
    periodEnd: raw.period_end ?? null,
    totals: {
      requests: Number(raw.usage?.requests ?? 0),
      inputTokens: Number(raw.usage?.input_tokens ?? 0),
      outputTokens: Number(raw.usage?.output_tokens ?? 0),
      cost: micro(raw.usage?.cost_micros),
    },
    base,
    fetchedAt: new Date().toISOString(),
  }
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

export function apply(ctx, config = {}) {
  const base = String(config.baseUrl || DEFAULT_BASE).replace(/\/+$/, '')
  const envName = String(config.apiKeyEnv || DEFAULT_ENV)
  let cache = null
  let inflight = null

  const credentialStore = () => {
    try {
      return ctx.get('credentials')
    } catch {
      return undefined
    }
  }

  async function resolveKey() {
    const inline = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
    if (inline) return inline
    const store = credentialStore()
    if (store && typeof store.resolve === 'function') {
      try {
        const hit = await store.resolve(envName)
        const value = typeof hit === 'string' ? hit : hit?.value
        if (value && String(value).trim()) return String(value).trim()
      } catch {
        // Fall through to the launch environment.
      }
    }
    const ambient = process.env[envName]
    return ambient && ambient.trim() ? ambient.trim() : null
  }

  async function requestUsage(key) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(`${base}/api/plugin/usage`, {
        headers: { accept: 'application/json', authorization: `Bearer ${key}` },
        signal: controller.signal,
      })
      const text = await res.text()
      let body = null
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        body = null
      }
      if (!res.ok) {
        const error = new Error(body?.error?.message || `OpenKodo usage failed (${res.status})`)
        error.status = res.status
        error.code = body?.error?.code ?? null
        throw error
      }
      if (!body || typeof body !== 'object') throw new Error('OpenKodo usage returned an empty response')
      return body
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * The cache holds the raw payload, not the shaped snapshot: the page asks for a
   * different model whenever the session switches, and that must not cost another
   * upstream call (the usage API allows 60 requests per minute).
   */
  async function snapshot(force, model) {
    if (!force && cache && Date.now() - cache.at < CACHE_MS) return shape(cache.raw, base, model)
    if (inflight === null) {
      inflight = (async () => {
        let key = null
        try {
          key = await resolveKey()
          if (!key) return { ok: false, value: { configured: false, apiKeyEnv: envName, base } }
          const raw = await requestUsage(key)
          cache = { at: Date.now(), raw }
          return { ok: true, raw }
        } catch (error) {
          return {
            ok: false,
            value: {
              configured: Boolean(key),
              apiKeyEnv: envName,
              base,
              error: String(error?.message || error),
              status: error?.status ?? null,
              code: error?.code ?? null,
            },
          }
        } finally {
          inflight = null
        }
      })()
    }
    const loaded = await inflight
    return loaded.ok ? shape(loaded.raw, base, model) : loaded.value
  }

  async function saveKey(key) {
    const trimmed = String(key || '').trim()
    if (!KEY_PATTERN.test(trimmed)) {
      const error = new Error('Key 应以 ok_live_ 开头')
      error.status = 400
      throw error
    }
    await requestUsage(trimmed)
    const store = credentialStore()
    if (!store || typeof store.set !== 'function') {
      const error = new Error('凭证存储不可用，请改用环境变量 ' + envName)
      error.status = 501
      throw error
    }
    await store.set(envName, trimmed)
    cache = null
    return trimmed
  }

  async function clearKey() {
    const store = credentialStore()
    if (store && typeof store.unset === 'function') await store.unset(envName)
    cache = null
  }

  const usageRoute = {
    kind: 'exact',
    path: '/openkodo/usage',
    resource: async (request) => {
      const url = new URL(request.url, 'http://localhost')
      return jsonResponse(await snapshot(url.searchParams.get('refresh') === '1', url.searchParams.get('model')))
    },
  }

  const keyRoute = {
    kind: 'exact',
    path: '/openkodo/key',
    handler: async (req, res) => {
      const send = (status, body) => {
        res.statusCode = status
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify(body))
      }
      try {
        if (req.method === 'DELETE') {
          await clearKey()
          send(200, await snapshot(true))
          return
        }
        if (req.method !== 'POST') {
          send(405, { error: 'method not allowed' })
          return
        }
        const chunks = []
        for await (const chunk of req) {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
          if (chunks.reduce((n, c) => n + c.length, 0) > 4096) throw Object.assign(new Error('请求体过大'), { status: 413 })
        }
        const raw = Buffer.concat(chunks).toString('utf8')
        let payload = null
        try {
          payload = raw ? JSON.parse(raw) : null
        } catch {
          throw Object.assign(new Error('请求体不是 JSON'), { status: 400 })
        }
        await saveKey(payload?.key)
        send(200, await snapshot(true))
      } catch (error) {
        send(error?.status ?? 500, { error: String(error?.message || error) })
      }
    },
  }

  ctx.effect(() => {
    const offUsage = ctx.webServer.register(usageRoute)
    const offKey = ctx.webServer.register(keyRoute)
    return () => {
      offUsage()
      offKey()
    }
  }, 'openkodo: usage endpoints')
}
