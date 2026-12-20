# Histórico

[Índice](index.md) · [Verificação](verificacao.md)

## 20/12/2026

- Diretório inicialmente vazio, sem Git, wiki ou documentação prévia. Criada a primeira base de conhecimento local. Não foram criados repositório, licença, commit ou publicação.
- Identificada a Easy Auto Refresh 6.5 pela estrutura e pela interface do pacote instalado. Separadas a execução sem registro e a análise estática de funcionalidades restritas na [comparação](paridade.md).
- Criados pacote MV3, ícones gerados localmente, laboratório próprio e instruções para instalação futura. As [decisões de privacidade](procedencia.md) favorecem a ativação explícita de regras persistentes.
- Na retomada, o processo de comparação já tinha terminado. Nenhum perfil temporário ou processo do laboratório permaneceu naquele ponto. Incorporadas correções de navegação SPA, digitação, agendamento, limpeza de concessões e sincronização do laboratório.
- Rodada posterior em Brave com interface nativa. Os diálogos de abas, site e notificações aceitaram recusa e concessão. O primeiro Start foi perdido após Permitir. A permissão de cache foi automática. Consulte os [resultados e limites](verificacao.md).
- Correção do primeiro Start no [popup](../extension/popup.js) e no [worker](../extension/worker.js). O worker recebe o gesto, guarda o rascunho e confirma o pedido válido após a resposta. Cancelamento, tempo limite, respostas concorrentes e concessões que perderam o uso têm cobertura nos [testes automatizados](../tests/worker.test.mjs).
- A revisão independente orientou regressões reproduzidas antes das correções de concorrência. A validação inclui Permitir direto, Negar seguido de nova tentativa, Stop e reinício do worker com o diálogo real aberto. Consulte [evidências e limites](verificacao.md).
- A substituição permanece pendente de revisão e aceite lado a lado. Não há alegação de equivalência integral com a edição registrada.
- Nome unificado como **Blue Auto Refresh** no manifesto, popup, ação, notificações e laboratório. O [README](../README.md) usa caminhos relativos e lista os requisitos do Windows. O [registro de testes](verificacao.md) separa a validação do nome e do foco das rodadas anteriores.
- Preparação do repositório Git local. A seleção inicial inclui a extensão e seus dez ícones, testes, gerador de ícones, README, wiki e regras de exclusão. Perfis, evidências locais e cópias de terceiros ficam fora do [versionamento](../.gitignore). Sem remoto, publicação ou licença definida.
- O [README principal](../README.md) passou a ser em inglês e ganhou versões em [português do Brasil](../docs/README.pt-BR.md), [espanhol](../docs/README.es.md), [japonês](../docs/README.ja.md), [chinês simplificado](../docs/README.zh-CN.md), [francês](../docs/README.fr.md), [alemão](../docs/README.de.md), [hindi](../docs/README.hi.md), [árabe](../docs/README.ar.md) e [russo](../docs/README.ru.md). A revisão documental preservou os resultados e limites dos ensaios anteriores. Não houve nova execução dos testes da extensão.
