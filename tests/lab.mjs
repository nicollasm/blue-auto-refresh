import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, cp, rm, readFile, writeFile } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const brave = join(process.env.ProgramFiles, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')

export async function until(check, label, ms = 6000) {
  const start = Date.now()
  do {
    const result = await check()
    if (result) return result
    await sleep(60)
  } while (Date.now() - start < ms)
  throw new Error('Tempo esgotado: ' + label)
}

// Só há comunicação pelos dois pipes privados deste processo filho.
function protocol(child) {
  let seq = 0, buffer = ''
  const requests = new Map()
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    const frames = (buffer + chunk).split('\0')
    buffer = frames.pop()
    for (const frame of frames) {
      const { id, result, error } = JSON.parse(frame)
      requests.get(id)?.(result, error)
    }
  })
  return (method, params = {}, sessionId) => new Promise((fulfill, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      requests.delete(id)
      reject(new Error('Sem resposta do Brave: ' + method))
    }, 8000)
    requests.set(id, (value, error) => {
      clearTimeout(timer)
      requests.delete(id)
      if (error) reject(new Error(method + ': ' + error.message + ' ' + (error.data || '')))
      else fulfill(value)
    })
    child.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0')
  })
}

export async function lab(test, reference = false, granted = false, {native = false} = {}) {
  if (native) assert.ok(!reference && !granted, 'O diálogo deve usar o manifesto original da Blue Auto Refresh')
  const work = await mkdtemp(join(tmpdir(), 'blue-auto-refresh-'))
  const profile = join(work, 'profile')
  const events = []
  const deny = createServer((_req, res) => res.writeHead(403).end())
  deny.on('connect', (_req, socket) => socket.destroy())
  const server = createServer((req, res) => {
    if (req.url === '/favicon.ico') return res.writeHead(204).end()
    if (!['/one','/other','/two','/three','/notify','/click','/time','/cache'].includes(req.url)) {
      return res.writeHead(404).end()
    }
    events.push({path: req.url, at: performance.now()})
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'})
    res.end('<!doctype html><title>Laboratório</title><h1>Teste local</h1><input><button id="go" onclick="this.textContent=Number(this.textContent)+1">0</button>')
  })
  let child, send, closed
  try {
    let dir = resolve(root, 'extension')
    if (reference) {
      // Somente uma cópia de laboratório fornecida separadamente. Nunca procurar perfis.
      const source = join(root,'.ops','reference-6.5')
      const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'))
      assert.equal(manifest.name, 'Easy Auto Refresh')
      assert.equal(manifest.version, '6.5')
      dir = join(work, 'reference')
      await mkdir(dir)
      for (const file of ['manifest.json','popup.html','background.html','scripts','css','images']) {
        await cp(join(source, file), join(dir, file), {recursive: true})
      }
    }
    if (granted) {
      assert.ok(!reference)
      const copy = join(work,'granted')
      await cp(dir,copy,{recursive:true})
      dir = copy
      // Headless não interage com a caixa de permissão. Só a cópia ganha concessões.
      const path = join(dir,'manifest.json')
      const manifest = JSON.parse(await readFile(path,'utf8'))
      manifest.permissions.push(...manifest.optional_permissions)
      delete manifest.optional_permissions
      manifest.host_permissions = ['http://127.0.0.1/*']
      delete manifest.optional_host_permissions
      await writeFile(path,JSON.stringify(manifest))
    }
    deny.listen(0, '127.0.0.1')
    await once(deny,'listening')
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port
    child = spawn(brave, [
      '--user-data-dir=' + profile, '--remote-debugging-pipe',
      ...(native ? ['--force-renderer-accessibility','--window-size=900,720','--disable-background-mode',
        '--disable-domain-reliability','--no-pings',
        '--disable-default-apps','--disable-component-extensions-with-background-pages',
        '--disable-features=MediaRouter,OptimizationHints,AutofillServerCommunication,Translate',
        '--metrics-recording-only'] : ['--headless=new']),
      '--enable-unsafe-extension-debugging', '--disable-extensions-except=' + dir, '--load-extension=' + dir,
      '--no-first-run','--no-default-browser-check','--disable-background-networking',
      '--disable-component-update','--disable-sync','--disable-quic','--disable-breakpad','--mute-audio',
      '--proxy-server=http://127.0.0.1:' + deny.address().port,
      '--proxy-bypass-list=<-loopback>;127.0.0.1:' + server.address().port,
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'
    ], {windowsHide:true, stdio:['ignore','ignore','ignore','pipe','pipe']})
    closed = new Promise(done => child.once('exit', () => done(true)))
    await once(child, 'spawn')
    send = protocol(child)
    const {product} = await send('Browser.getVersion')
    console.log(product, reference ? 'referência' : 'azul')
    const targets = async () => (await send('Target.getTargets')).targetInfos
    async function attach(targetId) {
      const {sessionId} = await send('Target.attachToTarget', {targetId,flatten:true})
      const call = (method, params) => send(method, params, sessionId)
      const run = async expression => {
        const {result,exceptionDetails} = await call('Runtime.evaluate', {
          expression, returnByValue:true, awaitPromise:true, userGesture:true
        })
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text)
        return result.value
      }
      return {targetId, call, run}
    }
    async function page(path) {
      const {targetId} = await send('Target.createTarget',{url:base+path})
      const tab = await attach(targetId)
      await until(() => tab.run("document.readyState === 'complete' && !!document.querySelector('#go')"), 'página local')
      return tab
    }
    const worker = await until(async () => (await targets()).find(t =>
      t.type === 'service_worker' && t.url.endsWith(reference ? '/scripts/background.js' : '/worker.js')), 'worker')
    const id = new URL(worker.url).hostname
    const sw = await attach(worker.targetId)
    await until(()=>sw.run("typeof chrome !== 'undefined' && !!chrome.runtime?.id").catch(()=>false),'inicialização do worker')
    async function popup(tab) {
      await send('Target.activateTarget',{targetId:tab.targetId})
      // Receber a requisição HTTP não implica que o novo documento já foi confirmado.
      const match = await until(async () => {
        const tabUrl = await tab.run("document.readyState==='complete' && document.querySelector('#go') && location.href").catch(()=>null)
        if (!tabUrl || !tabUrl.startsWith(base+'/')) return
        const {targetInfos} = await send('Target.getTargets',{filter:[{type:'tab'}]})
        const hits = targetInfos.filter(t=>t.url===tabUrl)
        assert.ok(hits.length<=1,'Alvo de laboratório ambíguo')
        return hits[0]
      },'documento e aba locais prontos')
      await send('Extensions.triggerAction',{id,targetId:match.targetId})
      const info = await until(async () => (await targets()).find(t =>
        t.url === 'chrome-extension://' + id + '/popup.html'), 'popup')
      const ui = await attach(info.targetId)
      await until(() => ui.run("document.readyState === 'complete' && !!document.querySelector('#interval')"),'formulário')
      return ui
    }
    await test({base,events,send,sw,targets,attach,page,popup,id,
      ...(native ? {browserPid:child.pid, profile} : {})})
  } finally {
    server.close()
    server.closeAllConnections()
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      if (send) await Promise.race([closed,send('Browser.close').catch(() => {})])
      const exited = () => Promise.race([closed, sleep(3500, false, {ref:false})])
      if (!await exited()) {
        if (!child.kill() || !await exited()) throw new Error('Perfil temporário preservado. Brave de teste ainda em execução.')
      }
    }
    deny.close()
    deny.closeAllConnections()
    // Criado exclusivamente por mkdtemp acima. Nunca recebe pasta do usuário.
    assert.equal(dirname(work), resolve(tmpdir()))
    assert.ok(work.startsWith(join(tmpdir(), 'blue-auto-refresh-')))
    await rm(work, {recursive:true, force:true, maxRetries:8, retryDelay:250})
    if (native) console.log('Processo do laboratório encerrado e perfil temporário removido.')
  }
}
