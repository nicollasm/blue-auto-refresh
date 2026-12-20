import { lab, until } from './lab.mjs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'

await lab(async ({page,popup,events,sw,targets}) => {
  const tab = await page('/one')
  const ui = await popup(tab)
  await until(() => ui.run('document.querySelector("#chkDomain").disabled'), 'perfil sem registro')
  const initial = await ui.run(`(() => {
    document.querySelector('#advancedOptionsDiv').click()
    return [document.querySelector('#interval').value,document.querySelector('#status').innerText,
      [...document.querySelectorAll('#advancedOptions input[type=checkbox]:disabled')].map(el=>el.id)]
  })()`)
  console.log(initial)
  assert.deepEqual(initial.slice(0,2),['10','OFF'])
  assert.equal(initial[2].length,9)
  await ui.run('document.querySelector("#interval").value="0";document.querySelector("#btnStart").click()')
  assert.equal(await ui.run('document.querySelector("#interval").classList.contains("error")'),true)
  const first = events.length
  const start = performance.now()
  await ui.run('document.querySelector("#interval").value="3";document.querySelector("#btnStart").click()')
  await until(async () => !(await targets()).some(t=>t.targetId===ui.targetId),'fechamento do popup')
  await sleep(1250)
  const badge = await sw.run('chrome.tabs.query({active:true,currentWindow:true}).then(([t])=>chrome.action.getBadgeText({tabId:t.id}))')
  console.log('badge',badge)
  await until(()=>events.length>=first+2,'duas recargas',8500)
  const reloads = events.slice(first)
  assert.ok(reloads.every(e=>e.path==='/one'))
  console.log('recargas (ms)',reloads.map(e=>Math.round(e.at-start)))
  assert.ok(Math.abs(reloads[0].at-start-3000)<900)
  assert.ok(Math.abs(reloads[1].at-reloads[0].at-3000)<900)
  const stop = await popup(tab)
  await until(()=>stop.run('document.querySelector("#status").innerText==="ON"'),'ON')
  assert.equal(await stop.run('document.querySelector("#interval").value'),'3')
  await stop.run('document.querySelector("#btnStop").click()')
  const count = events.length
  await sleep(3600)
  assert.equal(events.length,count)
  console.log('Stop confirmado')
  async function control(value, button) {
    const view = await popup(tab)
    await until(() => view.run('document.querySelector("#chkDomain").disabled'), 'opções')
    await view.run(`document.querySelector("#interval").value="${value}";document.querySelector("#btn${button}").click()`)
    await until(async () => !(await targets()).some(t=>t.targetId===view.targetId),'fechar')
  }
  await control(4,'Start')
  await sleep(2100)
  const key = performance.now()
  await tab.call('Input.dispatchKeyEvent',{type:'char',text:'x'})
  await until(()=>events.length>count,'reinício pelo teclado')
  console.log('após tecla (ms)',events.at(-1).at-key)
  assert.ok(events.at(-1).at-key > 3300)
  const navigate = path => tab.call('Page.navigate',{url:new URL(path,eventsBase).href})
  const eventsBase = await tab.run('location.href')
  await navigate('/other')
  await sleep(4700)
  assert.equal(events.filter(e=>e.path==='/other').length,1)
  await navigate('/one')
  await until(()=>events.length>=count+4,'retomada pela URL')
  console.log('navegação e retorno',events.slice(count).map(e=>e.path))
  await control(60,'Start')
  const long = performance.now()
  const before = events.length
  await until(()=>events.length>before,'alarme de um minuto',68000)
  console.log('intervalo longo (ms)',events.at(-1).at-long)
  assert.equal(events.at(-1).path,'/one')
  assert.ok(Math.abs(events.at(-1).at-long-60000)<2000)
  await control(60,'Stop')
}, true)
