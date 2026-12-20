// Funções independentes, executadas no mundo isolado apenas na aba autorizada.
export function listen(enabled) {
  globalThis.blueKeys?.abort()
  if (!enabled) return
  const controller = globalThis.blueKeys = new AbortController()
  let last = -Infinity
  const activity = event => {
    if (!event.isTrusted || performance.now() - last <= 150) return
    last = performance.now()
    // O valor da tecla e o conteúdo do campo nunca saem da página.
    chrome.runtime.sendMessage({type:'typing'}).catch(() => controller.abort())
  }
  for (const name of ['keypress','input']) {
    document.addEventListener(name,activity,{signal:controller.signal,capture:true})
  }
}

export function inspectPage(url, type, value) {
  if (location.href !== url) return 'changed'
  if (type === 'click' || type === 'check') {
    const matches = document.querySelectorAll(value)
    if (matches.length !== 1 || typeof matches[0].click !== 'function') return false
    if (type === 'click') matches[0].click()
    return true
  }
  if (type === 'css') return Boolean(document.querySelector(value))
  const text = document.body?.innerText || ''
  if (type === 'regex') return new RegExp(value, 'i').test(text)
  return text.toLocaleLowerCase().includes(value.toLocaleLowerCase())
}

export function pick() {
  globalThis.bluePick?.abort()
  const controller = globalThis.bluePick = new AbortController()
  const opts = {signal:controller.signal, capture:true}
  const prior = document.documentElement.style.cursor
  document.documentElement.style.cursor = 'crosshair'
  controller.signal.onabort = () => { document.documentElement.style.cursor = prior }
  setTimeout(() => controller.abort(), 30000)
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') controller.abort()
  }, opts)
  window.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    controller.abort()
    const parts = []
    for (let node = event.target; node; node = node.parentElement) {
      const id = node.id && '#' + CSS.escape(node.id)
      if (id && document.querySelectorAll(id).length === 1) {
        parts.unshift(id)
        break
      }
      const position = node.parentElement ? Array.from(node.parentElement.children).indexOf(node) + 1 : 1
      parts.unshift(CSS.escape(node.localName) + ':nth-child(' + position + ')')
    }
    chrome.runtime.sendMessage({type:'picked', selector:parts.join(' > ')})
  }, opts)
}

export async function play(sound) {
  try {
    if (sound !== 'tone') {
      await new Audio(sound).play()
      return true
    }
    const ctx = new AudioContext()
    if (ctx.state !== 'running') {
      await ctx.close()
      return false
    }
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 740
    gain.gain.setValueAtTime(0.09, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32)
    osc.connect(gain).connect(ctx.destination)
    osc.onended = () => ctx.close()
    osc.start()
    osc.stop(ctx.currentTime + 0.33)
    return true
  } catch {
    return false
  }
}
