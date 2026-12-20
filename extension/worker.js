import { badge, keyFor, matches, nextAt, permissions, simple, validate, web } from './rules.js'
import { inspectPage, listen, pick, play } from './page.js'

const appName = chrome.runtime.getManifest().name
const clock = 'blue-auto-refresh'
const popup = chrome.runtime.getURL('popup.html')
const session = chrome.storage.session
const local = chrome.storage.local
const slot = id => 'tab-' + id
// Só a instância que recebeu o gesto pode continuar um pedido. Rascunhos nunca disparam ações.
const pending = new Map()
const unsettled = new Set()
const kinds = ['permissions','origins']
const instance = crypto.randomUUID()
let queue = session.set({workerInstance:instance})
class StartCancelled extends Error {}

// Uma única fila para Start, Stop, navegação, tecla e alarme, inclusive após despertar.
function serial(task) {
  const result = queue.then(task)
  queue = result.catch(error => {
    if (!(error instanceof StartCancelled)) console.error(appName + ': falha ao processar evento.')
  })
  return result
}

async function read(id) {
  return (await session.get(slot(id)))[slot(id)] || {}
}
async function write(id, state) {
  await session.set({[slot(id)]:state})
}
async function current(id) {
  try { return await chrome.tabs.get(id) } catch { return null }
}
async function inject(id, func, ...args) {
  const [frame] = await chrome.scripting.executeScript({target:{tabId:id},func,args})
  if (!frame || frame.error) throw new Error('A página bloqueou a operação.')
  return frame.result
}

async function display(id, job, warning = '') {
  const kind = !job ? 'blue' : job.resetUntil > Date.now() ? 'reset' : 'on'
  const path = Object.fromEntries([16,32,48].map(size => [size, 'icons/' + kind + size + '.png']))
  const title = warning || (job ? 'ON · ' + new Date(job.next).toLocaleTimeString() : 'OFF')
  await Promise.all([
    chrome.action.setIcon({tabId:id, path}),
    chrome.action.setTitle({tabId:id,title:appName + ' · ' + title}),
    chrome.action.setBadgeBackgroundColor({tabId:id,color:warning ? '#AC390D' : '#1744B6'}),
    chrome.action.setBadgeText({tabId:id,text:warning ? '!' : job ? badge(job,Date.now()) : ''})
  ])
}

async function ensureClock() {
  if (!await chrome.alarms.get(clock)) {
    await chrome.alarms.create(clock, {periodInMinutes:1/60, persistAcrossSessions:false})
  }
}

async function running() {
  return Object.entries(await session.get(null)).filter(([,state]) => state.job)
    .map(([key,state]) => [Number(key.slice(4)),state])
}

async function quiet() {
  if (!(await running()).length) await chrome.alarms.clear(clock)
}

async function preference(url) {
  const site = await keyFor(url,true)
  const page = await keyFor(url,false)
  const entries = await local.get([site,page])
  const key = entries[site]?.remember ? site : page
  return {key, options:entries[key]}
}

async function end(id, state, warning = '') {
  if (state.job) state.draft = {...state.job.options, remember:false, cache:false, all:false}
  delete state.job
  state.warning = warning
  await write(id,state)
  if (await current(id)) {
    await inject(id,listen,false).catch(() => {}) // Pode já ter saído da origem.
    try { await display(id,null,warning) } catch (error) {
      // A aba pode fechar entre a consulta e a troca do ícone.
      if (await current(id)) throw error
    }
  }
}

// Só registra acessos que ainda faltavam. Nenhuma instrução de Start sobrevive ao worker.
async function trackGrants(needed,before) {
  const {provisional = {permissions:[],origins:[]}} = await session.get('provisional')
  for (const kind of kinds) {
    const missing = needed[kind].filter(item => !before[kind].includes(item))
    provisional[kind] = [...new Set([...provisional[kind],...missing])]
  }
  if (kinds.some(k=>provisional[k].length)) await session.set({provisional})
}

// Limpar pedidos interrompidos sem retirar acessos anteriores ou compartilhados.
async function releaseUnused({clear=false, provisionalOnly=false, settled} = {}) {
  const {provisional} = await session.get('provisional')
  if (provisionalOnly && !provisional) return
  const manifest = chrome.runtime.getManifest()
  const granted = await chrome.permissions.getAll()
  const saved = Object.values(await local.get(null)).filter(o => o.remember)
  const used = {
    permissions:(await running()).flatMap(([,s]) => s.job.required),
    origins:[]
  }
  if (manifest.optional_host_permissions) {
    for (const pattern of granted.origins) {
      const grantKey = await keyFor(pattern,false)
      if (saved.some(o => o.grantKey === grantKey)) used.origins.push(pattern)
    }
  }
  const reserved = [...pending.values()].filter(t=>t.expires > Date.now())
  const remove = {origins:[],permissions:[]}
  const deferred = {origins:[],permissions:[]}
  const optional = {
    permissions:manifest.optional_permissions || [],
    origins:manifest.optional_host_permissions ? granted.origins : []
  }
  for (const kind of kinds) {
    const tracked = provisional?.[kind] || []
    for (const item of tracked) {
      if (granted[kind].includes(item)) continue
      // A decisão pode chegar depois de um cancelamento ou reinício.
      if (!settled?.[kind].includes(item) || [...unsettled].some(p=>p[kind].includes(item))) {
        deferred[kind].push(item)
      }
    }
    for (const item of optional[kind]) {
      if (!granted[kind].includes(item) || used[kind].includes(item)) continue
      if (!tracked.includes(item) && (provisionalOnly || (!clear && item==='notifications'))) continue
      // Se o último usuário deu Stop, a reserva só vale até o outro pedido terminar.
      if (reserved.some(t=>t.needed[kind].includes(item))) deferred[kind].push(item)
      else remove[kind].push(item)
    }
  }
  if (remove.origins.length || remove.permissions.length) await chrome.permissions.remove(remove)
  if (kinds.some(k=>deferred[k].length)) await session.set({provisional:deferred})
  else if (provisional) await session.remove('provisional')
}

// Um evento de concessão nunca inicia uma recarga, inclusive após reinício.
const reconcile = () => serial(()=>releaseUnused({provisionalOnly:true}))
chrome.permissions.onAdded.addListener(reconcile)
reconcile()

async function endLinked(key,except) {
  for (const [id,state] of await running()) {
    if (id !== except && state.job.key === key) await end(id,state)
  }
}

async function savePreference(change,ticket) {
  if (!ticket) return local.set(change)
  const [key] = Object.keys(change)
  const previous = await local.get(key)
  checkIntent(ticket)
  await local.set(change)
  try {
    checkIntent(ticket)
  } catch (error) {
    // A gravação estava em trânsito quando chegou outro Start ou Stop.
    if (key in previous) await local.set(previous)
    else await local.remove(key)
    throw error
  }
}

async function begin(tab, options, key, previous, ticket, preferenceChange) {
  const id = tab.id
  const job = {cycle:crypto.randomUUID(), url:tab.url, options, key, next:nextAt(options,Date.now(),true), index:0,
    required:permissions(options,tab.url).permissions}
  try {
    if (!options.rotate) await inject(id,listen,true)
    await ensureClock()
    const live = await current(id)
    if (!live || live.url !== tab.url || live.windowId !== tab.windowId || live.pendingUrl) {
      throw new Error('A aba mudou. Reabra o popup.')
    }
    if (ticket) checkIntent(ticket)
    await write(id,{url:tab.url,job})
    await display(id,job)
    if (preferenceChange) await savePreference(preferenceChange,ticket)
  } catch (error) {
    // A fila ainda está reservada. Nenhum alarme pode executar o ciclo provisório.
    await write(id,previous)
    await quiet()
    if (await current(id)) {
      if (!previous.job || previous.job.options.rotate) await inject(id,listen,false).catch(() => {})
      await display(id,previous.job,previous.warning)
    }
    throw error
  }
}

function checkIntent(ticket) {
  if (pending.get(ticket.id) !== ticket || Date.now() >= ticket.expires) {
    throw new StartCancelled('Start cancelado ou expirado. Reabra a extensão.')
  }
}

// Este trecho começa no listener, antes de qualquer await. A decisão fica fora da fila
// de mutações, para que Stop, alarmes e comandos de outras abas continuem atendidos.
async function requestStart(msg) {
  const {id,url} = msg
  if (!Number.isInteger(id) || !web(url)) throw new Error('Aba inválida.')
  const options = validate(msg.options)
  const needed = permissions(options,url)
  if (!needed.permissions.length && !needed.origins.length) return serial(()=>handleUI(msg))

  const ticket = {id,url,needed,expires:Date.now()+120000}
  pending.set(id,ticket)
  unsettled.add(needed)
  const baseline = chrome.permissions.getAll()
  const decision = (async () => chrome.permissions.request(needed))()
  const draft = serial(async () => {
    await trackGrants(needed,await baseline)
    const tab = await current(id)
    checkIntent(ticket)
    if (!tab || tab.url !== url || tab.pendingUrl || (msg.windowId !== undefined && msg.windowId !== tab.windowId)) {
      throw new StartCancelled('Start cancelado porque a aba mudou.')
    }
    const state = await read(id)
    ticket.cycle = state.job?.cycle
    await write(id,{...state,url,draft:options,picked:null})
  })
  const [answer,saved] = await Promise.allSettled([decision,draft])
  return serial(async () => {
    const owner = (await session.get('workerInstance')).workerInstance === instance
    unsettled.delete(needed)
    try {
      if (!owner) throw new StartCancelled('Start cancelado pelo reinício do worker.')
      checkIntent(ticket)
      if (answer.status !== 'fulfilled' || !answer.value) {
        throw new StartCancelled('Permissão recusada ou indisponível. A alteração não foi aplicada.')
      }
      if (saved.status !== 'fulfilled') throw saved.reason
      return await handleUI({...msg,options},ticket)
    } finally {
      if (pending.get(id) === ticket) pending.delete(id)
      if (owner) await releaseUnused({provisionalOnly:true,settled:needed})
    }
  })
}

async function handleUI(request,ticket) {
  if (request.type === 'forget') {
    await local.clear()
    for (const [id,state] of await running()) if (state.job.key) await end(id,state)
    await releaseUnused({clear:true})
    await quiet()
    return {}
  }
  const id = request.id
  const tab = await current(id)
  const state = await read(id)
  if (request.type === 'stop') {
    if (state.job?.key) {
      await local.remove(state.job.key)
      await endLinked(state.job.key)
    } else await end(id,state)
    await releaseUnused()
    await quiet()
    return {}
  }
  if (!tab || !web(tab.url) || tab.url !== request.url || tab.pendingUrl) {
    throw new Error('Abra o popup novamente numa página HTTP ou HTTPS carregada.')
  }
  const saved = await preference(tab.url)
  if (request.type === 'view') {
    const same = state.url === tab.url
    return {job:state.job, options:state.job?.options || (same && state.draft) || saved.options,
      warning:same && state.warning, picked:same && state.picked}
  }
  if (request.type === 'pick') {
    await write(id,{...state, url:tab.url, draft:request.options, picked:null})
    await inject(id,pick)
    return {}
  }
  if (request.type !== 'start') throw new Error('Ação desconhecida.')
  const o = validate(request.options)
  if (!await chrome.permissions.contains(permissions(o,tab.url))) throw new Error('Permissão não concedida.')
  if (o.click && await inject(id,inspectPage,tab.url,'check',o.selector) !== true) {
    throw new Error('Use um seletor que identifique exatamente um elemento clicável.')
  }
  if (o.notify && o.mode === 'css') {
    await inject(id,inspectPage,tab.url,'css',o.pattern)
  }
  const key = await keyFor(tab.url,o.remember && o.site)
  const pref = o.remember ? simple(o) : {seconds:o.seconds}
  if (o.remember) pref.grantKey = await keyFor(permissions(o,tab.url).origins[0],false)
  if (ticket) {
    checkIntent(ticket)
    if (ticket.cycle !== state.job?.cycle || (request.windowId !== undefined && request.windowId !== tab.windowId)) {
      throw new StartCancelled('Start cancelado porque a aba ou o ciclo mudou.')
    }
  }
  // Só desmonte a regra anterior depois de validar e confirmar a substituição.
  await begin(tab,o,o.remember ? key : null,state,ticket,{[key]:pref})
  if (saved.options?.remember) {
    if (saved.key !== key) await local.remove(saved.key)
    await endLinked(saved.key,id)
  }
  if (state.job || saved.options?.remember) await releaseUnused()
  return {}
}

// Restauração opcional apenas com concessão para o site e uma regra explícita.
async function updated(id, complete) {
  const state = await read(id)
  const tab = await current(id)
  if (!tab || tab.pendingUrl) return
  const job = state.job
  if (job && !matches(job,tab.url)) {
    await end(id,state)
    await releaseUnused()
    await quiet()
  } else if (job) {
    job.url = state.url = tab.url
    if (complete) {
      if (!job.options.rotate) await inject(id,listen,true)
      if (job.waiting) {
        delete job.waiting
        scheduleChecks(job,Date.now())
      }
    }
    await write(id,state)
    return
  }
  if (!complete || !web(tab.url)) return
  const saved = await preference(tab.url)
  if (saved.options?.remember && await chrome.permissions.contains(permissions(saved.options,tab.url))) {
    await begin(tab,validate(simple(saved.options)),saved.key,state)
  }
}

function scheduleChecks(job, now) {
  const o = job.options
  if (o.after && o.click) job.clickAt = now + o.clickDelay * 1000
  if (o.notify) job.checkAt = now + o.notifyDelay * 1000
}

async function click(id,job) {
  if (await inject(id,inspectPage,job.url,'click',job.options.selector) !== true) {
    throw new Error('Elemento ausente ou ambíguo. Recarga interrompida.')
  }
}

async function check(id,state,now) {
  const job = state.job
  const o = job.options
  if (job.clickAt <= now) {
    delete job.clickAt
    await write(id,state)
    await click(id,job)
  }
  if (job.checkAt <= now) {
    delete job.checkAt
    await write(id,state)
    const found = await inject(id,inspectPage,job.url,o.mode,o.pattern)
    if (typeof found !== 'boolean' || found === o.absent) return
    await chrome.notifications.create('blue-' + id, {
      type:'basic',iconUrl:'icons/blue128.png',title:appName,
      message:o.absent ? 'A condição procurada está ausente.' : 'A condição procurada foi encontrada.'
    })
    if (o.sound) {
      const sound = inject(id,play,o.sound).catch(() => false)
      const limit = new Promise(resolve => setTimeout(() => resolve(false),1000))
      if (!await Promise.race([sound,limit])) state.warning = 'Áudio bloqueado ou atrasado.'
    }
    if (o.stopOnMatch) {
      await end(id,state,state.warning)
      await releaseUnused()
    } else await write(id,state)
  }
}

async function fire(tab,state,now) {
  const id = tab.id, job = state.job, o = job.options
  if (o.cache) await chrome.browsingData.removeCache({since:0})
  const fresh = await current(id)
  if (!fresh || !matches(job,fresh.url) || fresh.pendingUrl) return
  // Reserva o próximo ciclo antes do efeito. Não acumula disparos após suspensão.
  job.last = now
  job.next = nextAt(o, Math.abs(now-job.next) < 250 && !o.scheduled ? job.next : now)
  if (o.rotate) {
    const urls = o.urls.split('\n')
    job.url = state.url = urls[job.index]
    job.index = (job.index + 1) % urls.length
    await write(id,state)
    const before = await current(id)
    if (!before || before.url !== fresh.url || before.pendingUrl) return end(id,state)
    await chrome.tabs.update(id,{url:job.url})
    return
  }
  if (o.click && !o.after) {
    await write(id,state)
    await click(id,job)
    scheduleChecks(job,Date.now())
    await write(id,state)
    return
  }
  if (o.notify || o.click) job.waiting = now
  await write(id,state)
  const targets = o.all ? await chrome.tabs.query({windowId:fresh.windowId}) : [fresh]
  const leader = await current(id)
  if (!leader || !matches(job,leader.url) || leader.pendingUrl || leader.windowId !== fresh.windowId) {
    return end(id,state)
  }
  for (const target of targets) {
    if (!web(target.url) || target.pendingUrl) continue
    const live = await current(target.id)
    if (!live || live.url !== target.url || live.pendingUrl || live.windowId !== fresh.windowId) continue
    try {
      await chrome.tabs.reload(target.id)
    } catch (error) {
      if (await current(target.id)) throw error
    }
  }
}

async function tick(id,state) {
  const job = state.job
  const tab = await current(id)
  if (!tab) return session.remove(slot(id))
  if (tab.pendingUrl || tab.status === 'loading') return
  if (!matches(job,tab.url)) return end(id,state)
  const now = Date.now()
  if (job.waiting && now - job.waiting > 30000) throw new Error('Tempo de carregamento esgotado.')
  await check(id,state,now)
  if (!state.job) return
  const due = job.options.scheduled ? now : now + 50
  if (!job.waiting && !job.clickAt && !job.checkAt && job.next <= due) {
    await fire(tab,state,now)
  }
  if (state.job) await display(id,job,state.warning)
}

async function fail(id,error) {
  const state = await read(id)
  if (state.job?.key) await local.remove(state.job.key)
  await end(id,state,error.message?.startsWith('Elemento') ? error.message :
    'Operação bloqueada ou indisponível. Verifique a página e as permissões.')
  await releaseUnused()
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name !== clock) return
  serial(async () => {
    for (const [id,state] of await running()) {
      try { await tick(id,state) } catch (error) { await fail(id,error) }
    }
    await quiet()
  })
})

chrome.tabs.onUpdated.addListener((id,change) => {
  if (!change.url && change.status !== 'complete') return
  if (change.url && pending.get(id)?.url !== change.url) pending.delete(id)
  serial(() => updated(id,change.status === 'complete').catch(error => fail(id,error)))
})

function closed(id) {
  pending.delete(id)
  serial(async () => {
    const wasRunning = (await read(id)).job
    await session.remove(slot(id))
    if (wasRunning) {
      await releaseUnused()
      await quiet()
    }
  })
}
chrome.tabs.onRemoved.addListener(closed)
chrome.tabs.onReplaced.addListener((added,removed) => closed(removed))

chrome.runtime.onMessage.addListener((msg,sender,respond) => {
  if (sender.id !== chrome.runtime.id) return
  const reply = result => respond(result || {})
  const reject = error => respond({error:error.message})
  if (sender.url === popup) {
    if (msg.type === 'forget') pending.clear()
    if (['stop','start','pick'].includes(msg.type)) pending.delete(msg.id)
    const task = msg.type === 'start' && msg.ask === true ? requestStart(msg) : serial(()=>handleUI(msg))
    task.then(reply,reject)
    return true
  }
  serial(async () => {
    const id = sender.tab?.id
    if (!id || sender.frameId !== 0) return
    const state = await read(id)
    // Em SPAs, sender.url pode ser a URL inicial do documento.
    const live = await current(id)
    if (!live || state.url !== live.url || !web(sender.url) ||
        new URL(sender.url).origin !== new URL(live.url).origin) return
    if (msg.type === 'picked') {
      state.picked = msg.selector
      await write(id,state)
    }
    if (msg.type === 'typing' && state.job && !state.job.options.rotate) {
      const now = Date.now()
      state.job.next = nextAt(state.job.options,now,true)
      state.job.resetUntil = now + 1000
      await write(id,state)
      await display(id,state.job)
    }
  }).then(reply,reject)
  return true
})

chrome.notifications?.onClicked.addListener(async name => {
  if (!/^blue-\d+$/.test(name)) return
  const tab = await current(Number(name.slice(5)))
  if (tab) {
    await chrome.windows.update(tab.windowId,{focused:true})
    await chrome.tabs.update(tab.id,{active:true})
  }
  await chrome.notifications.clear(name)
})

chrome.runtime.onStartup.addListener(() => {
  serial(async () => {
    const {origins} = await chrome.permissions.getAll()
    if (!origins.length) return
    for (const tab of await chrome.tabs.query({url:origins})) {
      if (tab.status === 'complete') await updated(tab.id,true)
    }
  })
})
