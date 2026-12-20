# Comparação funcional

[Índice](index.md) · [Execuções e limites](verificacao.md) · [Procedência](procedencia.md)

## Identificação

O pacote instalado corresponde a **Easy Auto Refresh 6.5**, da ksoft, ID `aabcgdmkeabbnleenpncegpcngjpnjkc`, Manifest V3. A identificação combina `manifest.json`, textos e controles de `popup.html`, o ícone verde de execução `images/refresh-on-38.png` e o ícone da extensão. O desenho de repouso da original é cinza. O azul da nova extensão é próprio.

A leitura do pacote público não incluiu configurações privadas ou estado de licença do perfil principal. A cópia aberta em perfil novo exibiu o aviso de registro e **as nove opções avançadas desabilitadas**. O código de `scripts/data.js` associa sua habilitação à edição registrada. Não se tentou ativá-la. As opções avançadas da referência abaixo descrevem o que está no pacote. Não há confirmação em execução da edição profissional.

## Uso comum

| Função | Evidência na original 6.5 | Blue Auto Refresh |
| --- | --- | --- |
| Popup | OFF, 10 segundos, Start, Stop e Advanced Options observados. O JS seleciona o intervalo. | Mesmos quatro textos básicos, estado, foco e padrão. Identidade azul e detalhes em português. |
| Intervalo | Zero rejeitado no perfil novo. Validação numérica a partir de 1. Teclado filtra caracteres e a colagem pode passar por outra validação. | Inteiros de 1 a 2.147.483 s. Campo vazio ou inválido não impede Stop. Enter também inicia. |
| Start e Stop | Aguardou o primeiro prazo, repetiu e parou nos testes. O código valida o intervalo também ao parar. | Start substitui o ciclo da aba após validação. Stop cancela um pedido pendente e o próximo ciclo, inclusive com campo vazio. Não desfaz ações já enviadas. |
| Diálogos de permissão | A edição registrada e seu fluxo de consentimento não foram exercitados. | No Brave de teste, Permitir confirmou o primeiro Start com o popup já fechado. Negar preservou o rascunho em OFF. O acesso ao cache foi concedido sem caixa de confirmação. [Resultados](verificacao.md). |
| Contador | Badge observado. O worker mostra valores menores que 10, alterna ícone e título e limpa ao parar. | Azul vazado em repouso, preenchido em execução e violeta após digitação. Badge curto até 9, longo até 9.999. O zero pode não aparecer. |
| Agendamento | Código usa temporizador abaixo de 60 s e alarme a partir de 60. Ensaios de 3 e 60 s. | Um alarme MV3 de 1 s compartilhado, com estado em sessão. Pode haver atraso por carga, suspensão ou alinhamento ao segundo. |
| Digitação | `keypress` reinicia o prazo, com mais de 3 s entre sinais. Um reinício observado. | Sinal de `keypress` ou `input` confiável, limitado a um por 150 ms para cobrir edição contínua. Sem valor da tecla. Não protege formulários contra toda perda de edição. Não atua durante a rotação da lista. |
| Navegação | Regra persistente por URL. Outra URL parou e voltar reativou. O código sugere reaplicação em outras abas da mesma URL. | Por padrão, apenas a aba iniciada e a URL exata. Sair encerra o ciclo. **Retomar** é explícito, só para recargas simples, aleatórias ou com horários. Regra salva foi exercitada ao voltar e ao abrir nova aba. |
| Persistência | Opções e estado ligado salvos por URL ou domínio. Stop é enviado à aba atual. O efeito em outras abas de mesma URL não foi medido. | Intervalo lembrado localmente. Stop de uma regra salva encerra ciclos vinculados. Ciclos avulsos são independentes e não sobrevivem ao encerramento do navegador. |
| Páginas | O pacote contém tratamento de URLs internas, loja e arquivos. Não houve ensaio nesses endereços. | Somente HTTP(S) com acesso autorizado. Páginas protegidas podem recusar a injeção. |

## As nove opções avançadas

Todos os controles equivalentes da Blue Auto Refresh estão disponíveis sem registro. A coluna de verificação distingue a execução da nova extensão das inferências sobre a original.

| Opção da original | Comportamento identificado no pacote | Implementação própria e evidência |
| --- | --- | --- |
| Any page on… | Hostname com remoção de `www.`, prioritário sobre URL. | Mesma origem, incluindo porta e protocolo, sem juntar `www`. Testada em mudança de rota sem recarga. Retomar em outras abas requer opção separada. |
| Random interval | Primeiro intervalo informado, depois inteiros de 5 até o valor ou 5 a 60 para valor até 5. | Mesmo critério de sorteio. Limites em testes determinísticos e sorteio observado no Brave. O formulário mantém o limite escolhido. |
| Clear cache | Solicita remoção do cache global desde o início. | Permissão opcional e aviso explícito. Aguarda a API antes da ação. Chamada real concluída no perfil descartável. Não se mediu a invalidação de um recurso previamente cacheado. |
| Show longer countdown | Eleva o limite do badge de 9 a 9.999. | Limites automatizados e valor acima de 9 observado no Brave. |
| Show notification | Busca por seletor ou regex no HTML ou texto e em frames acessíveis. Ausência, atraso, interrupção, som por URL e clique no aviso. | Modos explícitos de texto visível, regex ou CSS na página principal. Ausência, parada e atraso testados até a chamada interceptada. Usa sinal ou arquivo local de até 400 KB. Sem HTML bruto, frames, sufixos especiais ou áudio remoto. Exibição pelo Windows, clique e som não demonstrados. |
| Refresh all tabs | A cada disparo, percorre a janela da aba iniciadora. | Recarrega as páginas HTTP(S) elegíveis da janela atual da aba iniciadora. Exige `tabs`. Três abas sintéticas observadas. Isolamento entre janelas não foi medido em duas janelas reais. |
| Refresh by clicking link or button | Seletor, escolha visual, clique em vez de recarregar ou após atualizar, com atraso. | Seleção visual, clique direto e clique após recarga testados. Exige um único alvo CSS, não executa comandos fornecidos e restringe ao endereço escolhido. |
| Refresh to URL from a list | Percurso circular na aba atual. O código completa endereços sem esquema com HTTP. | Percurso A → B → A observado. Completa com HTTPS. Rejeita credenciais e esquemas fora de HTTP(S). Listas entre origens pedem `tabs` e não foram testadas entre sites. Redirecionamentos fora da URL esperada encerram o ciclo. |
| Refresh at a specific time | Horários locais de 12 ou 24 h, próximos horários e dia seguinte. | Aceita AM/PM ou 24 h, ordena, deduplica e rejeita linhas inválidas. Disparo real único e cálculo do próximo dia verificados. Não se testou mudança de fuso ou horário de verão. |

Os horários de última e próxima ação eram condicionados ao registro no JS original. A Blue Auto Refresh exibe ambos no painel e só preenche a última ação ao solicitar uma operação. O horário não comprova que a página terminou de carregar. Atrasos de busca e clique são conferidos no próximo pulso do alarme após a conclusão da página. Páginas em carregamento podem adiar o próximo ciclo.

**Combinações deliberadamente restritas.** Horários excluem aleatório. Janela inteira, clique e lista são ações mutuamente exclusivas. Lista não combina com notificação nem escopo por origem. Clique não combina com escopo por origem. Cache, notificação, janela inteira, clique e lista não podem reativar sozinhos em visitas futuras. Não há cadastro, lembretes promocionais ou abertura de páginas do fornecedor.

## Fontes para rastreio

- Referência 6.5, arquivos públicos de linha única. `popup.html`, `scripts/popup.js` (inicialização, Start/Stop e opções), `scripts/data.js` (disponibilidade), `scripts/utility.js` (validação e armazenamento), `scripts/background.js` (cronômetros, ciclo e avisos), `scripts/keypress.js` (teclado, cliques, som) e `scripts/content.js` (busca e seletor).
- SHA-256 da referência, em hexadecimal. Manifesto `8d2a4af96fd08a6cd05f5ada941ea62e2fdeea959672b7ca23d3501c9d46b1f1`. Popup HTML `2b305f8a98c3c011e312b524c9d9eeed25564400c8f4d5afab875b98720662e8`. Worker `f600f6fc914d29443515e2c5853c43bfec487590811758b312b5e28c5c42c266`.
- Implementação própria em [regras](../extension/rules.js), [worker](../extension/worker.js), [página](../extension/page.js), [formulário](../extension/popup.js) e [interface](../extension/popup.html).
