import { defaults, localSound, validate, web } from './rules.js'
import { play } from './page.js'

const $ = id => document.getElementById(id)
const form = $('form')
const field = name => form.elements.namedItem(name)
let tab, sound = ''

function report(value) {
  $('error').textContent = value?.message || value || ''
}

function update() {
  for (const item of document.querySelectorAll('[data-for]')) {
    item.hidden = !field(item.dataset.for).checked
  }
  $('file').hidden = $('sound').value !== 'file'
  $('play').disabled = !$('sound').value
}

function options() {
  const values = {}
  for (const key of Object.keys(defaults)) {
    const el = field(key)
    values[key] = el.type === 'checkbox' ? el.checked : el.value
  }
  values.sound = $('sound').value === 'file' ? sound : $('sound').value
  return values
}

function dates(job) {
  for (const key of ['last','next']) {
    $(key).textContent = job?.[key] ? new Date(job[key]).toLocaleString('pt-BR', {
      day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'
    }) : '—'
  }
  $('status').textContent = job ? 'ON' : 'OFF'
  $('status').dataset.on = String(Boolean(job))
}

async function send(type, options) {
  const response = await chrome.runtime.sendMessage({
    type, id:tab.id, windowId:tab.windowId, url:tab.url, options, ask:type==='start'
  })
  if (response.error) throw new Error(response.error)
  return response
}

async function open() {
  ;[tab] = await chrome.tabs.query({active:true,currentWindow:true})
  $('stop').disabled = !tab
  if (!web(tab?.url)) throw new Error('Disponível somente em páginas HTTP ou HTTPS.')
  $('host').textContent = new URL(tab.url).host
  const data = await send('view')
  const o = {...defaults, ...data.options}
  if (data.picked) {
    o.click = true
    o.selector = data.picked
    $('advanced').open = true
  }
  for (const [key,value] of Object.entries(o)) {
    const el = field(key)
    if (!el) continue
    if (el.type === 'checkbox') el.checked = value
    else el.value = value
  }
  sound = o.sound
  if (sound && sound !== 'tone') $('sound').value = 'file'
  update()
  dates(data.job)
  if (data.warning) report(data.warning)
  $('start').disabled = false
  $('interval').select()
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes['tab-' + tab.id]
    if (area === 'session' && change) {
      dates(change.newValue?.job)
      if (change.newValue?.warning) report(change.newValue.warning)
    }
  })
}

form.addEventListener('change',update)
form.addEventListener('submit',async e => {
  e.preventDefault()
  report('')
  $('start').disabled = true
  try {
    const o = validate(options())
    if (o.notify && $('sound').value === 'file' && (!sound || sound === 'tone')) {
      throw new Error('Escolha o arquivo de áudio.')
    }
    if (o.notify && o.mode === 'css') {
      try { document.querySelector(o.pattern) } catch { throw new Error('Seletor CSS inválido.') }
    }
    // O Brave pode fechar o popup ao abrir o diálogo. Envie o formulário no próprio gesto.
    await send('start',o)
    window.close()
  } catch (err) {
    report(err)
    $('start').disabled = false
    if (err.message.startsWith('Intervalo')) $('interval').select()
  }
})
$('stop').onclick = () => send('stop').then(() => window.close()).catch(report)
$('find').onclick = () => send('pick',options()).then(() => window.close()).catch(report)
$('clear').onclick = () => {
  if (confirm('Remover as regras salvas e parar as recargas vinculadas a elas?')) {
    send('forget').then(() => window.close()).catch(report)
  }
}
$('file').onchange = () => {
  const file = $('file').files[0]
  sound = ''
  if (!file || file.size > 409600) return report('Selecione um áudio de até 400 KB.')
  const reader = new FileReader()
  reader.onload = () => {
    try { sound = localSound(reader.result); report('') } catch (err) { report(err) }
  }
  reader.onerror = () => report('Não foi possível ler o áudio.')
  reader.readAsDataURL(file)
}
$('play').onclick = async () => {
  const selected = options().sound
  if (!selected || !await play(selected)) report('Não foi possível tocar o áudio.')
}
open().catch(report)
