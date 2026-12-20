import {until} from './lab.mjs'
import assert from 'node:assert/strict'

export function controls({popup,targets,events,sw}) {
  const count = path => events.filter(e=>e.path===path).length
  const state = id => sw.run(`chrome.storage.session.get('tab-${id}').then(v=>v['tab-${id}']||{})`)
  const active = () => sw.run('chrome.tabs.query({active:true,currentWindow:true}).then(([t])=>t.id)')
  async function view(tab) {
    const ui = await popup(tab)
    await until(()=>ui.run('!document.querySelector("#start").disabled || document.querySelector("#error").textContent'),'inicialização')
    const error = await ui.run('document.querySelector("#error").textContent')
    assert.equal(error,'')
    return ui
  }
  async function change(ui,values) {
    await ui.run(`(() => {
      const f=document.querySelector('form')
      for (const [name,val] of Object.entries(${JSON.stringify(values)})) {
        const el=f.elements.namedItem(name)
        if (typeof val==='boolean') el.checked=val
        else el.value=val
        el.dispatchEvent(new Event("change",{bubbles:true}))
      }
    })()`)
  }
  async function press(ui,button) {
    await ui.run(`document.querySelector('#${button}').click()`)
    // Não avaliar JS no contexto que está sendo destruído por window.close().
    await until(async () => !(await targets()).some(t=>t.targetId===ui.targetId),
      button+' fecha o popup').catch(async error=>{
      const feedback = await ui.run("document.querySelector('#error')?.textContent").catch(()=>null)
      throw feedback ? new Error(feedback) : error
    })
  }
  async function start(tab,values) {
    const ui = await view(tab)
    await change(ui,values)
    const id = await active()
    await press(ui,'start')
    assert.ok((await state(id)).job)
    return id
  }
  const stop = async tab => press(await view(tab),'stop')
  return {view,change,press,start,stop,count,state,active}
}
