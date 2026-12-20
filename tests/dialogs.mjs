import {lab,until} from './lab.mjs'
import {controls} from './ui.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import assert from 'node:assert/strict'

const script = fileURLToPath(new URL('./dialog.ps1',import.meta.url))
const options = {
  tabs: {all:true},
  origin: {remember:true},
  notifications: {notify:true,pattern:'texto-ausente-para-nao-exibir-aviso-no-Windows'},
  browsingData: {cache:true}
}
const interrupt = process.argv.find(v=>['--stop-pending','--restart-pending'].includes(v))
const direct = process.argv.includes('--allow-first') || !!interrupt
const selected = process.argv.slice(2).filter(value=>value!=='--allow-first' && value!==interrupt)
const tests = selected.length ? selected : interrupt ? ['tabs'] : Object.keys(options)
if (interrupt) assert.deepEqual(tests,['tabs'])
const lost = []

// Eventos enviados ao alvo CDP do popup, nunca ao teclado ou mouse do desktop.
async function clickStart(ui) {
  const point = await ui.run(`(() => {
    const r = document.querySelector('#start').getBoundingClientRect()
    return {x:r.x+r.width/2, y:r.y+r.height/2}
  })()`)
  for (const type of ['mousePressed','mouseReleased']) {
    await ui.call('Input.dispatchMouseEvent',{...point,type,button:'left',clickCount:1})
  }
}

for (const kind of tests) {
  assert.ok(Object.hasOwn(options,kind))
  console.log('Permissão',kind)
  await lab(async ctx=>{
    const {browserPid,profile,sw,targets,events} = ctx
    const {view,change,active,state,count} = controls(ctx)
    const expected = kind==='origin' ? {origins:['http://127.0.0.1/*']} : {permissions:[kind]}
    const granted = () => sw.run('chrome.permissions.contains('+JSON.stringify(expected)+')')
    const snapshot = async () => {
      const perms = await sw.run('chrome.permissions.getAll()')
      const jobs = await sw.run('chrome.storage.session.get(null).then(v=>Object.values(v).filter(s=>s.job).length)')
      const on = !!(await state(tabId)).job
      assert.equal(jobs,Number(on),'quantidade de ciclos no perfil')
      return {granted:await granted(), origins:perms.origins, optional:perms.permissions.filter(p=>Object.hasOwn(options,p)),
        on, alarms:await sw.run('chrome.alarms.getAll().then(v=>v.length)'),
        counts:[count('/one'),count('/other')]}
    }
    const a=await ctx.page('/one')
    await ctx.page('/other')
    const values = {seconds:2,long:true,...options[kind]}
    const checkValues = actual => {
      for (const [key,value] of Object.entries(values)) assert.equal(actual[key],value,key)
    }
    async function checkForm(ui,status) {
      const form = await ui.run(`(() => {
        const f = document.querySelector('form')
        const values = {}
        for (const key of ${JSON.stringify(Object.keys(values))}) {
          const el = f.elements.namedItem(key)
          values[key] = el.type === 'checkbox' ? el.checked : el.value
        }
        values.seconds = Number(values.seconds)
        return {values,status:document.querySelector('#status').textContent}
      })()`)
      checkValues(form.values)
      assert.equal(form.status,status)
    }
    let tabId, denied = false
    const ask = async decision => {
      const ui=await view(a)
      tabId=await active()
      if (denied) {
        await checkForm(ui,'OFF')
        console.log('rascunho preservado após Negar, repetindo sem preencher novamente')
      } else await change(ui,values)
      const before=await snapshot()
      console.log('antes',before)
      assert.equal(before.granted,false)
      assert.equal(before.on,false)
      assert.equal(before.alarms,0)
      await clickStart(ui)
      await sleep(700)
      const visible = (await targets()).some(t=>t.targetId===ui.targetId)
      const pending = await snapshot()
      if (pending.granted || pending.on) {
        assert.ok(!interrupt)
        console.log('sem intervenção',pending)
        assert.equal(kind,'browsingData','concessão inesperada sem escolha')
        assert.ok(pending.granted && pending.on)
        return 'auto'
      }
      assert.equal(pending.alarms,0)
      assert.deepEqual(pending.counts,before.counts)
      checkValues((await state(tabId)).draft)
      assert.equal(visible,false,'o popup deve ter fechado durante o diálogo')
      if (interrupt==='--stop-pending') {
        // A caixa é modal. Envie o mesmo comando de Stop de outro documento da extensão.
        const url = 'chrome-extension://' + ctx.id + '/popup.html'
        const {targetId} = await ctx.send('Target.createTarget',{url,background:true})
        const background = await ctx.attach(targetId)
        await until(()=>background.run("location.href==="+JSON.stringify(url)+" && document.readyState==='complete'"),'documento da extensão')
        const stop = {type:'stop',id:tabId,url:ctx.base+'/one'}
        assert.deepEqual(await background.run('chrome.runtime.sendMessage('+JSON.stringify(stop)+')'),{})
        console.log('Stop recebido pelo worker durante o pedido')
      }
      if (interrupt==='--restart-pending') {
        await sw.run('globalThis.marker=true')
        await ctx.send('Target.closeTarget',{targetId:sw.targetId})
        await until(async()=>!(await targets()).some(t=>t.targetId===sw.targetId),'encerrar worker')
        console.log('Worker encerrado antes da decisão')
      }
      const {stdout}=await promisify(execFile)('pwsh.exe',['-NoProfile','-NonInteractive','-File',script,
        '-BrowserPid',String(browserPid),'-ProfilePath',profile,'-Kind',kind,'-Decision',decision],
        {windowsHide:true,timeout:15000})
      const result=JSON.parse(stdout)
      assert.equal(result.action,decision)
      assert.equal(result.title,'A extensão "Blue Auto Refresh" solicitou permissões adicionais.')
      console.log('diálogo',result.text,'→',result.action,'popup antes da escolha',visible)
      await sleep(2600)
      if (interrupt==='--restart-pending') {
        const target = await until(async()=>(await targets()).find(t=>t.type==='service_worker' &&
          t.url==='chrome-extension://'+ctx.id+'/worker.js'),'reinício do worker')
        Object.assign(sw,await ctx.attach(target.targetId))
        assert.equal(await sw.run('typeof globalThis.marker'),'undefined')
      }
      const after=await snapshot()
      console.log('após a decisão',after)
      assert.deepEqual(await sw.run("chrome.storage.session.get('provisional')"),{})
      if (interrupt) {
        assert.equal(after.granted,false)
        assert.equal(after.on,false)
        assert.equal(after.alarms,0)
        assert.deepEqual(after.counts,before.counts)
        checkValues((await state(tabId)).draft)
        await sleep(2300)
        assert.deepEqual(await snapshot(),after)
        console.log(interrupt,'Permitir tardio sem ciclo, alarme, recarga ou acesso residual')
        return 'cancel'
      }
      const allowed = decision==='Permitir'
      assert.equal(after.granted,allowed)
      if (!allowed) {
        denied = true
        assert.equal(after.on,false)
        assert.equal(after.alarms,0)
        assert.deepEqual(after.counts,before.counts)
        if ((await targets()).some(t=>t.targetId===ui.targetId)) {
          console.log('mensagem',await ui.run('document.querySelector("#error").textContent'))
          await ui.run('window.close()')
        }
      }
      return allowed?'allow':'deny'
    }
    if (direct) await ask('Permitir')
    else if (await ask('Negar')==='deny') await ask('Permitir')
    if (interrupt) return
    assert.equal(await granted(),true)
    const beforeRun = await snapshot()
    assert.deepEqual(beforeRun.origins,expected.origins || [])
    assert.deepEqual(beforeRun.optional,expected.permissions || [])
    if (!beforeRun.on) {
      lost.push(kind)
      console.error('O primeiro Start não criou ciclo. Sem segunda tentativa.')
      return
    }
    checkValues((await state(tabId)).job.options)
    assert.equal(beforeRun.alarms,1)
    await until(()=>count('/one')>=2 && (kind!=='tabs'||count('/other')>=2),'recarga com concessão')
    const running = await snapshot()
    console.log('em execução',running)
    assert.ok(running.on && running.alarms===1)
    if (kind!=='tabs') assert.equal(count('/other'),1)
    if (kind==='origin') {
      const duplicate = await ctx.page('/one')
      await until(()=>duplicate.run("performance.getEntriesByType('navigation')[0]?.type==='reload'").catch(()=>false),'retomada sem gesto na segunda aba')
      await ctx.send('Target.closeTarget',{targetId:duplicate.targetId})
      console.log('retomou na segunda aba sem gesto')
    }
    const on = await view(a)
    await checkForm(on,'ON')
    await on.run("document.querySelector('#stop').click()")
    await until(async()=>!(await targets()).some(t=>t.targetId===on.targetId),'fechar após Stop')
    await sleep(300)
    const stopped=await snapshot()
    console.log('Stop',stopped)
    assert.equal(stopped.on,false)
    assert.equal(stopped.alarms,0)
    assert.equal(stopped.granted,kind==='notifications')
    const total=events.length
    await sleep(4400)
    assert.equal(events.length,total)
    const final = await snapshot()
    assert.ok(!final.on && final.alarms===0)
    assert.deepEqual(await sw.run("chrome.storage.session.get('provisional')"),{})
    assert.deepEqual(final,stopped)
    console.log('Stop confirmado por 2 intervalos, sem reativação')
  },false,false,{native:true})
}

// Concluir a matriz e sempre limpar os perfis antes de sinalizar a regressão.
if (lost.length) {
  console.error('Start perdido após Permitir em: '+lost.join(', '))
  process.exitCode=1
}
