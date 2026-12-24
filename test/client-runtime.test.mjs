// test/client-runtime.test.mjs — load the generated browser bundle in jsdom + React 19,
// mount the real Settings tab and exercise the DSH config card end-to-end against a
// fake Host fetch. Static tests prove source shape; this proves the compiled client runs.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8')

const SNAPSHOT = {
  schemaVersion: 3,
  generatedAt: 1_800_000_000_000,
  sessions: [],
  timeline: [],
  stats: {
    totalSessions: 0,
    activeSessions: 0,
    waitingSessions: 0,
    totalSteps: 0,
    totalTokens: 0,
    today: { sessions: 0, turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, tokensToday: 0 }
  },
  activity: { buckets: [], totalSteps: 0, totalTools: 0, totalErrors: 0, totalTokens: 0 }
}

function configPayload() {
  return {
    available: true,
    reason: null,
    writable: true,
    profile: 'desktop',
    documentPath: '/home/u/.dsh/profiles/desktop/cordis.patch.yml',
    total: 2,
    editableCount: 1,
    forms: [
      {
        ns: 'ui-theme',
        name: '@deepseek-ai/dsh-client-ui-theme',
        revision: 4,
        editable: true,
        fields: [
          { key: 'preference', path: ['preference'], type: 'select', options: [{ value: 'light' }, { value: 'system' }, { value: 'dark' }], value: 'system', overridden: false },
          { key: 'fontSize', path: ['fontSize'], type: 'number', value: 14, min: 10, max: 22, step: 1, default: 14, overridden: false },
          { key: 'enabled', path: ['enabled'], type: 'boolean', value: true, overridden: false },
          { key: 'label', path: ['label'], type: 'string', value: 'default', overridden: false },
          { key: 'apiKey', path: ['apiKey'], type: 'secret', secretSet: true, overridden: false }
        ]
      }
    ],
    entries: [
      { id: 'ui-theme', name: '@deepseek-ai/dsh-client-ui-theme', phase: 'active', configurable: true },
      { id: 'llm-x', name: '@x/llm', phase: 'active', configurable: false, config: { endpoint: 'https://example.test', hiddenFields: ['apiKey'] } }
    ]
  }
}

let dom
let window
let document
let plugin
let React
let ReactDOM
let act
let calls
let configResponses
let savedPayloads
let nextSave
let mainComponent
let activeRoot
let activeContainer

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    async json() {
      return body
    }
  }
}

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

/** Visible text only (the inline <style> lives inside the root). */
function visibleText(container) {
  const clone = container.cloneNode(true)
  for (const style of clone.querySelectorAll('style')) style.remove()
  return clone.textContent || ''
}

/** Poll inside act until the predicate holds (bounded). */
async function waitFor(predicate, label = 'condition') {
  for (let i = 0; i < 60; i++) {
    if (predicate()) return
    await flush(1)
  }
  throw new Error('timed out waiting for ' + label)
}

function installFetch() {
  window.fetch = globalThis.fetch = async (url, init = {}) => {
    const href = String(url)
    calls.push({ url: href, method: init.method || 'GET' })
    if (href.includes('dsh-panorama/snapshot')) return jsonResponse(SNAPSHOT)
    if (href.includes('dsh-panorama/config')) {
      if ((init.method || 'GET') === 'GET') {
        const next = configResponses.length > 1 ? configResponses.shift() : configResponses[0]
        return jsonResponse(next())
      }
      savedPayloads.push(JSON.parse(init.body))
      if (nextSave) {
        const fn = nextSave
        nextSave = null
        return fn()
      }
      return jsonResponse({ ok: true, ns: 'ui-theme' })
    }
    throw new Error('unexpected fetch ' + href)
  }
}

before(async () => {
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://127.0.0.1:52887/', pretendToBeVisual: true })
  window = dom.window
  document = window.document
  const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  define('window', window)
  define('document', document)
  define('navigator', window.navigator)
  define('HTMLElement', window.HTMLElement)
  define('Event', window.Event)
  define('CustomEvent', window.CustomEvent)
  define('localStorage', window.localStorage)
  define('getComputedStyle', window.getComputedStyle.bind(window))
  define('requestAnimationFrame', (cb) => setTimeout(() => cb(Date.now()), 0))
  define('cancelAnimationFrame', (id) => clearTimeout(id))
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
  window.scrollTo = () => {}
  window.HTMLElement.prototype.scrollIntoView = () => {}
  calls = []
  savedPayloads = []
  configResponses = [configPayload]
  nextSave = null
  installFetch()
  React = await import('react')
  ReactDOM = await import('react-dom/client')
  act = React.act
  globalThis.IS_REACT_ACT_ENVIRONMENT = true

  let registered = null
  window.__ModuleLoader__ = {
    load(mod) {
      registered = mod
    }
  }
  new Function('window', 'document', 'navigator', 'fetch', 'localStorage', 'setTimeout', 'clearTimeout', 'AbortController', 'URL', clientSource)(
    window,
    document,
    window.navigator,
    window.fetch,
    window.localStorage,
    setTimeout,
    clearTimeout,
    AbortController,
    URL
  )
  assert.ok(registered, 'ModuleLoader received the module')
  assert.equal(registered.id, 'dsh-panorama')
  plugin = registered.factory((id) => {
    if (id === 'react') return React
    throw new Error('unexpected require ' + id)
  })
  assert.equal(plugin.inject.length, 3)
})

after(async () => {
  await act(async () => {})
  dom.window.close()
})

async function mountApp(hash = '#settings') {
  window.localStorage.clear()
  if (window.location.hash !== hash) window.location.hash = hash
  const registeredSlots = []
  let zhDict = null
  const t = (key, params) => {
    let s = zhDict && zhDict[key] ? zhDict[key] : key
    if (params) for (const [k, v] of Object.entries(params)) s = s.split('{' + k + '}').join(String(v))
    return s
  }
  const ctx = {
    slots: {
      inject(name, cb) {
        const reg = cb()
        return reg
      },
      register(meta, component) {
        registeredSlots.push({ meta, component })
        if (meta.name === 'main') mainComponent = component
        return () => {}
      }
    },
    layout: { selectPanel() {} },
    locale: {
      register(ns, dicts) {
        zhDict = dicts.zh
        return () => {}
      },
      bind() {
        return t
      }
    },
    effect(fn) {
      fn()
    },
    get() {
      return undefined
    }
  }
  await act(async () => {
    plugin.apply(ctx)
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = ReactDOM.createRoot(container)
  activeRoot = root
  activeContainer = container
  await act(async () => {
    root.render(React.createElement(mainComponent, {}))
  })
  return { container, root, registeredSlots }
}

async function unmountApp() {
  if (!activeRoot) return
  const r = activeRoot
  activeRoot = null
  await act(async () => {
    r.unmount()
  })
  if (activeContainer && activeContainer.parentNode) activeContainer.parentNode.removeChild(activeContainer)
  activeContainer = null
}

test('compiled client loads in a browser-like realm and registers its slots', async () => {
  await act(async () => {
    dom.window.localStorage.clear()
    dom.window.location.hash = '#settings'
  })
  try {
    const { registeredSlots } = await mountApp()
    const names = registeredSlots.map((s) => s.meta.name).sort()
    assert.deepEqual(names, ['conversation.session.panel.section', 'main', 'settings.section', 'settings.section.icon', 'sidebar.panellist'])
    await flush()
  } finally {
    await unmountApp()
  }
})

test('settings tab renders local preferences plus the DSH config card from the Host payload', async () => {
  try {
    const { container } = await mountApp()
    await flush()
    await waitFor(() => visibleText(container).includes('ui-theme'), 'config form')
    assert.match(visibleText(container), /DSH 配置/)
    assert.match(visibleText(container), /ui-theme/)
    assert.equal(container.querySelector('input[type="number"]').value, '14')
    const secret = container.querySelector('.dshpano-cfg-secret')
    assert.ok(secret, 'secret field rendered')
    assert.match(secret.textContent, /已配置/)
    assert.ok(!visibleText(container).includes('SECRET'), 'secret value never rendered')
    const all = container.querySelector('details.dshpano-cfg-all')
    assert.ok(all, 'all-entries details rendered')
    assert.match(visibleText(container), /只读摘要/)
  } finally {
    await unmountApp()
  }
})

test('editing fields stages a draft; saving posts {ns, expectedRevision, ops} with typed values', async () => {
  try {
    const { container } = await mountApp()
    await flush()
    await waitFor(() => container.querySelector('input[type="number"]'), 'number input')
    const numberInput = container.querySelector('input[type="number"]')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    await act(async () => {
      setter.call(numberInput, '18')
      numberInput.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
    const checkbox = container.querySelector('input[type="checkbox"]')
    await act(async () => {
      checkbox.click()
    })
    const select = container.querySelector('select')
    const selectSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    await act(async () => {
      selectSetter.call(select, 'dark')
      select.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === '保存到 DSH')
    assert.ok(save, 'save button rendered')
    assert.equal(save.disabled, false)
    savedPayloads.length = 0
    await act(async () => {
      save.click()
    })
    await flush()
    assert.equal(savedPayloads.length, 1)
    const payload = savedPayloads[0]
    assert.equal(payload.ns, 'ui-theme')
    assert.equal(payload.expectedRevision, 4)
    assert.equal(payload.ops.length, 3)
    const byPath = Object.fromEntries(payload.ops.map((op) => [op.path.join('.'), op.value]))
    assert.equal(byPath.fontSize, 18)
    assert.equal(byPath.enabled, false)
    assert.equal(byPath.preference, 'dark')
    assert.ok(visibleText(container).includes('已保存'), 'success message rendered')
  } finally {
    await unmountApp()
  }
})

test('invalid drafts block save, and a 409 conflict is shown without pretending to save', async () => {
  try {
    const { container } = await mountApp()
    await waitFor(() => container.querySelector('input[type="number"]'), 'number input')
    const numberInput = container.querySelector('input[type="number"]')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    await act(async () => {
      setter.call(numberInput, '999')
      numberInput.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === '保存到 DSH')
    assert.equal(save.disabled, true, 'out-of-range number blocks save')
    assert.ok(visibleText(container).includes('值无效'), 'invalid hint rendered')
    await act(async () => {
      setter.call(numberInput, '18')
      numberInput.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
    nextSave = () => jsonResponse({ ok: false, error: { code: 'conflict', message: 'changed', expected: 4, actual: 6 } }, 409)
    savedPayloads.length = 0
    await act(async () => {
      save.click()
    })
    await flush()
    assert.equal(savedPayloads.length, 1)
    assert.match(visibleText(container), /配置已被其他窗口修改/)
    assert.match(visibleText(container), /期望修订 4，当前 6/)
  } finally {
    nextSave = null
    await unmountApp()
  }
})

test('unavailable settings service renders an honest empty state, not a broken form', async () => {
  configResponses = [
    () => ({ available: false, reason: 'service-unavailable', writable: false, profile: null, documentPath: null, total: 0, editableCount: 0, forms: [], entries: [] })
  ]
  try {
    const { container } = await mountApp()
    await waitFor(() => visibleText(container).includes('当前 profile 未提供配置服务'), 'unavailable state')
    assert.equal(container.querySelectorAll('.dshpano-cfg-card').length, 0)
  } finally {
    configResponses = [configPayload]
    await unmountApp()
  }
})

test('snapshot polls and the config card only reads once per mount (no chatty writes)', async () => {
  calls.length = 0
  try {
    const { container } = await mountApp()
    await waitFor(() => container.querySelector('.dshpano-cfg'), 'config card')
    await flush()
    const configGets = calls.filter((c) => c.url.includes('dsh-panorama/config') && c.method === 'GET')
    assert.equal(configGets.length, 1, 'one config read on mount')
    assert.ok(
      calls.some((c) => c.url.includes('dsh-panorama/snapshot')),
      'snapshot still fetched'
    )
    assert.equal(
      calls.some((c) => c.method === 'POST'),
      false,
      'no writes until the user saves'
    )
    assert.ok(container.querySelector('.dshpano-cfg'))
  } finally {
    await unmountApp()
  }
})

test('overview page renders from the snapshot and the four tabs switch in place (hook extraction is behavior-neutral)', async () => {
  try {
    const { container } = await mountApp('#now')
    await waitFor(() => container.querySelector('.dshpano-root'), 'root rendered')
    await flush()
    const text = visibleText(container)
    assert.match(text, /全景/)
    assert.match(text, /此刻/)
    const tabs = [...container.querySelectorAll('[role="tab"]')]
    assert.equal(tabs.length, 4, 'four tabs')
    assert.equal(container.querySelector('.dshpano-root').getAttribute('data-tab'), 'now')
    assert.ok(container.querySelector('.dshpano-nowbar, .dshpano-l1'), 'overview body rendered')
    await act(async () => {
      tabs.find((b) => b.textContent === '系统').click()
    })
    await flush()
    assert.equal(container.querySelector('.dshpano-root').getAttribute('data-tab'), 'system')
    assert.ok(container.querySelector('.dshpano-v4-groups'), 'system groups rendered')
    await act(async () => {
      container.querySelector('[role="tab"][id="dshpano-tab-settings"]').click()
    })
    await flush()
    assert.equal(container.querySelector('.dshpano-root').getAttribute('data-tab'), 'settings')
    assert.ok(container.querySelector('.dshpano-v4-settings'), 'settings rendered')
  } finally {
    await unmountApp()
  }
})
