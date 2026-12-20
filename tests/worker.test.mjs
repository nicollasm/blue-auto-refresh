import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'

const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url)))
const callback = () => ({addListener(fn){this.fire=fn}})
function store() {
  const data = {}
  return {
    data,
    async get(keys) {
      if (!keys) return structuredClone(data)
      const result = {}
      for (const key of [keys].flat()) if (key in data) result[key] = structuredClone(data[key])
      return result
    },
    async set(changes) { Object.assign(data,structuredClone(changes)) },
    async remove(key) { delete data[key] },
    async clear() { for (const key of Object.keys(data)) delete data[key] }
  }
}
const empty = async () => {}
const base = 'https://example.test/'
async function setup(label) {
  const local = store(), session = store()
  const tab = {id:1,windowId:1,url:base+'a',status:'complete'}
  const grants = {origins:['https://example.test/*'], permissions:[]}
  const loads = []
  const alarms = new Map()
  globalThis.chrome = {
    action:{setIcon:empty,setBadgeText:empty,setTitle:empty,setBadgeBackgroundColor:empty},
    storage:{local,session},
    permissions:{onAdded:callback(),contains:async()=>true,getAll:async()=>structuredClone(grants),remove:async p=>{
      grants.origins = grants.origins.filter(v=>!p.origins.includes(v))
      grants.permissions = grants.permissions.filter(v=>!p.permissions.includes(v))
    }},
    tabs:{onUpdated:callback(),onRemoved:callback(),onReplaced:callback(),
      get:async()=>structuredClone(tab),reload:async id=>loads.push(id)},
    alarms:{get:async key=>alarms.get(key),clear:async key=>alarms.delete(key),
      create:async (key,value)=>alarms.set(key,value),onAlarm:callback()},
    runtime:{id:'fixture',getURL:()=> 'fixture://popup',onStartup:callback(),onMessage:callback(),getManifest:()=>manifest},
    scripting:{executeScript:async ()=>[{result:true}]}
  }
  await import('../extension/worker.js?case='+label)
  const request = (type,options,target=tab,ask=false)=>new Promise((resolve,reject)=>{
    chrome.runtime.onMessage.fire({type,id:target.id,url:target.url,options,ask},
      {id:'fixture',url:'fixture://popup'},r=>r.error?reject(new Error(r.error)):resolve(r))
  })
  const tick = async () => {
    chrome.alarms.onAlarm.fire({name:'blue-auto-refresh'})
    // Aguarda a fila mesmo se a navegação invalidou o endereço do popup antigo.
    await new Promise(done=>chrome.runtime.onMessage.fire({}, {id:'fixture'}, done))
  }
  return {request,tab,loads,grants,session,local,tick,alarms}
}

test('Stop remove regra e concessão do último site',async()=>{
  const {request,grants,local} = await setup('stop')
  await request('start',{remember:true})
  assert.equal(Object.keys(local.data).length,1)
  await request('stop')
  assert.deepEqual(local.data,{})
  assert.deepEqual(grants.origins,[])
})

test('mudança de URL durante a gravação cancela o efeito',async()=>{
  const {request,session,loads,tab,tick} = await setup('navigation')
  await request('start',{seconds:2})
  session.data['tab-1'].job.next=Date.now()-1
  const save = session.set
  session.set = async data => {
    await save(data)
    if (data['tab-1'].job?.last) tab.url=base+'b'
  }
  await tick()
  assert.deepEqual(loads,[])
  assert.equal(session.data['tab-1'].job,undefined)
})

test('atraso grande produz só um disparo, sem rajada ou duplicata',async()=>{
  const {request,session,loads,tick} = await setup('late')
  await request('start',{seconds:10})
  session.data['tab-1'].job.next=Date.now()-900000
  await Promise.all([tick(),tick()])
  assert.deepEqual(loads,[1])
  await request('stop')
  await tick()
  assert.deepEqual(loads,[1])
})

test('horário não dispara 25ms antes e não se repete no tick seguinte',async t=>{
  const due = +new Date(2026,11,20,8,30)
  let now = due-25
  t.mock.method(Date,'now',()=>now)
  const {request,session,loads,tick} = await setup('exact')
  await request('start',{scheduled:true,times:'08:30'})
  await tick()
  assert.deepEqual(loads,[])
  now = due
  await tick()
  now += 1000
  await tick()
  assert.deepEqual(loads,[1])
  assert.ok(session.data['tab-1'].job.next>now)
})

test('uma aba fechada durante o lote não impede as demais',async()=>{
  const {request,session,loads,tab,tick} = await setup('batch')
  const list = [tab,{...tab,id:2},{...tab,id:3}]
  chrome.tabs.query = async()=>list
  chrome.tabs.get = async id=>list.find(t=>t?.id===id)
  chrome.tabs.reload = async id=>{
    if (id===2) {list[1]=null;throw new Error('aba fechada')}
    loads.push(id)
  }
  await request('start',{all:true,seconds:2})
  session.data['tab-1'].job.next=0
  await tick()
  assert.deepEqual(loads,[1,3])
  assert.ok(session.data['tab-1'].job)
})

async function dialogs(label) {
  const fixture = await setup(label)
  const {request,grants,tab} = fixture
  const prompts = []
  grants.origins = []
  chrome.permissions.contains = async needed => ['origins','permissions'].every(
    kind => needed[kind].every(item => grants[kind].includes(item)))
  chrome.permissions.request = needed => new Promise((resolve,reject)=>{
    prompts.push({needed,reject,answer(yes) {
      if (yes) for (const kind of ['origins','permissions']) {
        grants[kind] = [...new Set([...grants[kind],...needed[kind]])]
      }
      if (yes) chrome.permissions.onAdded.fire?.(needed)
      resolve(yes)
    }})
  })
  const submit = (options,target=tab) => request('start',options,target,true)
  return {...fixture,prompts,submit}
}

test('Start aciona o diálogo no gesto e continua após o fechamento do popup',async()=>{
  const {submit,prompts,session,alarms,request} = await dialogs('gesture')
  const start = submit({all:true,seconds:7,long:true})
  assert.equal(prompts.length,1)
  assert.deepEqual(prompts[0].needed,{permissions:['tabs'],origins:[]})
  assert.equal((await request('view')).options.seconds,7)
  assert.equal(alarms.size,0)
  prompts[0].answer(true)
  await start
  const job = session.data['tab-1'].job
  assert.equal(job.options.seconds,7)
  assert.equal(job.options.all,true)
  assert.equal(job.options.long,true)
  assert.equal(alarms.size,1)
})

test('Stop não espera o diálogo nem deixa Permitir tardio religar', {timeout:2000}, async()=>{
  const {submit,prompts,request,alarms,grants,session,local,tick,loads} = await dialogs('late-allow')
  const start = submit({remember:true,seconds:2})
  assert.equal(prompts.length,1)
  await request('stop')
  prompts[0].answer(true)
  await assert.rejects(start,/cancelad/i)
  await tick()
  assert.equal(session.data['tab-1']?.job,undefined)
  assert.equal(alarms.size,0)
  assert.deepEqual(grants.origins,[])
  assert.deepEqual(local.data,{})
  assert.deepEqual(loads,[])
})

test('Negar e fechar o diálogo preservam o rascunho, sem ciclo ou repetição automática',async()=>{
  const {submit,prompts,request,session,local,alarms,loads,tick} = await dialogs('deny')
  const options = {notify:true,pattern:'aviso local',seconds:12,long:true}
  const first = submit(options)
  prompts[0].answer(false)
  await assert.rejects(first,/recusada/)
  assert.equal((await request('view')).options.pattern,'aviso local')
  const retry = submit(options)
  prompts[1].reject(new Error('diálogo fechado'))
  await assert.rejects(retry,/indisponível/)
  await tick()
  assert.equal(session.data['tab-1'].job,undefined)
  assert.equal(session.data['tab-1'].draft.seconds,12)
  assert.deepEqual(local.data,{})
  assert.deepEqual(loads,[])
  assert.equal(alarms.size,0)
  const allowed = submit(options)
  prompts[2].answer(true)
  await allowed
  assert.equal(session.data['tab-1'].job.options.pattern,'aviso local')
  assert.equal(alarms.size,1)
})

test('uma recusa ao editar o ciclo não troca a configuração ativa',async()=>{
  const {request,submit,prompts,session,tick,loads,alarms} = await dialogs('edit')
  await request('start',{seconds:17})
  const original = structuredClone(session.data['tab-1'].job)
  const edit = submit({all:true,seconds:3})
  prompts[0].answer(false)
  await assert.rejects(edit,/recusada/)
  assert.deepEqual(session.data['tab-1'].job,original)
  session.data['tab-1'].job.next=0
  await tick()
  assert.deepEqual(loads,[1])
  assert.equal(alarms.size,1)
})

test('a resposta antiga não vence um novo Start, nem a recusa mais recente', async()=>{
  for (const accept of [true,false]) {
    const {submit,prompts,session,grants,alarms} = await dialogs('race-'+accept)
    const original = submit({all:true,seconds:1})
    const latest = submit({all:true,seconds:19})
    prompts[1].answer(accept)
    if (accept) await latest
    else await assert.rejects(latest,/recusada/)
    prompts[0].answer(true)
    await assert.rejects(original,/cancelad/)
    assert.equal(session.data['tab-1'].job?.options.seconds,accept?19:undefined)
    assert.equal(alarms.size,Number(accept))
    assert.deepEqual(grants.permissions,accept?['tabs']:[])
  }
})

test('resposta expirada ou após mudança de URL, fechamento ou Esquecer não reativa',async t=>{
  let now = Date.now()
  t.mock.method(Date,'now',()=>now)
  for (const event of ['expire','navigate','closed','replace','forget']) {
    const {request,submit,prompts,tab,alarms,session,local,grants} = await dialogs(event)
    const start = submit({remember:true})
    await request('view')
    if (event==='expire') now+=120001
    if (event==='navigate') {
      chrome.tabs.onUpdated.fire(tab.id,{url:base+'b'})
      chrome.tabs.onUpdated.fire(tab.id,{url:tab.url})
    }
    if (event==='closed') chrome.tabs.onRemoved.fire(tab.id)
    if (event==='replace') chrome.tabs.onReplaced.fire(2,tab.id)
    if (event==='forget') await request('forget')
    prompts[0].answer(true)
    await assert.rejects(start,/cancelad/)
    assert.equal(session.data['tab-1']?.job,undefined)
    assert.deepEqual(local.data,{})
    assert.deepEqual(grants.origins,[])
    assert.equal(alarms.size,0)
  }
})

test('permissões e alarme compartilhados sobrevivem ao cancelamento de uma das abas',async()=>{
  const {request,tab,prompts,submit,grants,session,alarms,loads,tick} = await dialogs('parallel')
  const other = {...tab,id:2,url:base+'b'}
  chrome.tabs.get=async id=>id===2?other:tab
  chrome.tabs.query=async()=>[tab,other]
  const first = submit({all:true,seconds:11})
  const second = submit({all:true,seconds:32},other)
  prompts[1].answer(true)
  await second
  session.data['tab-2'].job.next=0
  await tick()
  assert.deepEqual(loads,[1,2])
  await request('stop')
  prompts[0].answer(true)
  await assert.rejects(first,/cancelad/)
  assert.deepEqual(grants.permissions,['tabs'])
  assert.equal(session.data['tab-2'].job.options.seconds,32)
  assert.equal(alarms.size,1)
  await request('stop',undefined,other)
  assert.deepEqual(grants.permissions,[])
  assert.equal(alarms.size,0)
})

test('pergunta no gesto mesmo com fila ocupada, seguida de Stop antes da decisão',async()=>{
  const {request,submit,prompts,session,alarms} = await dialogs('blocked')
  const gate = Promise.withResolvers()
  const read = session.get
  session.get=async key=>{await gate.promise;return read(key)}
  const busy=request('view')
  const start=submit({cache:true,seconds:6})
  assert.equal(prompts.length,1)
  const stop=request('stop')
  prompts[0].answer(true)
  gate.resolve()
  await Promise.all([busy,stop,assert.rejects(start,/cancelad/)])
  assert.equal(alarms.size,0)
  assert.equal(session.data['tab-1'].job,undefined)
})

test('worker reiniciado não retoma pedido não confirmado nem apaga ciclo confirmado de outra aba',async()=>{
  const {request,tab,submit,prompts,session,local,alarms,loads,tick} = await dialogs('restart')
  const other = {...tab,id:2,url:base+'b'}
  chrome.tabs.get=async id=>id===2?other:tab
  await request('start',{seconds:22},other)
  const start=submit({remember:true,seconds:9})
  await request('view')
  const before = structuredClone(local.data)
  await import('../extension/worker.js?case=recreated')
  await request('view')
  prompts[0].answer(true)
  await assert.rejects(start,/reinício/)
  await request('view') // aguarda onAdded na instância nova
  assert.deepEqual((await chrome.permissions.getAll()).origins,[])
  assert.equal(session.data['tab-1'].job,undefined)
  assert.equal(session.data['tab-1'].draft.seconds,9)
  assert.deepEqual(local.data,before)
  assert.equal(alarms.size,1)
  session.data['tab-2'].job.next=0
  await tick()
  assert.deepEqual(loads,[2])
  await request('stop',undefined,other)
  assert.equal(alarms.size,0)
})

test('fim automático do ciclo pendente de edição não pode ser desfeito por Permitir',async()=>{
  const {request,submit,prompts,session,alarms,tick} = await dialogs('stop-match')
  const messages = []
  chrome.notifications={create:async (id,options)=>messages.push(options)}
  await request('start',{seconds:20})
  const old=session.data['tab-1'].job
  Object.assign(old.options,{notify:true,stopOnMatch:true,pattern:'x'})
  old.checkAt=0
  const start=submit({all:true,seconds:2})
  await tick()
  assert.deepEqual(messages.map(message=>message.title),['Blue Auto Refresh'])
  assert.equal(session.data['tab-1'].job,undefined)
  prompts[0].answer(true)
  await assert.rejects(start,/cancelad/)
  assert.equal(alarms.size,0)
})

test('Start simples e mensagens da página não pedem permissão',async()=>{
  const {submit,prompts,session,tab} = await dialogs('sender')
  await new Promise(resolve=>chrome.runtime.onMessage.fire(
    {id:tab.id,type:'start',ask:true,url:tab.url,options:{all:true}},
    {id:'fixture',tab,url:tab.url,frameId:0},resolve))
  assert.equal(prompts.length,0)
  assert.equal(session.data['tab-1']?.job,undefined)
  const run=submit({seconds:5})
  if (prompts[0]) prompts[0].answer(true)
  await run
  assert.equal(prompts.length,0)
})

test('duas solicitações sobrepostas e a recusa da última liberam a primeira concessão',async()=>{
  const {submit,prompts,session,grants,alarms,request} = await dialogs('overlap-grants')
  const first = submit({all:true})
  await request('view')
  prompts[0].answer(true)
  const next = submit({all:true,notify:true,pattern:'exemplo'})
  await assert.rejects(first,/cancelad/)
  prompts[1].answer(false)
  await assert.rejects(next,/recusada/)
  assert.equal(session.data['tab-1'].job,undefined)
  assert.equal(alarms.size,0)
  assert.deepEqual(grants.permissions,[])
})

for (const step of ['injeção','gravação']) test('cancelar durante a '+step+' preserva a regra e as duas abas',async()=>{
  const {request,tab,submit,prompts,local,session,grants,alarms} = await dialogs('edit-shared-'+step)
  const other = {...tab,id:2}
  chrome.tabs.get = async id=>id===2?other:tab
  const linked = submit({remember:true,seconds:12})
  prompts[0].answer(true)
  await linked
  chrome.tabs.onUpdated.fire(2,{status:'complete'})
  await request('view',undefined,other)
  assert.ok(session.data['tab-2'].job)
  const original = structuredClone([local.data,session.data['tab-1'].job,session.data['tab-2'].job])
  const entered=Promise.withResolvers(), resume=Promise.withResolvers()
  if (step==='injeção') {
    chrome.scripting.executeScript=async ({args})=>{
      if (args[0]===true) { entered.resolve(); await resume.promise }
      return [{result:true}]
    }
  } else {
    const save=local.set
    local.set=async data=>{entered.resolve();await resume.promise;await save(data)}
  }
  const edit=submit({all:true,seconds:4})
  prompts[1].answer(true)
  await entered.promise
  const next=submit({notify:true,pattern:'outro'})
  prompts[2].answer(false)
  resume.resolve()
  await Promise.all([assert.rejects(edit,/cancelad/),assert.rejects(next,/recusada/)])
  assert.deepEqual([local.data,session.data['tab-1'].job,session.data['tab-2'].job],original)
  assert.equal(alarms.size,1)
  assert.deepEqual(grants,{origins:['https://example.test/*'],permissions:[]})
})

test('Stop em outra aba adia a liberação compartilhada só até a recusa pendente',async()=>{
  const {request,tab,submit,prompts,grants,alarms} = await dialogs('relinquish')
  const other = {...tab,id:2,url:base+'b'}
  chrome.tabs.get = async id=>id===2?other:tab
  const active=submit({all:true},other)
  prompts[0].answer(true)
  await active
  const edit=submit({all:true,notify:true,pattern:'exemplo'})
  await request('stop',undefined,other)
  assert.deepEqual(grants.permissions,['tabs'])
  prompts[1].answer(false)
  await assert.rejects(edit,/recusada/)
  assert.deepEqual(grants.permissions,[])
  assert.equal(alarms.size,0)
})

test('cancelar enquanto o alarme é criado não substitui o ciclo anterior',async()=>{
  const {request,submit,prompts,session,grants,alarms} = await dialogs('clock-barrier')
  await request('start',{seconds:17})
  const original = structuredClone(session.data['tab-1'].job)
  const entered=Promise.withResolvers(), resume=Promise.withResolvers()
  const get=chrome.alarms.get
  chrome.alarms.get=async key=>{entered.resolve();await resume.promise;return get(key)}
  const edit=submit({all:true,seconds:1})
  prompts[0].answer(true)
  await entered.promise
  const last=submit({notify:true,pattern:'aviso'})
  prompts[1].answer(false)
  resume.resolve()
  await Promise.all([assert.rejects(edit,/cancelad/),assert.rejects(last,/recusada/)])
  assert.deepEqual(session.data['tab-1'].job,original)
  assert.equal(alarms.size,1)
  assert.deepEqual(grants.permissions,[])
})

test('uma recusa não retira a permissão anterior de notificações',async()=>{
  const {submit,prompts,grants,session} = await dialogs('keep-notifications')
  grants.permissions.push('notifications')
  const edit=submit({all:true,notify:true,pattern:'exemplo'})
  prompts[0].answer(false)
  await assert.rejects(edit,/recusada/)
  assert.deepEqual(grants.permissions,['notifications'])
  assert.equal(session.data.provisional,undefined)
})

test('uma aba vinculada que fecha ao atualizar o ícone não impede a parada das outras',async()=>{
  const {request,tab,submit,prompts,session,alarms,grants} = await dialogs('linked-close')
  const list=[tab,{...tab,id:2},{...tab,id:3}]
  chrome.tabs.get=async id=>list.find(t=>t?.id===id)
  const start=submit({remember:true,seconds:12})
  prompts[0].answer(true)
  await start
  for (const id of [2,3]) chrome.tabs.onUpdated.fire(id,{status:'complete'})
  await request('view')
  assert.ok(session.data['tab-2'].job && session.data['tab-3'].job)
  chrome.action.setIcon=async ({tabId})=>{
    if (tabId===2) {
      list[1]=null
      chrome.tabs.onRemoved.fire(2)
      throw new Error('aba fechada')
    }
  }
  const edit=submit({all:true,seconds:15})
  prompts[1].answer(true)
  await edit
  await request('view')
  assert.equal(session.data['tab-1'].job.options.seconds,15)
  assert.equal(session.data['tab-2'],undefined)
  assert.equal(session.data['tab-3'].job,undefined)
  assert.deepEqual(grants,{origins:[],permissions:['tabs']})
  assert.equal(alarms.size,1)
  await request('stop')
  assert.equal(alarms.size,0)
})
