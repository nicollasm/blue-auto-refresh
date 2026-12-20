import {lab,until} from './lab.mjs'
import {controls} from './ui.mjs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'

await lab(async ctx => {
  const {page,send,sw,targets,attach} = ctx
  const {view,change,count,start,stop,state,active} = controls(ctx)
  const a = await page('/one')
  const ui = await view(a)
  const id = await active()
  // Envia a requisição sem pedir a permissão opcional. O worker deve recusá-la.
  const denied = await ui.run(`chrome.runtime.sendMessage({type:'start',id:${id},url:${JSON.stringify(ctx.base+'/one')},
    options:{seconds:1,all:true}})`)
  assert.match(denied.error,/Permissão/)
  assert.equal((await state(id)).job,undefined)
  await change(ui,{click:true,selector:'#inexistente'})
  await ui.run("document.querySelector('#start').click()")
  await until(()=>ui.run("document.querySelector('#error').textContent.includes('seletor')"),'seletor inexistente')
  assert.equal((await state(id)).job,undefined)
  await ui.run('window.close()')
  await until(async()=>!(await targets()).some(t=>t.targetId===ui.targetId),'fechar')
  assert.equal(count('/one'),1)
  console.log('worker sem concessão e seletor inexistente rejeitados sem ativação')
  await start(a,{seconds:5})
  const original = sw.targetId
  await sw.run("globalThis.labMarker='before'")
  await send('Target.closeTarget',{targetId:original})
  await until(async()=>!(await targets()).some(t=>t.targetId===original),'encerrar worker')
  await until(()=>count('/one')===2,'primeira recarga após reinício',8000)
  const next = await until(async()=>(await targets()).find(t=>t.type==='service_worker' && t.url.endsWith('/worker.js')),'worker ativo')
  const resumed = await attach(next.targetId)
  assert.equal(await resumed.run("typeof globalThis.labMarker"),"undefined")
  assert.equal(await resumed.run("chrome.storage.session.get(null).then(v=>Object.values(v).filter(s=>s.job).length)"),1)
  await stop(a)
  await sleep(5400)
  assert.equal(count('/one'),2)
  console.log('worker recriado pelo alarme, ciclo preservado e Stop sem recarga tardia')
})
