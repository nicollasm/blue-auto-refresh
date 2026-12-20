import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {badge, keyFor, localSound, matches, nextAt, normalizeTimes, permissions, simple, validate, web} from '../extension/rules.js'

const url = 'https://example.test/list'
test('Manifest V3 sem hosts obrigatórios nem injeção global', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url)))
  assert.equal(manifest.manifest_version,3)
  assert.equal(manifest.name,'Blue Auto Refresh')
  assert.equal(manifest.action.default_title,'Blue Auto Refresh · OFF')
  assert.deepEqual(manifest.permissions.sort(),['activeTab','alarms','scripting','storage'])
  assert.equal(manifest.host_permissions,undefined)
  assert.equal(manifest.content_scripts,undefined)
  assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/)
})

test('OFF usa 10s por padrão, aceita inteiros e rejeita entradas inválidas', () => {
  assert.equal(validate({}).seconds,10)
  assert.equal(validate({seconds:'1'}).seconds,1)
  for (const seconds of ['',0,'-1','1e2','1.2','x',2147484]) assert.throws(()=>validate({seconds}))
})

test('relógio local, ordem, duplicidade, virada do dia e minuto já vencido', () => {
  const times = normalizeTimes('2:15pm\n 12:00 AM \n1:30\n14:15\n12:00 pm')
  assert.equal(times,'00:00\n01:30\n12:00\n14:15')
  const o = validate({scheduled:true,times})
  const date = (day,h,m) => new Date(2026,11,day,h,m).getTime()
  assert.equal(nextAt(o,date(20,1,30)),date(20,12,0))
  assert.equal(nextAt(o,date(20,23,59)),date(21,0,0))
  for (const bad of ['0:00 pm','24:00','14:60','1:1','']) assert.throws(()=>normalizeTimes(bad))
})

test('primeiro ciclo fixo, sorteio inclusivo e limite alternativo', () => {
  const o = validate({random:true,seconds:4})
  assert.equal(nextAt(o,0,true),4000)
  assert.equal(nextAt(o,0,false,()=>0),5000)
  assert.equal(nextAt(o,0,false,()=>0.999999),60000)
  o.seconds = 8
  assert.equal(nextAt(o,0,false,()=>0.999999),8000)
})

test('badge curto e longo e proteção a atrasos', () => {
  const job = {options:{long:false},next:10000}
  assert.equal(badge(job,0),'')
  assert.equal(badge(job,1000),'9')
  assert.equal(badge(job,50000),'0')
  job.options.long = true
  job.next = 10000000
  assert.equal(badge(job,0),'')
  assert.equal(badge(job,1000),'9999')
})

test('escopo por URL e origem, rejeição de esquemas internos', () => {
  const job = {url,options:validate({})}
  assert.equal(matches(job,url),true)
  assert.equal(matches(job,url+'#t'),false)
  job.options.site = true
  assert.equal(matches(job,url+'?q=2'),true)
  for (const address of ['http://example.test/list','https://example.test:81/list',undefined]) {
    assert.equal(matches(job,address),false)
  }
  for (const value of ['javascript:void(0)','data:,x','file:///x','brave://settings','https://u@example.test/']) {
    assert.equal(web(value),false)
    assert.throws(()=>validate({rotate:true,urls:value}))
  }
})

test('permissões opcionais conforme a ação e lista só com HTTP(S)', () => {
  const needed = raw => permissions(validate(raw),url)
  assert.deepEqual(needed({}),{permissions:[],origins:[]})
  assert.deepEqual(needed({remember:true}).origins,['https://example.test/*'])
  assert.deepEqual(needed({all:true}).permissions,['tabs'])
  assert.deepEqual(needed({cache:true,notify:true,pattern:'x'}).permissions,['browsingData','notifications'])
  assert.deepEqual(needed({rotate:true,urls:'example.test/b'}).permissions,[])
  assert.deepEqual(needed({rotate:true,urls:'other.test/'}).permissions,['tabs'])
})

test('erros de seleção, notificações e combinações de efeitos', () => {
  for (const raw of [{notify:true},{notify:true,mode:'regex',pattern:'['},{click:true},
    {click:true,selector:'#a',after:true,clickDelay:-1},{remember:true,cache:true},
    {scheduled:true,times:'12:00',random:true},{rotate:true,all:true},
    {click:true,site:true,selector:'a'},{rotate:true,urls:''},{notify:true,pattern:'a',notifyDelay:3601}]) {
    assert.throws(()=>validate(raw))
  }
  assert.throws(()=>localSound('https://example.test/tone.mp3'))
  assert.equal(localSound('tone'),'tone')
})

test('chaves e preferências persistentes sem URL, som, seletor ou busca', async () => {
  const page = await keyFor(url,false)
  assert.match(page,/^rule-[0-9a-f]{64}$/)
  assert.notEqual(page,await keyFor(url+'?v',false))
  assert.equal(await keyFor(url,true),await keyFor(url+'?v',true))
  const saved = simple(validate({remember:true,pattern:'x',selector:'x',sound:'tone',urls:url}))
  for (const key of ['pattern','selector','urls','sound']) assert.ok(!(key in saved))
})
