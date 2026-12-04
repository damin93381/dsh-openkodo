/**
 * Client half of the OpenKodo subscription bundle.
 *
 * Renders a bottom-left usage pill into the root `shell.bottom` strip and a
 * detail popover above it. All subscription data comes from the host route
 * `/openkodo/usage`; the API key never enters this bundle.
 *
 * Plain JavaScript on purpose: client bundles are loaded as-is, so the whole
 * tree is written with React.createElement.
 */

const NS = 'dsh-openkodo'

/** React is handed to the factory; the components below close over it. */
let React = null
let h = null

const CSS = `
.ok-side, .ok-card {
  --ok-surface: rgba(19, 19, 24, .97);
  --ok-soft: rgba(255, 255, 255, .07);
  --ok-hover: rgba(255, 255, 255, .12);
  --ok-line: rgba(255, 255, 255, .14);
  --ok-line-strong: rgba(255, 255, 255, .24);
  --ok-fg: #f4f4f5;
  --ok-fg-soft: rgba(244, 244, 245, .74);
  --ok-fg-faint: rgba(244, 244, 245, .52);
  --ok-accent: #4f7cff;
  --ok-danger: #f87171;
  color: var(--ok-fg-soft);
  font: 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", var(--dsw-font-sans, sans-serif); }
.ok-side { box-sizing: border-box; width: 100%; padding: 2px 10px 6px; }
.ok-side-mini { display: flex; justify-content: center; padding: 2px 0 4px; }
.ok-fixed { display: block; width: 100%; box-sizing: border-box; margin: 0 -8px; padding: 4px 8px 6px; border: 0; border-radius: 10px; background: transparent; color: var(--ok-fg); font: inherit; text-align: left; cursor: pointer; }
.ok-fixed:hover { background: rgba(255, 255, 255, .07); }
.ok-fixed:focus-visible { outline: 2px solid var(--ok-accent); outline-offset: 1px; }
.ok-fx-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ok-fx-name { font-weight: 600; color: var(--ok-fg); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ok-fx-head .ok-caret { margin-left: auto; }
.ok-fx-row { display: flex; align-items: baseline; gap: 8px; margin-top: 6px; min-width: 0; }
.ok-fx-label { flex: 1 1 auto; min-width: 0; color: var(--ok-fg-faint); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ok-fx-amount { flex: none; color: var(--ok-fg-soft); font-variant-numeric: tabular-nums; }
.ok-fx-bar { display: block; height: 3px; margin-top: 4px; border-radius: 999px; background: rgba(255, 255, 255, .12); overflow: hidden; }
.ok-fx-bar > i { display: block; height: 100%; border-radius: inherit; background: var(--ok-tone, #a1a1aa); }
.ok-fx-msg { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: var(--ok-fg-faint); }
.ok-fx-sub { display: block; margin-top: 2px; color: var(--ok-fg-faint); font-size: 10.5px; line-height: 14px;
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ok-fx-row + .ok-fx-sub { margin-top: 0; }
.ok-pill.mini { width: 30px; height: 30px; padding: 0; gap: 0; justify-content: center; }
.ok-pill.mini .ok-dot { width: 9px; height: 9px; }
.ok-pill { position: relative; display: inline-flex; align-items: center; gap: 8px; max-width: 100%;
  padding: 4px 10px 4px 8px; border-radius: 999px; cursor: pointer; user-select: none;
  border: 1px solid var(--ok-line); background: rgba(23, 23, 28, .68);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  transition: background .15s ease, border-color .15s ease; }
.ok-pill::after { content: ''; position: absolute; inset: -7px -10px; border-radius: 999px; }
.ok-pill:hover { background: rgba(34, 34, 41, .84); border-color: var(--ok-line-strong); }
.ok-pill:focus-visible { outline: 2px solid var(--ok-accent); outline-offset: 2px; }
.ok-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--ok-tone, #9ca3af);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ok-tone, #9ca3af) 22%, transparent); }
.ok-name { font-weight: 600; color: var(--ok-fg); letter-spacing: .01em; }
.ok-plan { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em;
  padding: 1px 5px; border-radius: 5px; color: var(--ok-tone, #a1a1aa);
  background: color-mix(in srgb, var(--ok-tone, #a1a1aa) 18%, transparent); }
.ok-muted { color: var(--ok-fg-faint); }
.ok-sep { width: 1px; height: 12px; background: var(--ok-line); flex: none; }
.ok-money { font-variant-numeric: tabular-nums; color: var(--ok-fg); font-weight: 600; }
.ok-bar { position: relative; width: 46px; height: 4px; border-radius: 999px; overflow: hidden; flex: none;
  background: rgba(255, 255, 255, .16); }
.ok-bar > i { position: absolute; inset: 0 auto 0 0; display: block; border-radius: inherit; background: var(--ok-tone, #a1a1aa); }
.ok-caret { transition: transform .15s ease; opacity: .6; flex: none; }
.ok-caret[data-open="1"] { transform: rotate(180deg); }
.ok-track { width: 100%; height: 5px; border-radius: 999px; overflow: hidden;
  background: rgba(255, 255, 255, .16); }
.ok-track > i { display: block; height: 100%; border-radius: inherit; background: var(--ok-tone, #a1a1aa); }
.ok-pop { position: fixed; z-index: 60; width: 328px; max-width: calc(100vw - 24px);
  max-height: calc(100vh - 24px); overflow: auto; border-radius: 14px; text-align: left;
  background: var(--ok-surface); border: 1px solid var(--ok-line);
  -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
  box-shadow: 0 16px 40px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3);
  color: var(--ok-fg-soft); }
.ok-head { display: flex; align-items: center; gap: 8px; padding: 12px 14px 10px;
  border-bottom: 1px solid var(--ok-line); }
.ok-head .ok-name { font-size: 13px; }
.ok-head .ok-email { margin-left: auto; font-size: 11px; }
.ok-body { padding: 10px 14px 12px; display: grid; gap: 12px; }
.ok-row { display: grid; gap: 5px; }
.ok-row-top { display: flex; align-items: baseline; gap: 6px; font-size: 11.5px; }
.ok-row-top b { color: var(--ok-fg); font-variant-numeric: tabular-nums; }
.ok-row-top .ok-right { margin-left: auto; }
.ok-hint { font-size: 10.5px; color: var(--ok-fg-faint); }
.ok-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; font-size: 11px; }
.ok-grid b { color: var(--ok-fg); font-variant-numeric: tabular-nums; }
.ok-key { display: grid; gap: 6px; padding-top: 10px; border-top: 1px dashed var(--ok-line); }
.ok-input { width: 100%; box-sizing: border-box; padding: 6px 8px; font-size: 11.5px; border-radius: 8px;
  color: var(--ok-fg); background: rgba(255, 255, 255, .07);
  border: 1px solid rgba(255, 255, 255, .18);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ok-input::placeholder { color: rgba(244, 244, 245, .38); }
.ok-input:focus { outline: 2px solid color-mix(in srgb, var(--ok-accent) 60%, transparent); outline-offset: 1px; }
.ok-actions { display: flex; gap: 8px; align-items: center; }
.ok-btn { appearance: none; border: 1px solid transparent; cursor: pointer;
  padding: 4px 10px; border-radius: 7px; font-size: 11px; font-weight: 600;
  color: var(--ok-fg-soft); background: var(--ok-soft); transition: background .15s ease; }
.ok-btn:hover { background: var(--ok-hover); }
.ok-btn.primary { color: #fff; background: var(--ok-accent); }
.ok-btn.primary:hover { filter: brightness(1.08); }
.ok-btn:disabled { opacity: .45; cursor: default; }
.ok-error { font-size: 11px; color: var(--ok-danger); }
.ok-foot { display: flex; align-items: center; gap: 8px; padding: 8px 14px; font-size: 10.5px;
  color: var(--ok-fg-faint); border-top: 1px solid var(--ok-line);
  background: rgba(255, 255, 255, .03); }
.ok-link { color: inherit; text-decoration: none; border: 0; border-bottom: 1px dotted currentColor;
  cursor: pointer; background: none; padding: 0; font: inherit; }
.ok-foot .ok-link:first-of-type { margin-left: auto; }
.ok-spin { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid currentColor; border-top-color: transparent; animation: ok-rot .8s linear infinite; }
.ok-card { box-sizing: border-box; width: 100%; max-width: 620px; overflow: hidden; text-align: left;
  border: 1px solid var(--ok-line); border-radius: 12px; background: var(--ok-surface);
  -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
.ok-card .ok-head { padding: 10px 12px 8px; }
.ok-card .ok-body { padding: 8px 12px 10px; }
.ok-card .ok-foot { padding: 7px 12px; }
.ok-summary { display: inline-block; font-size: 12px; color: var(--ok-fg-faint); }
.ok-summary b { color: var(--ok-fg-soft); font-weight: 600; font-variant-numeric: tabular-nums; }
@keyframes ok-rot { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ok-spin { animation-duration: 2.4s; } .ok-pill, .ok-caret, .ok-btn { transition: none; } }
`

const DICT = {
  zh: {
    brand: 'OpenKodo',
    loading: '读取中',
    unconfigured: '未配置密钥',
    error: '连接失败',
    plan: '套餐',
    credits: '本期额度',
    remaining: '剩余',
    spent: '已用',
    window5h: '5 小时窗口',
    window7d: '7 天窗口',
    resetsIn: '重置',
    requests: '请求数',
    periodEnd: '周期结束',
    tokens: 'Token',
    refresh: '刷新',
    refreshing: '刷新中',
    settings: 'OpenKodo 官网',
    keyLabel: 'OpenKodo API Key',
    keyPlaceholder: 'ok_live_...',
    save: '保存',
    saving: '校验中',
    clear: '移除密钥',
    keyHint: '密钥只保存在本机凭证库，浏览器界面不会读取它。',
    invalidKey: 'Key 应以 ok_live_ 开头',
    noData: '暂无数据',
    model: '模型',
    settingsTitle: 'OpenKodo 用量',
    shortCredits: '额度',
    short5h: '5 小时',
    short7d: '7 天',
    shortModel: '模型',
    modelWindow: '模型 5 小时请求上限',
    modelEmpty: '该模型 5 小时内无用量',
    syncModels: '同步模型',
    syncHint: '从 OpenKodo 拉取订阅当前可用的模型，写入模型列表',
    syncing: '同步中',
    syncDone: '已同步',
    syncUnchanged: '模型列表已是最新',
    syncAdded: '新增',
    syncRemoved: '移除',
    syncUpdated: '更新',
    syncFailed: '同步失败',
    syncNeedsRestart: '需要重启应用后再同步',
    tapHint: '点击查看详情',
    addKeyHint: '点击填写密钥',
    errorHint: '点击查看原因',
  },
  en: {
    brand: 'OpenKodo',
    loading: 'Loading',
    unconfigured: 'No API key',
    error: 'Unreachable',
    plan: 'Plan',
    credits: 'Credits this period',
    remaining: 'remaining',
    spent: 'spent',
    window5h: '5-hour window',
    window7d: '7-day window',
    resetsIn: 'resets',
    requests: 'Requests',
    periodEnd: 'Period ends',
    tokens: 'Tokens',
    refresh: 'Refresh',
    refreshing: 'Refreshing',
    settings: 'OpenKodo site',
    keyLabel: 'OpenKodo API Key',
    keyPlaceholder: 'ok_live_...',
    save: 'Save',
    saving: 'Checking',
    clear: 'Remove key',
    keyHint: 'The key is stored in the local credential store; this page never reads it.',
    invalidKey: 'The key must start with ok_live_',
    noData: 'No data',
    model: 'Model',
    settingsTitle: 'OpenKodo usage',
    shortCredits: 'Credits',
    short5h: '5-hour',
    short7d: '7-day',
    shortModel: 'Model',
    modelWindow: 'Model 5-hour request cap',
    modelEmpty: 'No usage for this model in the window',
    syncModels: 'Sync models',
    syncHint: 'Fetch the models this subscription can use and write them into the model list',
    syncing: 'Syncing',
    syncDone: 'Synced',
    syncUnchanged: 'the model list is up to date',
    syncAdded: 'added',
    syncRemoved: 'removed',
    syncUpdated: 'updated',
    syncFailed: 'Sync failed',
    syncNeedsRestart: 'Restart the app to sync models',
    tapHint: 'Click for details',
    addKeyHint: 'Click to add a key',
    errorHint: 'Click to see why',
  },
}

/** Money arrives from the host in whole USD. */
const money = (value) => {
  const n = Number(value)
  if (!Number.isFinite(n)) return '$0.00'
  if (Math.abs(n) >= 1000) return `$${(n / 1000).toFixed(1)}k`
  if (n > 0 && n < 0.01) return '<$0.01'
  return `$${n.toFixed(2)}`
}

const compact = (value) => {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k`
  return String(Math.round(n))
}

const percent = (value) => (Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0)

const timeOf = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

const dateTime = (d) =>
  d ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''
const dateOnly = (d) =>
  d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''

/** The 5-hour window resets five hours after its oldest charge; the 7-day one after seven days. */
const windowReset = (oldest, ms) => {
  const at = timeOf(oldest)
  return at ? new Date(at.getTime() + ms) : null
}

/** Green while comfortable, amber when tight, red when nearly spent. */
function tone(data) {
  if (!data || data.error) return '#dc2626'
  if (!data.configured) return '#9ca3af'
  /** Credits carry a remaining fraction; both spend windows carry a used one. */
  const remaining = []
  if (data.credits && data.credits.ratio !== null && data.credits.ratio !== undefined) remaining.push(data.credits.ratio)
  for (const window of [data.window5h, data.window7d]) {
    if (window && window.ratio !== null && window.ratio !== undefined) remaining.push(1 - window.ratio)
  }
  const tightest = remaining.length ? Math.min(...remaining) : 1
  if (tightest <= 0.1) return '#dc2626'
  if (tightest <= 0.3) return '#f59e0b'
  return '#10b981'
}

function Bar(props) {
  const width = props.ratio === null || props.ratio === undefined ? 0 : Math.max(0, Math.min(100, props.ratio * 100))
  return h('div', { className: 'ok-track' }, h('i', { style: { width: `${width}%`, background: props.tone } }))
}

function UsagePill(props) {
  const { data, open, onToggle, t, pillRef, variant = 'side' } = props
  const mini = variant === 'mini'
  const side = variant === 'side'
  const color = tone(data)
  const state = !data ? 'loading' : data.error ? 'error' : !data.configured ? 'unconfigured' : 'ready'
  const credit = data && data.credits
  const w5 = data && data.window5h
  const label =
    state === 'ready'
      ? money(credit.remaining)
      : state === 'loading'
        ? t('loading')
        : state === 'error'
          ? t('error')
          : t('unconfigured')

  const children = [h('span', { key: 'dot', className: 'ok-dot' })]
  if (!mini) {
    children.push(h('span', { key: 'name', className: 'ok-name' }, t('brand')))
    if (state === 'ready' && data.plan) children.push(h('span', { key: 'plan', className: 'ok-plan' }, String(data.plan)))
    if (!side) children.push(h('span', { key: 'sep', className: 'ok-sep' }))
    if (state === 'loading') children.push(h('span', { key: 'spin', className: 'ok-spin' }))
    children.push(h('span', { key: 'money', className: 'ok-money' }, label))
  }
  if (!mini && state === 'ready' && credit && credit.ratio !== null && credit.ratio !== undefined) {
    children.push(
      h(
        'span',
        { key: 'bar', className: 'ok-bar', title: `${percent(credit.ratio)}% ${t('remaining')}` },
        h('i', { style: { width: `${percent(credit.ratio)}%` } }),
      ),
    )
    if (w5 && w5.ratio !== null) {
      children.push(h('span', { key: 'w5', className: 'ok-muted' }, side ? `${percent(w5.ratio)}%` : `${percent(w5.ratio)}%·5h`))
    }
  }
  if (!mini) children.push(
    h(
      'svg',
      {
        key: 'caret',
        className: 'ok-caret',
        'data-open': open ? '1' : '0',
        width: 9,
        height: 9,
        viewBox: '0 0 10 10',
        'aria-hidden': 'true',
      },
      h('path', {
        d: 'M2 6.5 5 3.5l3 3',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
    ),
  )

  return h(
    'div',
    {
      ref: pillRef,
      className: `ok-pill${side ? ' side' : ''}${mini ? ' mini' : ''}`,
      role: 'button',
      tabIndex: 0,
      title: `${t('brand')} · ${label}`,
      'aria-expanded': open ? 'true' : 'false',
      'aria-label': `${t('brand')} ${label}`,
      onClick: onToggle,
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onToggle()
        }
      },
      style: { '--ok-tone': color },
    },
    children,
  )
}

/**
 * Which model the session in the main view is running.
 *
 * The renderer keeps that in the session's `modelSelection` projection: `next` is
 * what the next step will use, `lastUsed` what the previous request used. Both are
 * null until a model has been chosen, hence the fallback chain.
 */
/** `next` wins: it is what the coming step will use, `lastUsed` is the fallback. */
function pick(projection) {
  if (!projection) return null
  const chosen = projection.next || projection.lastUsed
  return chosen && chosen.model ? chosen : null
}

function useCurrentModel(appCtx) {
  const [selection, setSelection] = React.useState(null)

  React.useEffect(() => {
    const sessions = appCtx && appCtx.sessions
    if (!sessions || !sessions.list || typeof sessions.list.subscribe !== 'function') return undefined
    let stopProjection = null
    let boundId

    const read = () => {
      if (boundId === undefined || boundId === null) return
      let binding = null
      try {
        binding = typeof sessions.binding === 'function' ? sessions.binding(boundId) : null
      } catch {
        binding = null
      }
      const store = binding && binding.session ? binding.session.projections.faceOf('modelSelection') : null
      const snapshot = store && typeof store.getSnapshot === 'function' ? store.getSnapshot() : null
      setSelection(pick(snapshot))
    }

    const sync = () => {
      const state = sessions.list.getSnapshot()
      const rows = Object.values((state && state.byId) || {})
      const current = rows.find((row) => ((row && row.retainedBy && row.retainedBy.mainView) || 0) > 0)
      const id = current ? current.id : null
      if (id === boundId) return
      boundId = id
      if (stopProjection) {
        stopProjection()
        stopProjection = null
      }
      if (id === null) {
        setSelection(null)
        return
      }
      let binding = null
      try {
        binding = typeof sessions.binding === 'function' ? sessions.binding(id) : null
      } catch {
        binding = null
      }
      const store = binding && binding.session ? binding.session.projections.faceOf('modelSelection') : null
      if (store && typeof store.subscribe === 'function') stopProjection = store.subscribe(read)
      read()
    }

    const stopList = sessions.list.subscribe(sync)
    sync()
    return () => {
      stopList()
      if (stopProjection) stopProjection()
    }
  }, [appCtx])

  return selection
}

/**
 * A permanently expanded quota block, modelled on the clinebot sidebar footer:
 * three labelled rows with thin consumption bars, no collapsing pill.
 */
function FixedBlock(props) {
  const { data, open, onToggle, t, blockRef, activeModel } = props
  const color = tone(data)
  const state = !data ? 'loading' : data.error ? 'error' : !data.configured ? 'unconfigured' : 'ready'
  const credit = data && data.credits
  const children = []

  const row = (key, label, amount, ratio) => {
    const raw = Number(ratio)
    const width = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw * 100)) : 0
    return [
      h(
        'div',
        { key: `${key}-row`, className: 'ok-fx-row' },
        h('span', { className: 'ok-fx-label' }, label),
        h('span', { className: 'ok-fx-amount' }, amount),
      ),
      h('span', { key: `${key}-bar`, className: 'ok-fx-bar' }, h('i', { style: { width: `${width}%` } })),
    ]
  }

  if (state === 'ready') {
    /** The window of the model this session is running, above the plan-wide rows. */
    if (activeModel) {
      const window = data.modelWindow
      const limit = Number(window && window.limit) || 0
      const raw = window && Number(window.ratio)
      const width = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw * 100)) : 0
      children.push(
        h(
          'div',
          { key: 'model-row', className: 'ok-fx-row' },
          h('span', { className: 'ok-fx-label' }, t('shortModel')),
          h(
            'span',
            { className: 'ok-fx-amount' },
            limit > 0 ? `${compact(window.used)} / ${compact(limit)}` : `${compact(window ? window.used : 0)} / \u2014`,
          ),
        ),
        h('span', { key: 'model-id', className: 'ok-fx-sub', title: `${activeModel} \u00b7 ${t('modelWindow')}` }, activeModel),
        limit > 0 ? h('span', { key: 'model-bar', className: 'ok-fx-bar' }, h('i', { style: { width: `${width}%` } })) : null,
      )
    }
    if (credit) {
      // Fill represents what is left, matching the percentage in the pill and the details panel.
      children.push(...row('credits', t('shortCredits'), `${money(credit.remaining)} / ${money(credit.included)}`, credit.ratio))
    }
    for (const [key, window] of [['w5', data.window5h], ['w7', data.window7d]]) {
      if (!window || !(Number(window.limit) > 0)) continue
      const label = key === 'w5' ? t('short5h') : t('short7d')
      children.push(...row(key, label, `${money(window.used)} / ${money(window.limit)}`, window.ratio))
    }
    if (!children.length) children.push(h('span', { key: 'none', className: 'ok-fx-msg' }, t('noData')))
  } else {
    children.push(
      h(
        'span',
        { key: 'msg', className: 'ok-fx-msg' },
        state === 'loading' ? h('span', { className: 'ok-spin' }) : null,
        state === 'loading' ? t('loading') : state === 'error' ? t('error') : t('unconfigured'),
      ),
      state === 'loading'
        ? null
        : h('span', { key: 'hint', className: 'ok-fx-msg' }, state === 'error' ? t('errorHint') : t('addKeyHint')),
    )
  }

  return h(
    'div',
    {
      ref: blockRef,
      className: 'ok-fixed',
      role: 'button',
      tabIndex: 0,
      'aria-expanded': open ? 'true' : 'false',
      title: `${t('brand')} · ${t('tapHint')}`,
      onClick: onToggle,
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onToggle()
        }
      },
      style: { '--ok-tone': color },
    },
    h(
      'div',
      { className: 'ok-fx-head' },
      h('span', { className: 'ok-dot' }),
      h('span', { className: 'ok-fx-name' }, t('brand')),
      state === 'ready' && data.plan ? h('span', { className: 'ok-plan' }, String(data.plan)) : null,
      h(
        'svg',
        { className: 'ok-caret', 'data-open': open ? '1' : '0', width: 9, height: 9, viewBox: '0 0 10 10', 'aria-hidden': 'true' },
        h('path', {
          d: 'M2 6.5 5 3.5l3 3',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ),
    ),
    children,
  )
}

function KeyForm(props) {
  const { t, onDone } = props
  const [value, setValue] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (!/^ok_(live|test)_/.test(value.trim())) {
      setError(t('invalidKey'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/openkodo/key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: value.trim() }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error((body && body.error) || `HTTP ${res.status}`)
      setValue('')
      onDone(body)
    } catch (cause) {
      setError(String((cause && cause.message) || cause))
    } finally {
      setBusy(false)
    }
  }

  return h(
    'form',
    { className: 'ok-key', onSubmit: submit },
    h('label', { className: 'ok-hint', htmlFor: 'ok-key-input' }, t('keyLabel')),
    h('input', {
      id: 'ok-key-input',
      className: 'ok-input',
      type: 'password',
      autoComplete: 'off',
      spellCheck: false,
      placeholder: t('keyPlaceholder'),
      value,
      disabled: busy,
      onChange: (event) => setValue(event.target.value),
    }),
    h(
      'div',
      { className: 'ok-actions' },
      h('button', { className: 'ok-btn primary', type: 'submit', disabled: busy || value.trim().length === 0 }, busy ? t('saving') : t('save')),
      error ? h('span', { className: 'ok-error' }, error) : h('span', { className: 'ok-hint' }, t('keyHint')),
    ),
  )
}

/**
 * Usage rows shared by the bottom-left popover and the Settings card: either the
 * key form (while unconfigured) or credits plus both spend windows.
 */
function UsageRows(props) {
  const { data, t, onData, activeModel } = props
  const [busy, setBusy] = React.useState(false)
  const [syncing, setSyncing] = React.useState(false)
  const [note, setNote] = React.useState(null)
  const color = tone(data)
  const credit = data && data.credits
  const w5 = data && data.window5h
  const w7 = data && data.window7d
  const reset5 = w5 ? windowReset(w5.oldest, 5 * 3600 * 1000) : null
  const reset7 = w7 ? windowReset(w7.oldest, 7 * 24 * 3600 * 1000) : null
  const periodEnd = timeOf(data && data.periodEnd)

  const reload = async () => {
    setBusy(true)
    try {
      const query = activeModel ? `?refresh=1&model=${encodeURIComponent(activeModel)}` : '?refresh=1'
      const res = await fetch(`/openkodo/usage${query}`)
      onData(await res.json())
    } catch {
      /* keep the last snapshot */
    } finally {
      setBusy(false)
    }
  }

  const removeKey = async () => {
    setBusy(true)
    try {
      const res = await fetch('/openkodo/key', { method: 'DELETE' })
      onData(await res.json())
    } catch {
      /* ignore */
    } finally {
      setBusy(false)
    }
  }

  /**
   * Writes the live subscription catalog into the provider config, so a model the
   * plan gained (or lost) shows up without editing the plugin by hand.
   */
  const syncModels = async () => {
    setSyncing(true)
    setNote(null)
    try {
      const res = await fetch('/openkodo/models', { method: 'POST' })
      const body = await res.json().catch(() => null)
      // An older host has no such route, and its fallback answers 404/405 with no JSON.
      if (res.status === 404 || res.status === 405 || (!body && res.status >= 400)) {
        setNote({ info: t('syncNeedsRestart') })
      } else if (!res.ok || body.error) {
        setNote({ error: body.error || `HTTP ${res.status}` })
      } else {
        setNote({ total: body.total, added: body.added.length, removed: body.removed.length, updated: body.updated.length })
      }
    } catch {
      setNote({ error: t('syncFailed') })
    } finally {
      setSyncing(false)
    }
  }

  const noteText = (value) => {
    if (!value) return ''
    if (value.info) return value.info
    if (value.error) return String(value.error).includes(t('syncFailed')) ? value.error : `${t('syncFailed')} · ${value.error}`
    const parts = []
    if (value.added) parts.push(`${t('syncAdded')} ${value.added}`)
    if (value.removed) parts.push(`${t('syncRemoved')} ${value.removed}`)
    if (value.updated) parts.push(`${t('syncUpdated')} ${value.updated}`)
    return parts.length ? `${t('syncDone')} ${value.total} · ${parts.join(' · ')}` : `${t('syncDone')} ${value.total} · ${t('syncUnchanged')}`
  }

  if (!data || data.error || !data.configured) {
    return h(
      'div',
      { className: 'ok-body' },
      data && data.error ? h('div', { key: 'err', className: 'ok-error' }, data.error) : null,
      h(KeyForm, { key: 'form', t, onDone: onData }),
    )
  }

  const row = (key, title, valueNode, ratio, hint) =>
    h(
      'div',
      { key, className: 'ok-row' },
      h('div', { className: 'ok-row-top' }, h('span', null, title), h('span', { className: 'ok-right' }, valueNode)),
      h(Bar, { ratio, tone: color }),
      h('div', { className: 'ok-hint' }, hint || '\u00a0'),
    )

  const modelWindow = data.modelWindow || (activeModel ? { model: activeModel, used: 0, limit: 0, ratio: 0, empty: true } : null)
  const pair = (used, limit) =>
    limit > 0
      ? h('span', null, h('b', null, money(used)), ` / ${money(limit)}`)
      : h('span', null, h('b', null, money(used)), ' / \u2014')

  return h(
    'div',
    { className: 'ok-body' },
    modelWindow
      ? row(
          'modelWindow',
          t('modelWindow'),
          h(
            'span',
            null,
            h('b', null, compact(modelWindow.used)),
            modelWindow.empty || !(Number(modelWindow.limit) > 0) ? ' / \u2014' : ` / ${compact(modelWindow.limit)}`,
          ),
          modelWindow.ratio,
          modelWindow.empty
            ? `${modelWindow.model} · ${t('modelEmpty')}`
            : h(
                'span',
                { title: modelWindow.model, style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                modelWindow.model,
              ),
        )
      : null,
    row(
      'credits',
      t('credits'),
      h('span', null, h('b', null, money(credit.remaining)), ` ${t('remaining')} / ${money(credit.included)}`),
      credit.ratio,
      `${t('spent')} ${money(credit.spent)}${periodEnd ? ` · ${t('periodEnd')} ${dateOnly(periodEnd)}` : ''}`,
    ),
    row(
      'window5h',
      t('window5h'),
      pair(w5.used, Number(w5.limit) || 0),
      w5.ratio,
      reset5 ? `${t('resetsIn')} ${dateTime(reset5)}` : '',
    ),
    row(
      'window7d',
      t('window7d'),
      pair(w7.used, Number(w7.limit) || 0),
      w7.ratio,
      reset7 ? `${t('resetsIn')} ${dateTime(reset7)}` : '',
    ),
    h(
      'div',
      { key: 'grid', className: 'ok-grid' },
      h('span', null, t('requests')),
      h('span', null, h('b', null, compact(data.requests.used)), data.requests.limit ? ` / ${compact(data.requests.limit)}` : ''),
      h('span', null, t('tokens')),
      h('span', null, h('b', null, compact(data.totals.inputTokens)), ' in · ', h('b', null, compact(data.totals.outputTokens)), ' out'),
      data.requests.model ? h('span', null, t('model')) : null,
      data.requests.model
        ? h('span', { className: 'ok-muted', title: data.requests.model, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, data.requests.model)
        : null,
    ),
    h(
      'div',
      { key: 'actions', className: 'ok-actions' },
      h('button', { className: 'ok-btn', type: 'button', onClick: reload, disabled: busy }, busy ? t('refreshing') : t('refresh')),
      h(
        'button',
        { className: 'ok-btn', type: 'button', onClick: syncModels, disabled: busy || syncing, title: t('syncHint') },
        syncing ? t('syncing') : t('syncModels'),
      ),
      h('button', { className: 'ok-btn', type: 'button', onClick: removeKey, disabled: busy || syncing }, t('clear')),
    ),
    note ? h('div', { key: 'note', className: note.error ? 'ok-error' : 'ok-hint' }, noteText(note)) : null,
  )
}

function Panel(props) {
  const { data, onClose, onData, t, style, activeModel } = props
  const color = tone(data)

  const head = h(
    'div',
    { className: 'ok-head' },
    h('span', { className: 'ok-dot' }),
    h('span', { className: 'ok-name' }, t('brand')),
    data && data.plan ? h('span', { className: 'ok-plan' }, String(data.plan)) : null,
    data && data.email ? h('span', { className: 'ok-muted ok-email' }, data.email) : null,
  )

  const foot = h(
    'div',
    { className: 'ok-foot' },
    h('span', null, data && data.fetchedAt ? dateTime(timeOf(data.fetchedAt)) : t('noData')),
    h('a', { className: 'ok-link', href: 'https://openkodo.dev', target: '_blank', rel: 'noreferrer' }, t('settings')),
    h('button', { className: 'ok-link', type: 'button', onClick: onClose, 'aria-label': 'close' }, '\u00d7'),
  )

  return h(
    'div',
    {
      className: 'ok-pop',
      style: { '--ok-tone': color, ...(style || {}) },
      role: 'dialog',
      'aria-label': `${t('brand')} ${t('plan')}`,
    },
    head,
    h(UsageRows, { data, t, onData, activeModel }),
    foot,
  )
}

/**
 * Card for Settings → Plugins (`plugins.item` slot): the fallback entry point
 * when the bottom-left strip cannot be reached, and where the key lives for
 * people who never open the strip. Renders a one-line summary in list view.
 */
function SettingsCard(props) {
  const translate = typeof props.t === 'function' ? props.t : null
  const t = (key) => (translate ? translate(key) : null) || fallback(key)
  const [data, setData] = React.useState(null)
  const [failed, setFailed] = React.useState(false)

  const selection = useCurrentModel(props.appCtx)
  const activeModel = selection && selection.provider === 'openkodo' ? selection.model : null

  const load = React.useCallback(async () => {
    try {
      const query = activeModel ? `?model=${encodeURIComponent(activeModel)}` : ''
      const res = await fetch(`/openkodo/usage${query}`)
      setData(await res.json())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [activeModel])

  React.useEffect(() => {
    void load()
  }, [load])

  const state = failed && !data ? { configured: false, error: t('error') } : data
  const color = tone(state)

  if ((props.view || 'page') === 'summary') {
    if (!state) return h('span', { className: 'ok-summary' }, t('loading'))
    if (!state.configured) return h('span', { className: 'ok-summary' }, t('unconfigured'))
    return h(
      'span',
      { className: 'ok-summary' },
      h('b', null, money(state.credits.remaining)),
      ` ${t('remaining')} / ${money(state.credits.included)} · `,
      h('b', null, money(state.window5h.used)),
      ` / ${money(state.window5h.limit)} ${t('window5h')}`,
    )
  }

  const head = h(
    'div',
    { className: 'ok-head' },
    h('span', { className: 'ok-dot' }),
    h('span', { className: 'ok-name' }, t('brand')),
    state && state.plan ? h('span', { className: 'ok-plan' }, String(state.plan)) : null,
    state && state.email ? h('span', { className: 'ok-muted ok-email' }, state.email) : null,
  )

  const foot = h(
    'div',
    { className: 'ok-foot' },
    h('span', null, state && state.fetchedAt ? dateTime(timeOf(state.fetchedAt)) : t('noData')),
    h('a', { className: 'ok-link', href: 'https://openkodo.dev', target: '_blank', rel: 'noreferrer' }, t('settings')),
  )

  return h(
    'div',
    { className: 'ok-card', style: { '--ok-tone': color } },
    head,
    h(UsageRows, { data: state, t, onData: setData, activeModel }),
    foot,
  )
}

/** Wording used when the locale bundle for the active language is not loaded yet. */
const fallback = (key) => DICT.zh[key] ?? key

/**
 * The slot kit injects `t`, bound to the dictionaries this plugin registered
 * under `locale: NS`. Keep a dictionary fallback so the strip never renders raw
 * keys if the locale service is still warming up.
 */
function UsageStrip(props) {
  const [data, setData] = React.useState(null)
  const [open, setOpen] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [anchor, setAnchor] = React.useState(null)
  const pillRef = React.useRef(null)
  const rootRef = React.useRef(null)
  const t = typeof props.t === 'function' ? (key) => props.t(key) ?? fallback(key) : fallback

  /** Only models served by the OpenKodo route have a window in this subscription. */
  const selection = useCurrentModel(props.appCtx)
  const activeModel = selection && selection.provider === 'openkodo' ? selection.model : null

  const load = React.useCallback(async () => {
    try {
      const query = activeModel ? `?model=${encodeURIComponent(activeModel)}` : ''
      const res = await fetch(`/openkodo/usage${query}`)
      const body = await res.json()
      setData(body)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [activeModel])

  React.useEffect(() => {
    void load()
    const timer = setInterval(() => void load(), 60_000)
    return () => clearInterval(timer)
  }, [load])

  const close = React.useCallback(() => {
    setOpen(false)
    setAnchor(null)
  }, [])

  /**
   * The host's bottom strip clips its children (`overflow: auto` inside the
   * frame's `overflow: hidden`), so the popover is fixed-positioned from the
   * pill's viewport rect instead of being laid out above it.
   */
  const measure = React.useCallback(() => {
    const node = pillRef.current
    if (!node) return null
    const rect = node.getBoundingClientRect()
    const width = Math.min(328, window.innerWidth - 24)
    /** The collapsed rail is too narrow for a popover above the icon: open beside it. */
    if (rect.width < 64) {
      return {
        left: Math.max(12, Math.min(rect.right + 10, window.innerWidth - width - 12)),
        bottom: Math.max(12, window.innerHeight - rect.bottom),
      }
    }
    return {
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      bottom: Math.max(12, window.innerHeight - rect.top + 8),
    }
  }, [])

  const toggle = React.useCallback(() => {
    if (open) {
      close()
      return
    }
    const position = measure()
    if (!position) return
    setAnchor(position)
    setOpen(true)
  }, [open, close, measure])

  React.useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') close()
    }
    const onDown = (event) => {
      const root = rootRef.current
      if (root && root.contains(event.target)) return
      close()
    }
    const reposition = () => {
      const position = measure()
      if (position) setAnchor(position)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('resize', reposition)
    }
  }, [open, close, measure])

  const state = failed && !data ? { configured: false, error: 'network' } : data

  const wide = props.wide !== false
  return h(
    'div',
    { className: wide ? 'ok-side' : 'ok-side ok-side-mini', ref: rootRef, 'data-model': activeModel || '' },
    wide
      ? h(FixedBlock, { data: state, open, onToggle: toggle, t, blockRef: pillRef, activeModel })
      : h(UsagePill, { data: state, open, onToggle: toggle, t, pillRef, variant: 'mini' }),
    open && anchor
      ? h(Panel, {
          data: state,
          t,
          activeModel,
          style: { left: anchor.left, bottom: anchor.bottom },
          onClose: close,
          onData: setData,
        })
      : null,
  )
}

const inject = ['slots', 'locale', 'sessions']

function apply(ctx) {
  ctx.effect(() => {
    const element = document.createElement('style')
    element.dataset.plugin = NS
    element.textContent = CSS
    document.head.append(element)
    return () => element.remove()
  }, 'openkodo: styles')

  ctx.effect(() => ctx.locale.register(NS, DICT), 'openkodo: dictionaries')

  /**
   * Slot components only receive their slot props, so the plugin context is bound
   * in these thin wrappers: the usage strip needs `ctx.sessions` to read the model
   * the visible session is running.
   */
  const withCtx = (Component) => (props) => h(Component, { ...props, appCtx: ctx })

  /** `sidebar.footer.action` is the list slot rendered just above the account row. */
  ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register(
      { name: 'sidebar.footer.action', id: 'openkodo-usage', order: 10, locale: NS },
      withCtx(UsageStrip),
    ),
  )

  const bound = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null
  const translate = (key) => {
    const value = bound ? bound(key) : null
    return value && value !== key ? value : fallback(key)
  }
  ctx.slots.inject('plugins.item', () =>
    ctx.slots.register(
      { name: 'plugins.item', id: 'openkodo', order: 30, label: () => translate('settingsTitle'), locale: NS },
      withCtx(SettingsCard),
    ),
  )
}

window.__ModuleLoader__.load({
  id: 'dsh-openkodo',
  factory(require) {
    React = require('react')
    h = React.createElement
    const exports = {}
    exports.apply = apply
    exports.inject = inject
    exports.name = NS
    return exports
  },
})
