# Registro de revisão e QA — 20/12/2026

[Índice](index.md) · [Paridade](paridade.md) · [Instalação manual](../README.md)

## Escopo e método

Windows, Brave Desktop 1.101.67, Chromium 159.0.8154.113, Node.js 26.15.0. Sem repositório ou revisão Git de base. A pasta estava vazia no início. A comparação considera todos os arquivos novos.

O [laboratório](../tests/lab.mjs) inicia um Brave headless filho com perfil criado por `mkdtemp`, comunicação CDP por pipes privados, páginas sintéticas em 127.0.0.1 e extensão carregada apenas nesse processo. Não se conecta a um navegador já aberto. As páginas têm marcadores e contadores de requisições que permitem verificar o efeito. O áudio do processo de teste é silenciado. O diretório temporário é retirado após encerrar o filho.

A resolução externa é bloqueada nas opções do Brave e um proxy local de descarte rejeita tráfego fora do laboratório. Na rodada inicial da referência, o proxy apontava para a porta local 1. O laboratório final controla a própria porta efêmera. Não se fez captura de pacotes de rede ou auditoria do tráfego do sistema operacional. Não foram usados cookies, preferências, histórico ou abas pessoais.

## Referência original

O REA analisou estaticamente a estrutura dos nove arquivos JavaScript do pacote instalado. A leitura dirigida do manifesto, popup, ícones e scripts complementou a análise. Uma cópia descartável dos arquivos distribuídos foi carregada em perfil novo, sem dados de registro. O código da referência prevê abrir página de instalação do fornecedor, por isso o laboratório bloqueia a navegação externa.

- Observado OFF, 10 s, 9 caixas avançadas bloqueadas, zero rejeitado, Start, reabertura em ON, badge e Stop sem nova requisição durante 3,6 s.
- Com 3 s, duas execuções bem-sucedidas marcaram 3.057/6.049 ms e 3.038/6.041 ms depois do Start. Uma tentativa intermediária não atingiu duas requisições em 8 s. Não foi determinada a causa dessa variação.
- Com 4 s, o carregamento ocorreu 4.033 ms após a tecla. Sair da página suspendeu o ciclo e o retorno retomou a recarga. Com 60 s, foram medidos 59.826 ms após o fechamento do popup. Esse teste terminou durante a interrupção e retornou código 0.
- A versão final de [reference.mjs](../tests/reference.mjs) usa relógio monotônico e limites explícitos. Para impedir a leitura automática de perfis, exige uma cópia independente autorizada em `.ops/reference-6.5/`. Não há cópia distribuída com este projeto. O roteiro revisado da referência não foi repetido com essa entrada. Os resultados acima são da rodada anterior, sem qualquer ativação profissional.

## Blue Auto Refresh e linha de base

Execute na raiz, com Node e Brave já disponíveis. Cada roteiro de Brave usa um perfil novo. O caminho de instalação esperado é o padrão do Windows em Program Files. Não há npm install.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/advanced.mjs
node tests/long.mjs
node tests/lifecycle.mjs
node tests/granted.mjs
```

| Prova | Resultado registrado |
| --- | --- |
| [Regras](../tests/rules.test.mjs) e [worker simulado](../tests/worker.test.mjs) | 14/14 na rodada inicial e 32/32 após a correção dos diálogos. Inclui validação, manifesto, escopo, horários, duplicação, atraso, mudança de URL durante gravação, remoção de concessão simulada e aba fechada durante lote. |
| [Popup e básico](../tests/brave.mjs) | Em uma execução completa, OFF/10, zero rejeitado, Start, badge 2, recargas em 3.070 e 6.097 ms, vizinha intacta e Stop mesmo com intervalo vazio. A tecla após mudança de rota adiou a recarga por 4.542 ms para um intervalo de 4 s. Testados também 1 s, edição contínua, saída da URL, contador longo e fechamento. |
| [Avançados](../tests/advanced.mjs) | Seleção por mouse, clique sem recarga, clique após recarga com atraso, lista circular, duas abas independentes e sorteio após primeiro ciclo de 2 s. Uma amostra marcou aproximadamente 23 s até o ciclo seguinte. |
| [Intervalo longo](../tests/long.mjs) | 60.207 ms depois da confirmação do Start. Na mesma sessão, horário local de 04h30 com atraso de 71 ms, sem repetição imediata e próximo dia programado. Antes disso, outra rodada marcou 60.187 ms e 698 ms de atraso no horário. |
| [Ciclo de vida](../tests/lifecycle.mjs) | Rejeição de ordem sem a permissão de abas e de seletor inexistente. Worker encerrado no perfil de teste e recriado sem marcador em memória. O alarme retomou a recarga e Stop impediu outra por 5,4 s. Não equivale a reiniciar todo o navegador. |
| [Concessões antecipadas](../tests/granted.mjs) | Cópia temporária com permissões opcionais já concedidas no manifesto e origem limitada ao loopback. Três avisos interceptados, parada por condição, API real de cache, três abas da janela, saída e retorno à URL, reabertura em outra aba e remoção da regra por Stop. |
| [Servidor manual](../tests/manual.mjs) | Leitura sintética de A, A e B devolveu contadores 1, 2 e 1. |

A API de notificações foi substituída por um coletor em memória só na cópia de ensaio. O teste exige o conteúdo esperado e a parada do ciclo. O teste de cache utiliza a API real no perfil de laboratório e acompanha sua conclusão. Os demais roteiros da azul usam o manifesto distribuído. As capturas locais do popup e painel em `.ops/` mostram apenas endereços sintéticos e foram inspecionadas visualmente.

## Pre-Landing Review e correções

Apliquei critérios das skills oficiais **review** e **qa** do gstack, consultadas localmente em `gstack-review/SKILL.md` e `gstack-qa/SKILL.md`. Usei revisão de escopo, concorrência, transições, permissões, limites, efeitos finais, evidência de regressão e reexecução. Houve revisões independentes do laboratório e do worker. Os testes são executados pelo Node e pelo Brave isolado. Não foram executados os inicializadores, telemetria, navegador conectado, gravação de estado global, comandos de PR, commit ou instalação do gstack. Não há pontuação ou certificação do gstack.

**EDGE-CASE AUDIT (inline)**

- A digitação em SPA falhou com recarga 1.494 ms após a tecla. Atualizar só a URL armazenada não resolveu. O Brave enviava a URL original do documento. A correção em [worker.js](../extension/worker.js) confere a aba atual e a origem e atualiza a rota. A regressão exige reinício e pelo menos 3.750 ms antes da nova recarga. O ensaio com edição a cada 350 ms também passou.
- A tolerância de 50 ms dos intervalos não pode adiantar um horário e deixar o mesmo minuto como próximo prazo. O teste com relógio controlado cobre 25 ms antes, o momento exato e o segundo seguinte.
- A fila tem limite para aguardar o áudio. A URL é reconferida antes de disparos e uma aba fechada durante o lote não deve abortar as restantes. Há testes com APIs simuladas para mudanças durante a gravação e o fechamento concorrente.
- O aviso de entrada inválida permanecia ao tentar iniciar de novo. A nova tentativa limpa o alerta. A conferência do popup cobre o caminho inválido → válido.

**Gate edits.** Foram corrigidos os sinais de sincronização dos testes. A tentativa de avaliar JS durante o fechamento do popup podia ficar sem resposta e a chegada do pedido HTTP podia anteceder a confirmação da aba pelo Brave. O teste agora observa a remoção do alvo e espera o documento local pronto. O teste de recriação usa um marcador de memória porque o identificador CDP pode ser reutilizado. O teste de navegação controlada aguarda a fila sem reutilizar a URL invalidada. Os testes não contam uma requisição inicial como recarga.

## Histórico dos diálogos antes da correção em 20/12/2026

**Falha reproduzida no primeiro Start.** Ao conceder uma permissão pelo diálogo do Brave, a permissão ficou ativa, mas o ciclo não começou. O popup já havia fechado antes da decisão. Ao reabrir, a tela mostrava OFF, 10 segundos e a opção desmarcada. A configuração enviada para teste era de 2 segundos. Reaplicar os valores e clicar em Start novamente funcionou.

| Opção e aviso do Brave | Negar | Permitir | Após iniciar efetivamente e usar Stop |
| --- | --- | --- | --- |
| Todas as abas · “Ler seu histórico de navegação” | Sem `tabs`, sem ciclo | Concedeu `tabs`, primeiro Start perdido | Ambas as páginas recarregaram. Stop liberou `tabs`. |
| Retomar · “Ler e alterar seus dados em 127.0.0.1” | Sem acesso persistente ao host, sem ciclo | Concedeu `http://127.0.0.1/*`, primeiro Start perdido | Outra aba da mesma URL recarregou sem acionar a extensão nela. Stop retirou o acesso ao site. |
| Mostrar notificação · “Exibir notificações” | Sem `notifications`, sem ciclo | Concedeu `notifications`, primeiro Start perdido | Apenas a página selecionada recarregou. Stop manteve a permissão, como previsto em `releaseUnused`. |
| Limpar cache | Sem diálogo ou escolha de recusa | `browsingData` concedida automaticamente. Ciclo iniciado no primeiro Start. | Apenas a página selecionada recarregou. Stop liberou `browsingData`. |

**Método histórico.** Foram usados os dois comandos abaixo em janelas descartáveis do Brave no Windows, com PowerShell 7 e UI Automation em português do Brasil. O roteiro anterior registrava a perda do Start, preenchia os campos novamente para testar a recuperação e retornava código 1. O teste atual falha se o Start se perder e dispensa essa segunda tentativa.

```powershell
node tests/dialogs.mjs
node tests/dialogs.mjs --allow-first
```

- [Roteiro nativo](../tests/dialogs.mjs), [controle de diálogo](../tests/dialog.ps1) e [laboratório](../tests/lab.mjs). Um perfil novo por opção e por rodada, páginas sintéticas no loopback, Brave 1.101.67 e Chromium 159.0.8154.113. Manifesto normal, sem pré-concessões ou substituição das APIs de permissão. SHA-256 do manifesto antes e depois igual a `f9020821b9ae6cad5029821678de3ed677b53be404fff3c4aebd4ac959e73ea6`.
- A primeira sequência exerce Negar e depois Permitir, quando há diálogo. A segunda começa por Permitir em outro perfil. A perda do Start ocorreu também sem recusa prévia. O modo nativo usa o popup via CDP em pipe privado. O auxiliar verifica o PID filho, caminho de perfil, extensão, título do diálogo, aviso esperado e nomes dos dois botões antes de usar a ação nativa. Nenhuma tecla ou clique é enviado ao desktop global.
- O teste acompanha `permissions.contains`, `getAll`, o ciclo em `storage.session`, alarmes e contadores HTTP. Nos três diálogos, 2,6 s após cada decisão, havia zero ciclos, zero alarmes e uma visita inicial em cada página. Apenas a concessão mudou. Após novo Start, um alarme e novas requisições confirmaram a ação. Em todos os casos, Stop deixou zero ciclos, zero alarmes e nenhuma nova requisição durante os 2,4 s seguintes à leitura do estado.
- Na versão anterior, o [popup](../extension/popup.js) só enviava `start` depois de aguardar `permissions.request`. O desaparecimento do popup antes da resposta era compatível com a interrupção desse fluxo. O [worker](../extension/worker.js) conserva a permissão de notificações em Stop e prevê uma remoção mais ampla ao esquecer as regras. Essa remoção separada não foi testada na interface nativa.
- O texto procurado foi propositalmente ausente para não disparar avisos no Windows. O cache exercitado era apenas o do perfil descartável. As páginas usavam `no-store`, portanto os contadores não medem a invalidação de um item cacheado. Não houve teste de permissões agrupadas, outros idiomas, HTTPS externo ou comparação desses diálogos com a extensão original.

Na verificação final da rodada com interface real, a consulta de processos e perfis identificados pelo laboratório encontrou zero pastas temporárias, zero processos Brave de teste, zero processos Node do roteiro e zero auxiliares PowerShell. O manifesto e o código de produção ficaram intactos. Os dois comandos de diálogos retornaram 1 pela perda do Start nos três casos com confirmação. Os 14 testes de regras e worker simulado continuaram passando.

## Fechamento do laboratório inicial

Após a correção da espera pelo documento, os roteiros básico, avançado e de permissões pré-concedidas terminaram com código 0. Foram medidos 3.061 e 6.085 ms no básico, 4.514 ms após digitação na rota alterada e aproximadamente 32 s em uma nova amostra aleatória. O roteiro do worker também passou novamente. A checagem final no Windows encontrou zero processos de teste e zero pastas temporárias com o prefixo do laboratório.

## Correção e nova validação do primeiro Start

O popup passou a encaminhar o formulário no gesto do usuário. O [worker](../extension/worker.js) pede a permissão imediatamente e salva o rascunho na sessão da aba. A decisão fica fora da fila de operações. O worker confere o resultado, a concessão efetiva e a validade do pedido antes de aplicar a alteração. A aba conserva o ciclo anterior quando uma edição é recusada. Sem ciclo ativo, o rascunho da mesma URL reaparece em OFF. Fechar sem enviar o formulário não salva a edição.

A validade de 120 s é uma escolha da Blue Auto Refresh. Um Stop, um Start mais recente, a troca de URL, o fechamento ou substituição da aba e o reinício do worker invalidam o pedido. Um ciclo que parou sozinho também não pode ser restaurado pela resposta de uma edição pendente. A lista provisória de permissões serve para limpeza. A chegada do evento de concessão não inicia ciclos.

### Como repetir no Windows

Execute um comando por vez a partir da raiz do projeto. O [roteiro de diálogos](../tests/dialogs.mjs) usa a Blue Auto Refresh com o manifesto normal. O [auxiliar de UI Automation](../tests/dialog.ps1) valida a janela do processo filho, o perfil, o nome da extensão, o aviso e os botões antes de decidir. O [laboratório](../tests/lab.mjs) usa um perfil novo por opção e remove o diretório temporário depois de fechar o navegador.

```powershell
node tests/dialogs.mjs
node tests/dialogs.mjs --allow-first
node tests/dialogs.mjs --stop-pending
node tests/dialogs.mjs --restart-pending
```

A primeira rodada usa Negar e depois Permitir. A segunda começa por Permitir em outro perfil. Cada ensaio parte de duas páginas locais com uma visita cada, sem ciclo, alarme ou a concessão em teste. O formulário tem intervalo de 2 s, contagem longa e a opção da linha. Nos três diálogos o alvo do popup já havia desaparecido antes da decisão. O teste verifica o rascunho, o formulário reaberto, a permissão, a quantidade de ciclos, o alarme e os contadores HTTP.

| Opção | Negar | Permitir no primeiro pedido ou após recusa | Stop pelo popup |
| --- | --- | --- | --- |
| Todas as abas | OFF, sem alarme ou recarga | ON, 1 alarme, visitas de A e B passaram de 1 para 2 | Liberou `tabs` |
| Retomar | OFF, sem alarme ou recarga | ON, 1 alarme, apenas A recarregou. Uma nova aba na URL de A retomou sem gesto | Liberou `http://127.0.0.1/*` |
| Mostrar notificação | OFF, sem alarme ou recarga | ON, 1 alarme, apenas A recarregou. O padrão ausente evitou aviso no Windows | Manteve `notifications` |
| Limpar cache | Sem caixa de escolha | Acesso automático e 1 alarme, apenas A recarregou | Liberou `browsingData` |

Após Negar, a reabertura exigiu OFF com o intervalo, a contagem longa e os demais campos preservados. O roteiro clicou em Start de novo sem reescrever os campos. Depois de Permitir, o primeiro Start bastou em cada caso. O roteiro reabriu o popup em ON, conferiu os valores e usou Stop. Os dois modos exigem zero ciclos e alarmes, nenhuma concessão provisória pendente e contadores estáveis por 4,4 s após a leitura de parada.

### Interrupções com a caixa de abas aberta

- `--stop-pending` envia a mensagem de Stop por outro documento da própria extensão enquanto a caixa é modal. Não simula um clique no botão do popup fechado.
- `--restart-pending` encerra o alvo do worker antes da escolha. Depois da decisão, o teste se conecta à nova instância e verifica que o marcador em memória desapareceu.
- Nos dois casos, o auxiliar acionou **Permitir** na caixa real. O acesso a abas estava ausente na leitura posterior, sem ciclo ou alarme. As páginas ficaram com uma visita cada e o rascunho permaneceu disponível. As amostras a 2,6 s e mais 2,3 s depois verificam o estado final, sem medir a duração de eventuais permissões transitórias.

### Execução dos cinco roteiros sem interface

Todos retornaram código 0 depois da correção. Com intervalo de 3 s, as duas recargas ocorreram em 3.080 e 6.101 ms. A digitação na rota modificada adiou a próxima recarga por 4.539 ms. O intervalo de 60 s marcou 60.139 ms e o disparo das 05h03 teve 279 ms de atraso. A amostra de intervalo aleatório foi de 43.971 ms.

Também passaram o clique direto e com atraso, a lista circular, duas abas independentes e a recriação do worker pelo alarme com um ciclo já confirmado. O roteiro de concessões prévias voltou a exercitar três avisos interceptados, a API de cache, abas da janela e retomada da URL. Essa cópia de ensaio foi usada apenas em `granted.mjs`.

### Concorrência e regressões

Os [testes com APIs simuladas](../tests/worker.test.mjs) controlam a ordem das respostas, o relógio e esperas durante a injeção, criação de alarme e gravação. Reproduziram concessões que sobravam depois de um reinício, de pedidos sobrepostos ou de Stop em outra aba. Também reproduziram a perda de uma regra compartilhada durante edição cancelada e o encerramento incompleto de ciclos quando uma aba fechava durante a atualização do ícone. Os testes agora exigem a preservação dos ciclos válidos e a liberação dos acessos provisórios ociosos.

O teste de expiração usa relógio simulado. A exceção ao fechar o diálogo é simulada. A recusa por **Negar** foi exercitada no navegador. O reinício real foi do worker, sem fechar o Brave inteiro. Não se testou falha de armazenamento ou encerramento forçado entre gravações em sessão e disco. Os dois armazenamentos não formam uma transação única.

### Resultado e limpeza da rodada final

Em 20/12/2026, os quatro comandos de diálogos terminaram com código 0 em dez perfis descartáveis. Foram onze decisões reais, três recusas e oito concessões, incluindo duas respostas tardias. Os dois ensaios de cache deram acesso automático. Os cinco roteiros sem interface também terminaram com código 0. O SHA-256 do manifesto continuou igual ao da rodada inicial. Nenhuma permissão foi acrescentada.

Às 05h05, a checagem separada no Windows encontrou zero diretórios temporários com o prefixo do laboratório, zero processos Brave identificados por esses perfis, zero processos Node dos roteiros e zero auxiliares PowerShell de decisão. A saída agrupada por comando, as contagens e os hashes ficaram no registro local `.ops/start-permissoes-20261220-050518.log`, excluído de publicação. A execução usou o bloqueio de rede do laboratório descrito no início do documento.

## Validação do nome Blue Auto Refresh em 20/12/2026

As rodadas anteriores e seus hashes são históricos. No [manifesto](../extension/manifest.json), mudaram apenas `name` e `action.default_title`. O SHA-256 atual é `7b7c7b915afa4d67b5a8ff70409b8b58a3a18fe2f7b988ae8ec4fd69d93478d6`. O worker usa o nome do manifesto nos títulos. Os [requisitos e comandos para Windows](../README.md) partem da raiz do projeto.

| Verificação repetida | Evidência |
| --- | --- |
| Regras e worker | 32/32 testes passaram. O título enviado à API de notificação foi conferido com uma API simulada. |
| `node tests/brave.mjs` | O Brave carregou o nome correto. Título do documento, cabeçalho em uma linha, indicador da ação em OFF e ON e alarme `blue-auto-refresh` conferidos. O intervalo tinha foco com os dois dígitos selecionados. O nome coube nos painéis básico e avançado. Duas recargas em 3.051 e 6.075 ms. Stop removeu o alarme. |
| `node tests/dialogs.mjs tabs` | O título nativo identificou Blue Auto Refresh. Negar manteve o rascunho em OFF e uma visita por página. Permitir criou um ciclo e um alarme. Ambas as páginas passaram a duas visitas. Stop liberou `tabs` e manteve os contadores estáveis por mais de dois intervalos. |
| Servidor manual | Os títulos de A e B continham Blue Auto Refresh. Os acessos A, A e B retornaram contadores 1, 2 e 1. |

**Foco da janela.** A troca de aplicativo pode fechar um popup antes de um gesto. Os testes sem interface dirigem os eventos ao alvo de teste pelo CDP. No ensaio nativo, o auxiliar identifica o processo, perfil, diálogo, aviso e botões com UI Automation. O roteiro verifica a decisão e os efeitos na extensão e nas páginas. Não há registro do foco global a cada instante. As verificações aprovadas continuam válidas para os efeitos medidos. O desaparecimento do popup, isoladamente, não identifica o que causou seu fechamento.

Os demais cenários da matriz anterior não foram repetidos nesta etapa. Os dois testes de Brave usaram perfis descartáveis, páginas locais, proxy de descarte e bloqueio de resolução externa. Às 05h12, a verificação no Windows encontrou zero pastas temporárias e zero processos do laboratório.

## O que ainda falta validar

- Edição profissional da referência, licença e configurações reais do usuário não foram consultadas.
- Notificação nativa do Windows, foco ao clicar no aviso, áudio audível, caixas com múltiplas permissões, outros idiomas, HTTPS externo e comparação dos diálogos com a edição registrada.
- Reinício completo com regra salva, suspensão física, múltiplas janelas, páginas lentas ou com redirecionamentos, listas entre origens e funcionamento prolongado. Uma aba que permanece em carregamento pode adiar o disparo. Cliques e buscas não atravessam frames.
- Aceitação manual da aparência e convivência controlada com a original. Antes da substituição, seguir o [roteiro manual](../README.md) em perfil de laboratório e avaliar as diferenças de escopo, cache e persistência.
