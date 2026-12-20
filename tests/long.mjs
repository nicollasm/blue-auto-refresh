import {lab,until} from './lab.mjs'
import {controls} from './ui.mjs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'

await lab(async ctx => {
  const {page,events,sw} = ctx
  const {start,stop,count,state} = controls(ctx)
  const tab = await page('/one')
  const begin = performance.now()
  const id = await start(tab,{seconds:60})
  const afterStart = performance.now()
  assert.equal(await sw.run(`chrome.action.getBadgeText({tabId:${id}})`),'')
  const scheduled = await page('/time')
  const deadline = new Date(Date.now()+70000)
  deadline.setSeconds(0,0)
  const at = deadline.toTimeString().slice(0,5)
  const target = performance.now()+deadline.getTime()-Date.now()
  const timeId = await start(scheduled,{scheduled:true,times:at})
  assert.equal((await state(timeId)).job.next,deadline.getTime())
  await until(()=>count('/time')>=2 && count('/one')>=2,'horário e intervalo de um minuto',75000)
  await sleep(1700)
  assert.equal(count('/time'),2)
  assert.equal(count('/one'),2)
  const minute = events.findLast(e=>e.path==='/one').at
  const delay = events.findLast(e=>e.path==='/time').at-target
  assert.ok(minute-begin>=59500 && minute-afterStart<=62000)
  assert.ok(delay>=-50 && delay<2300)
  assert.ok((await state(timeId)).job.next>deadline.getTime()+22*3600000)
  console.log('60 s (ms em relação à confirmação de Start)',Math.round(minute-afterStart),
    'horário local',at,'atraso (ms)',Math.round(delay),'sem repetição e com próximo dia agendado')
  await stop(tab)
  await stop(scheduled)
})
