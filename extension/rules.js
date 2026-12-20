export const defaults = {
  seconds: 10, site: false, random: false, cache: false, long: false,
  notify: false, pattern: '', mode: 'text', absent: false, stopOnMatch: false,
  notifyDelay: 0, sound: '', all: false, click: false, selector: '', after: false,
  clickDelay: 0, rotate: false, urls: '', scheduled: false, times: '', remember: false
}

export function web(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

export function matches(job, url) {
  if (!web(url)) return false
  return job.options.site ? new URL(url).origin === new URL(job.url).origin : url === job.url
}

function lines(value) {
  return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
}

export function normalizeTimes(value) {
  const times = lines(value).map(line => {
    const parts = /^(\d{1,2}):([0-5]\d)\s*(am|pm)?$/i.exec(line)
    if (!parts) throw new Error('Use horários como 08:30 ou 2:15 pm.')
    let hour = Number(parts[1])
    if (parts[3]) {
      if (hour < 1 || hour > 12) throw new Error('Use 1 a 12 com AM/PM.')
      hour = hour % 12 + (/pm/i.test(parts[3]) ? 12 : 0)
    }
    if (hour > 23) throw new Error('Horário fora do dia.')
    return String(hour).padStart(2, '0') + ':' + parts[2]
  })
  if (!times.length) throw new Error('Informe pelo menos um horário.')
  return [...new Set(times)].sort().join('\n')
}

export function localSound(value) {
  if (!value || value === 'tone') return value
  if (value.length > 560000 || !/^data:audio\/(?:mpeg|wav|x-wav|ogg);base64,[A-Za-z0-9+/]+=*$/.test(value)) {
    throw new Error('Escolha um áudio local MP3, WAV ou OGG de até 400 KB.')
  }
  return value
}

function integer(value, min, max, label) {
  const n = Number(value)
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(label + ' deve ser inteiro de ' + min + ' a ' + max + '.')
  }
  return n
}

export function validate(raw) {
  const o = {...defaults, ...raw}
  o.seconds = integer(o.seconds, 1, 2147483, 'Intervalo')
  if (o.scheduled) o.times = normalizeTimes(o.times)
  if (o.scheduled && o.random) throw new Error('Escolha horários ou intervalo aleatório.')
  if ([o.all, o.click, o.rotate].filter(Boolean).length > 1) {
    throw new Error('Escolha apenas uma ação entre todas as abas, clique e lista de URLs.')
  }
  if (o.rotate) {
    if (o.site || o.notify) throw new Error('A lista de URLs requer escopo por página e notificações desligadas.')
    const pages = lines(o.urls).map(s => /^[a-z][a-z\d+.-]*:/i.test(s) ? s : 'https://' + s)
    if (!pages.length || !pages.every(web)) throw new Error('Use URLs HTTP ou HTTPS sem credenciais, uma por linha.')
    o.urls = pages.map(url => new URL(url).href).join('\n')
  }
  if (o.click) {
    if (o.site) throw new Error('Restrinja cliques à página selecionada.')
    o.selector = o.selector.trim()
    if (!o.selector || o.selector.length > 1024) throw new Error('Informe um seletor CSS válido.')
    o.clickDelay = o.after ? integer(o.clickDelay || 0, 0, 3600, 'Atraso do clique') : 0
  }
  if (o.notify) {
    o.pattern = o.pattern.trim()
    if (!o.pattern || o.pattern.length > 512) throw new Error('Informe um padrão de até 512 caracteres.')
    if (o.mode === 'regex') {
      try { new RegExp(o.pattern, 'i') } catch { throw new Error('Expressão regular inválida.') }
    }
    o.notifyDelay = integer(o.notifyDelay || 0, 0, 3600, 'Atraso da busca')
    o.sound = localSound(o.sound)
  }
  if (o.remember && (o.all || o.click || o.rotate || o.cache || o.notify)) {
    throw new Error('A retomada automática permite apenas recargas simples, aleatórias ou por horário.')
  }
  return o
}

export function permissions(o, url) {
  const permissions = []
  if (o.cache) permissions.push('browsingData')
  if (o.notify) permissions.push('notifications')
  if (o.all || (o.rotate && lines(o.urls).some(v => new URL(v).origin !== new URL(url).origin))) {
    permissions.push('tabs')
  }
  const origins = o.remember ? [new URL(url).protocol + '//' + new URL(url).hostname + '/*'] : []
  return {permissions, origins}
}

export function nextAt(o, now, first = false, random = Math.random) {
  if (o.scheduled) {
    const candidates = lines(o.times).map(time => {
      const [hours, minutes] = time.split(':').map(Number)
      const date = new Date(now)
      date.setHours(hours, minutes, 0, 0)
      if (+date <= now) date.setDate(date.getDate() + 1)
      return +date
    })
    return Math.min(...candidates)
  }
  let interval = o.seconds
  if (o.random && !first) {
    const max = interval <= 5 ? 60 : interval
    interval = 5 + Math.floor(random() * (max - 4))
  }
  return now + interval * 1000
}

export function badge(job, now) {
  const seconds = Math.max(0, Math.round((job.next - now) / 1000))
  return seconds < (job.options.long ? 10000 : 10) ? String(seconds) : ''
}

// Somente opções simples são elegíveis para persistência em disco.
export function simple(o) {
  return {seconds:o.seconds, site:o.site, random:o.random, long:o.long,
    scheduled:o.scheduled, times:o.scheduled ? o.times : '', remember:o.remember}
}

export async function keyFor(url, site) {
  const value = site ? 'origin:' + new URL(url).origin : 'page:' + url
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return 'rule-' + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('')
}
