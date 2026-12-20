// Duas páginas sintéticas. Nenhuma leitura de disco, parâmetros, cookies ou cabeçalhos.
import {createServer} from 'node:http'

const visits = new Map([['/a',0],['/b',0]])
const server = createServer((request,response)=>{
  const page = request.url
  if (!visits.has(page)) return response.writeHead(404).end()
  const n = visits.get(page)+1
  visits.set(page,n)
  response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"})
  response.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <title>Blue Auto Refresh · ${page}</title>
    <style>body{max-width:34rem;margin:8vh auto;font:18px/1.6 system-ui;color:#142340}button,input{padding:8px;font:inherit}a{color:#2059db}</style>
    <h1>Página ${page}</h1>
    <p>Carregamentos desde o início do teste <b>${n}</b></p>
    <p>Última resposta às ${new Date().toLocaleTimeString('pt-BR')}</p>
    <label>Teste de digitação <input autocomplete="off" placeholder="Use texto fictício"></label>
    <p><button id="go" onclick="count.textContent=Number(count.textContent)+1">Contar clique</button>
    <output id="count">0</output></p>
    <p id="aviso">Teste local</p>
    <a href="/a">Página A</a> · <a href="/b">Página B</a></html>`)
})
server.listen(0,'127.0.0.1',()=>{
  for (const name of visits.keys()) console.log('http://127.0.0.1:'+server.address().port+name)
  console.log('Para encerrar, pressione Ctrl+C.')
})
