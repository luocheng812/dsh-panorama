  // ── v4 · DSH live config card (settings tab) ─────────────────────────────
  // The Host exposes only schema-declared volatile fields via DSH's own
  // settings service. Each namespace is a small staged form: edits stay local
  // until Save, and a stale revision surfaces as a conflict the user can
  // reload. Secrets are never sent to the browser (only a configured flag).

  function dshConfigGet() {
    return fetch(CONFIG_URL, {
      method: 'GET',
      headers: { accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    }).then(function (res: any) {
      return res.json().catch(function () { return null }).then(function (body: any) {
        if (!res.ok) {
          var error: any = new Error((body && body.error && body.error.message) || ('HTTP ' + res.status))
          error.code = body && body.error && body.error.code
          error.status = res.status
          throw error
        }
        return body
      })
    })
  }

  function dshConfigPost(payload: any) {
    return fetch(CONFIG_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    }).then(function (res: any) {
      return res.json().catch(function () { return null }).then(function (body: any) {
        if (!res.ok || !body || body.ok !== true) {
          var error: any = new Error((body && body.error && body.error.message) || ('HTTP ' + res.status))
          error.code = body && body.error && body.error.code
          error.status = res.status
          error.expected = body && body.error && body.error.expected
          error.actual = body && body.error && body.error.actual
          throw error
        }
        return body
      })
    })
  }

  /** Draft text for one field, bounded for the DOM. */
  function dshFieldDraft(field: any) {
    if (field.type === 'select') return field.value === undefined ? '' : String(field.value)
    if (field.type === 'boolean') return field.value === true ? 'true' : 'false'
    if (field.value === undefined || field.value === null) return ''
    if (typeof field.value === 'object') {
      try { return JSON.stringify(field.value, null, 2) } catch (err) { return '' }
    }
    return String(field.value)
  }

  /** Parse a text draft into a JSON value, or return undefined when invalid. */
  function dshParseText(field: any, text: any) {
    var raw = String(text == null ? '' : text)
    if (field.type === 'number') {
      if (raw.trim() === '') return undefined
      var n = Number(raw)
      if (!isFinite(n)) return undefined
      if (typeof field.min === 'number' && n < field.min) return undefined
      if (typeof field.max === 'number' && n > field.max) return undefined
      return n
    }
    if (field.type === 'boolean') return raw === 'true'
    if (field.type === 'string') {
      if (field.required && raw === '') return undefined
      return raw
    }
    if (field.type === 'select') {
      var options = arrOf(field.options)
      for (var i = 0; i < options.length; i++) {
        if (String(options[i] && options[i].value) === raw) return options[i].value
      }
      return undefined
    }
    if (field.type === 'complex') {
      try { return JSON.parse(raw) } catch (err) { return undefined }
    }
    return undefined
  }

  function dshFieldKey(field: any) {
    return arrOf(field.path).join('.') || String(field.key || '')
  }

  function dshFieldLabel(field: any) {
    var key = dshFieldKey(field)
    return field.title || field.description || field.label || key
  }

  function DshConfigField(props: any) {
    var field = props.field
    var t = props.t
    var id = 'dshpano-cfg-' + props.ns.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + dshFieldKey(field).replace(/[^a-zA-Z0-9_-]/g, '_')
    var value = props.draft
    var onChange = props.onChange
    var control: any
    if (field.type === 'select') {
      control = h('select', { id: id, className: 'dshpano-cfg-input', value: value, disabled: props.disabled, onChange: function (event: any) { onChange(event.target.value) } },
        arrOf(field.options).map(function (option: any) {
          return h('option', { key: String(option.value), value: String(option.value) }, String(option.value))
        }))
    } else if (field.type === 'boolean') {
      control = h('input', { id: id, type: 'checkbox', className: 'dshpano-cfg-check', checked: value === 'true', disabled: props.disabled, onChange: function (event: any) { onChange(event.target.checked ? 'true' : 'false') } })
    } else {
      control = h('input', {
        id: id, type: field.type === 'number' ? 'number' : 'text', className: 'dshpano-cfg-input',
        value: value, disabled: props.disabled,
        min: field.type === 'number' ? field.min : undefined,
        max: field.type === 'number' ? field.max : undefined,
        step: field.type === 'number' ? field.step : undefined,
        inputMode: field.type === 'number' ? 'decimal' : undefined,
        spellCheck: false, autoComplete: 'off',
        placeholder: field.type === 'string' && field.required ? tr(t, 'dshcfg.required') : '',
        onChange: function (event: any) { onChange(event.target.value) },
      })
    }
    var meta = []
    if (field.overridden) meta.push(tr(t, 'dshcfg.overridden'))
    if (field.type === 'string' && field.default !== undefined) meta.push(tr(t, 'dshcfg.default') + ' ' + (field.default === '' ? '∅' : String(field.default)))
    return h('div', { className: 'dshpano-cfg-field' + (props.invalid ? ' is-invalid' : '') },
      h('label', { className: 'dshpano-cfg-label', htmlFor: id }, dshFieldLabel(field)),
      control,
      meta.length ? h('span', { className: 'dshpano-cfg-meta' }, meta.join(' · ')) : null,
      props.invalid ? h('span', { className: 'dshpano-cfg-invalid', role: 'alert' }, tr(t, 'dshcfg.invalid')) : null)
  }

  function DshConfigForm(props: any) {
    var t = props.t
    var form = props.form
    var state = props.state
    var writable = props.writable === true
    var allFields = arrOf(form.fields)
    var fields = allFields.filter(function (field: any) { return field.type !== 'secret' })
    var secretFields = allFields.filter(function (field: any) { return field.type === 'secret' })
    var dirty = state.dirty === true
    var saving = state.saving === true
    var message = state.message || ''
    var status = state.status || ''
    var editableFields = fields.filter(function (field: any) { return field.type !== 'complex' })
    var hasInvalid = false
    editableFields.forEach(function (field: any) {
      var k = dshFieldKey(field)
      if (!state.drafts || !Object.prototype.hasOwnProperty.call(state.drafts, k)) return
      if (dshParseText(field, state.drafts[k]) === undefined) hasInvalid = true
    })
    var blockReason = ''
    if (!writable) blockReason = tr(t, 'dshcfg.readonly')
    else if (editableFields.length === 0) blockReason = tr(t, 'dshcfg.noEditable')
    var canSave = writable && editableFields.length > 0 && dirty && !saving && !hasInvalid
    return h('section', { className: 'dshpano-cfg-card', 'aria-label': form.name || form.ns },
      h('div', { className: 'dshpano-cfg-head' },
        h('div', { className: 'dshpano-cfg-titlewrap' },
          h('h3', { className: 'dshpano-cfg-title' }, form.name || form.ns),
          h('code', { className: 'dshpano-cfg-ns' }, form.ns)),
        h('span', { className: 'dshpano-cfg-rev' }, tr(t, 'dshcfg.revision', { n: form.revision }))),
      fields.length === 0 && secretFields.length === 0 ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.noFields')) : null,
      secretFields.map(function (field: any) {
        return h('div', { className: 'dshpano-cfg-field dshpano-cfg-secret', key: dshFieldKey(field) },
          h('span', { className: 'dshpano-cfg-label' }, dshFieldLabel(field)),
          h('span', { className: 'dshpano-cfg-secretstate' }, field.secretSet ? tr(t, 'dshcfg.secretSet') : tr(t, 'dshcfg.secretUnset')),
          h('span', { className: 'dshpano-cfg-meta' }, tr(t, 'dshcfg.secretNote')))
      }),
      fields.map(function (field: any) {
        if (field.type === 'complex') {
          return h('div', { className: 'dshpano-cfg-field dshpano-cfg-complex', key: dshFieldKey(field) },
            h('span', { className: 'dshpano-cfg-label' }, dshFieldLabel(field)),
            h('code', { className: 'dshpano-cfg-json' }, (function () { try { return JSON.stringify(field.value, null, 2) } catch (err) { return '' } })()),
            h('span', { className: 'dshpano-cfg-meta' }, tr(t, 'dshcfg.complex')))
        }
        var key = dshFieldKey(field)
        var draft = state.drafts && Object.prototype.hasOwnProperty.call(state.drafts, key) ? state.drafts[key] : dshFieldDraft(field)
        var parsed = dshParseText(field, draft)
        return h(DshConfigField, {
          key: key, field: field, ns: form.ns, t: t, draft: draft,
          disabled: !writable || saving, invalid: draft !== dshFieldDraft(field) && parsed === undefined,
          onChange: function (next: any) { props.onDraft(form.ns, key, next) },
        })
      }),
      hasInvalid ? h('p', { className: 'dshpano-cfg-invalid', role: 'alert' }, tr(t, 'dshcfg.invalid')) : null,
      blockReason ? h('p', { className: 'dshpano-cfg-note' }, blockReason) : null,
      h('div', { className: 'dshpano-cfg-actions' },
        h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-primary', disabled: !canSave, onClick: function () { props.onSave(form) } },
          saving ? tr(t, 'dshcfg.saving') : tr(t, 'dshcfg.save')),
        h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-ghost', disabled: !dirty || saving, onClick: function () { props.onDiscard(form.ns) } }, tr(t, 'dshcfg.discard'))),
      message ? h('p', { className: 'dshpano-cfg-msg' + (status === 'error' || status === 'conflict' ? ' is-error' : ''), role: 'status' }, message) : null)
  }

  function DshConfigReadonlyEntry(props: any) {
    var entry = props.entry
    var t = props.t
    var configText = ''
    try { configText = JSON.stringify(entry.config == null ? null : entry.config, null, 2) } catch (err) { configText = '' }
    var configurable = entry.configurable === true
    return h('details', { className: 'dshpano-cfg-entry' },
      h('summary', { className: 'dshpano-cfg-summary' },
        h('span', { className: 'dshpano-cfg-entryid' }, entry.id),
        h('span', { className: 'dshpano-cfg-entryname' }, entry.name),
        h('span', { className: 'dshpano-cfg-entrytag' }, configurable ? tr(t, 'dshcfg.live') : tr(t, 'dshcfg.readonlyTag'))),
      configurable
        ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.liveHint'))
        : h('pre', { className: 'dshpano-cfg-pre' }, configText || '{}'))
  }

  function DshConfigCard(props: any) {
    var t = props.t
    var tuple = React.useState(function () { return { loading: true, data: null, error: '', drafts: {}, messages: {}, saving: {}, dirty: {} } })
    var state = tuple[0]
    var setState = tuple[1]
    var aliveRef = React.useRef(true)
    var load = React.useCallback(function () {
      setState(function (prev: any) { return Object.assign({}, prev, { loading: true, error: '' }) })
      dshConfigGet().then(function (data: any) {
        if (!aliveRef.current) return
        setState(function (prev: any) { return Object.assign({}, prev, { loading: false, data: data, error: '', drafts: {}, dirty: {} }) })
      }, function (err: any) {
        if (!aliveRef.current) return
        setState(function (prev: any) { return Object.assign({}, prev, { loading: false, error: err && err.message ? err.message : 'network' }) })
      })
    }, [])
    React.useEffect(function () {
      aliveRef.current = true
      load()
      return function () { aliveRef.current = false }
    }, [load])
    var data = state.data
    var forms = data ? arrOf(data.forms) : []
    var entries = data ? arrOf(data.entries) : []
    var onDraft = React.useCallback(function (ns: any, key: any, value: any) {
      setState(function (prev: any) {
        var drafts = Object.assign({}, prev.drafts)
        var own = Object.assign({}, drafts[ns] || {})
        own[key] = value
        drafts[ns] = own
        var dirty = Object.assign({}, prev.dirty)
        dirty[ns] = true
        var messages = Object.assign({}, prev.messages)
        delete messages[ns]
        return Object.assign({}, prev, { drafts: drafts, dirty: dirty, messages: messages })
      })
    }, [])
    var onDiscard = React.useCallback(function (ns: any) {
      setState(function (prev: any) {
        var drafts = Object.assign({}, prev.drafts)
        delete drafts[ns]
        var dirty = Object.assign({}, prev.dirty)
        delete dirty[ns]
        var messages = Object.assign({}, prev.messages)
        delete messages[ns]
        return Object.assign({}, prev, { drafts: drafts, dirty: dirty, messages: messages })
      })
    }, [])
    var onSave = React.useCallback(function (form: any) {
      var snapshot = state
      var ownDrafts = (snapshot.drafts && snapshot.drafts[form.ns]) || {}
      var byPath: any = {}
      for (var i = 0; i < arrOf(form.fields).length; i++) {
        var field = form.fields[i]
        if (field.type === 'secret' || field.type === 'complex') continue
        byPath[dshFieldKey(field)] = field
      }
      var ops: any[] = []
      var bad = false
      Object.keys(ownDrafts).forEach(function (key: any) {
        var field = byPath[key]
        if (!field) return
        var parsed = dshParseText(field, ownDrafts[key])
        if (parsed === undefined) { bad = true; return }
        ops.push({ op: 'set', path: [key], value: parsed })
      })
      if (bad || ops.length === 0) {
        var messages = Object.assign({}, snapshot.messages)
        messages[form.ns] = { status: 'error', text: tr(t, 'dshcfg.invalid') }
        setState(function (prev: any) { return Object.assign({}, prev, { messages: messages }) })
        return
      }
      setState(function (prev: any) {
        var saving = Object.assign({}, prev.saving)
        saving[form.ns] = true
        var messages = Object.assign({}, prev.messages)
        messages[form.ns] = { status: 'saving', text: tr(t, 'dshcfg.saving') }
        return Object.assign({}, prev, { saving: saving, messages: messages })
      })
      dshConfigPost({ ns: form.ns, expectedRevision: form.revision, ops: ops }).then(function () {
        if (!aliveRef.current) return
        setState(function (prev: any) {
          var saving = Object.assign({}, prev.saving)
          delete saving[form.ns]
          var dirty = Object.assign({}, prev.dirty)
          delete dirty[form.ns]
          var drafts = Object.assign({}, prev.drafts)
          delete drafts[form.ns]
          var messages = Object.assign({}, prev.messages)
          messages[form.ns] = { status: 'ok', text: tr(t, 'dshcfg.saved') }
          return Object.assign({}, prev, { saving: saving, dirty: dirty, drafts: drafts, messages: messages })
        })
        dshConfigGet().then(function (fresh: any) {
          if (!aliveRef.current) return
          setState(function (prev: any) {
            var messages = Object.assign({}, prev.messages)
            messages[form.ns] = { status: 'ok', text: tr(t, 'dshcfg.saved') }
            return Object.assign({}, prev, { loading: false, data: fresh, error: '', messages: messages })
          })
        }, function () {})
      }, function (err: any) {
        if (!aliveRef.current) return
        var status = err && err.code === 'conflict' ? 'conflict' : 'error'
        var text = status === 'conflict'
          ? tr(t, 'dshcfg.conflict', { expected: err.expected, actual: err.actual })
          : (err && err.message) || tr(t, 'dshcfg.saveFailed')
        setState(function (prev: any) {
          var saving = Object.assign({}, prev.saving)
          delete saving[form.ns]
          var messages = Object.assign({}, prev.messages)
          messages[form.ns] = { status: status, text: text }
          return Object.assign({}, prev, { saving: saving, messages: messages })
        })
      })
    }, [state, t])
    var onRefresh = React.useCallback(function () { load() }, [load])
    if (state.loading && !data) return h('div', { className: 'dshpano-card dshpano-cfg-shell', 'aria-busy': 'true' }, h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.loading')))
    if (state.error && !data) {
      return h('div', { className: 'dshpano-card dshpano-cfg-shell' },
        h('p', { className: 'dshpano-cfg-err', role: 'alert' }, tr(t, 'dshcfg.loadFailed', { message: state.error })),
        h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'dshcfg.reload')))
    }
    if (!data) return null
    var head = (!data.available)
      ? h('div', { className: 'dshpano-card dshpano-cfg-shell' },
          h('p', { className: 'dshpano-cfg-err' }, tr(t, 'dshcfg.unavailable', { reason: data.reason || 'service-unavailable' })),
          h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'dshcfg.reload')))
      : h('div', null,
          h('div', { className: 'dshpano-cfg-topbar' },
            h('span', { className: 'dshpano-cfg-count' }, tr(t, 'dshcfg.count', { n: data.editableCount || 0, total: data.total || 0 })),
            h('span', { className: 'dshpano-cfg-profile' }, (data.profile ? tr(t, 'dshcfg.profile', { name: data.profile }) : '') + (data.documentPath ? ' · ' + data.documentPath : '')),
            h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-ghost', onClick: onRefresh }, tr(t, 'dshcfg.reload'))),
          data.writable === false ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.readonly')) : null,
          h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.intro')),
          forms.length === 0
            ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.noEditable'))
            : forms.map(function (form: any) {
                var message = state.messages && state.messages[form.ns]
                var formState = {
                  drafts: (state.drafts && state.drafts[form.ns]) || {},
                  dirty: Boolean(state.dirty && state.dirty[form.ns]),
                  saving: Boolean(state.saving && state.saving[form.ns]),
                  message: message ? message.text : '',
                  status: message ? message.status : '',
                }
                return h(DshConfigForm, {
                  key: form.ns, t: t, form: form, state: formState, writable: data.writable === true,
                  onDraft: onDraft, onDiscard: onDiscard, onSave: onSave,
                })
              }),
          entries.length ? h('details', { className: 'dshpano-cfg-all' },
            h('summary', { className: 'dshpano-cfg-allsummary' }, tr(t, 'dshcfg.allEntries', { n: entries.length })),
            h('div', { className: 'dshpano-cfg-allbody' },
              entries.map(function (entry: any) { return h(DshConfigReadonlyEntry, { key: entry.id, entry: entry, t: t }) }),
              h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.readonlyHint')))) : null)
    return h('div', { className: 'dshpano-cfg' }, h('div', { className: 'dshpano-cfg-headline' },
      h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'dshcfg.title')),
      h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'dshcfg.sub'))), head)
  }
