import {lab,until} from './lab.mjs'
import {controls} from './ui.mjs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'

// Cópia descartável e permissões pré-concedidas. O despacho de avisos é interceptado
// para não mostrar notificações no Windows, nem tocar áudio fora do processo isolado.
await lab(async ctx => {
  const {page,base,send,sw} = ctx
  const {start,stop,count,state} = controls(ctx)
  await sw.run(`globalThis.alerts=[];chrome.notifications.create=async (id,options)=>{
    alerts.push(options.message);return id
  }; true`)
  const a = await page('/notify')
  const id = await start(a,{seconds:2,notify:true,pattern:'teste local',stopOnMatch:true,notifyDelay:1})
  await until(async()=>!(await state(id)).job,'parar depois de avisar',7200)
  assert.equal(count('/notify'),2)
  assert.deepEqual(await sw.run('alerts'),['A condição procurada foi encontrada.'])
  await start(a,{seconds:2,notify:true,mode:'regex',pattern:'^ausente[0-9]+',absent:true,stopOnMatch:true,notifyDelay:0})
  await until(async()=>!(await state(id)).job,'regex ausente')
  assert.equal(await sw.run('alerts.length'),2)
  await start(a,{seconds:2,notify:true,mode:'css',pattern:'#go',absent:false,stopOnMatch:true})
  await until(async()=>!(await state(id)).job,'seletor presente')
  assert.equal(await sw.run('alerts.length'),3)
  console.log('três notificações interceptadas, texto, ausência por regex, CSS e parada OK')
  const b = await page('/cache')
  await sw.run(`globalThis.cacheCalls=0;const originalCache=chrome.browsingData.removeCache.bind(chrome.browsingData);
    chrome.browsingData.removeCache=async filter=>{await originalCache(filter); cacheCalls++}; true`)
  await start(b,{seconds:3,cache:true})
  await until(()=>count('/cache')===2,'limpeza de cache')
  assert.equal(await sw.run('cacheCalls'),1)
  await stop(b)
  console.log('remoção de cache concluída pela API antes da recarga')
  const c = await page('/one')
  await start(c,{seconds:3,all:true})
  await until(()=>count('/one')===2 && count('/cache')===3 && count('/notify')===5,'todas as abas locais')
  await stop(c)
  console.log('todas as abas da janela OK')
  const r = await page('/other')
  const savedId = await start(r,{seconds:3,remember:true})
  await r.call('Page.navigate',{url:base+'/three'})
  await until(async()=>!(await state(savedId)).job,'saída de regra salva')
  await r.call('Page.navigate',{url:base+'/other'})
  await until(async()=>Boolean((await state(savedId)).job),'volta à URL salva')
  await until(()=>count('/other')===3,'recarga após voltar')
  await send('Target.closeTarget',{targetId:r.targetId})
  const again = await page('/other')
  await until(()=>count('/other')===5,'regra em outra aba')
  await stop(again)
  await sleep(3400)
  assert.equal(count('/other'),5)
  assert.equal(await sw.run('chrome.storage.local.get(null).then(x=>Object.values(x).filter(v=>v.remember).length)'),0)
  console.log('retomada por URL, outra aba, Stop remove a regra OK')
}, false, true)
