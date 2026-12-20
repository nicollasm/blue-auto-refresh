# Procedência e privacidade

[Índice](index.md) · [Comparação](paridade.md) · [Testes](verificacao.md)

## Origem dos arquivos

O projeto começou em uma pasta vazia, sem Git. A Blue Auto Refresh foi escrita para esta tarefa em HTML, CSS e JavaScript nativos. O desenho das duas setas foi construído com arcos e polígonos em [tools/icons.ps1](../tools/icons.ps1). O script usa System.Drawing do Windows para gerar os PNGs em [extension/icons](../extension/icons/). Já estão prontos para uso. Para regenerar em PowerShell, execute `& .\tools\icons.ps1`.

A referência funcional foi o pacote público instalado **Easy Auto Refresh 6.5**, da ksoft. Houve inspeção direta dos arquivos distribuídos e execução de uma cópia temporária para comparação. O código, os PNGs, sons, estilos e arquivos de registro desse pacote não foram incorporados nem redistribuídos. Os textos curtos dos controles básicos identificam ações solicitadas pelo usuário. Não se reivindica afiliação com o fornecedor ou com a Brave.

A extensão não depende de npm, frameworks, CDNs, fontes externas, código remoto, bibliotecas copiadas ou downloads. Testes usam módulos nativos do Node.js e o binário local do Brave. Os diálogos nativos usam PowerShell 7 e UI Automation do Windows. A regeneração dos ícones usa PowerShell e System.Drawing. REA e os critérios do gstack foram ferramentas de trabalho, sem componentes incluídos no pacote.

**Licença pendente.** Nenhuma licença foi selecionada. A intenção futura de abrir o código não equivale a uma concessão de direitos. Antes de publicar, revisar autoria, nome, documentação e licença. A pasta local de evidências `.ops/` fica fora do versionamento por [regra de exclusão](../.gitignore).

## Permissões

| Permissão | Finalidade e limite |
| --- | --- |
| `activeTab` | Acesso temporário à aba acionada, inclusive para conferir sua URL. |
| `scripting` | Reiniciar o contador na digitação e, se escolhidos, selecionar, clicar, pesquisar e tocar som. Nenhum content script global. |
| `storage` | Preferências locais e estado da sessão entre despertares do worker. |
| `alarms` | Acordar o worker e atualizar prazos e contadores. |
| `tabs`, opcional | Filtrar abas HTTP(S) na janela ou verificar destinos de uma lista que cruza origens. A permissão permite visualizar URLs de outras abas enquanto concedida. |
| `notifications`, opcional | Criar avisos do navegador e localizar a aba ao clicar. A concessão pode continuar após Stop. |
| `browsingData`, opcional | Remover somente o cache HTTP do perfil com `removeCache`. A API tem capacidade mais ampla que a operação usada. |
| Hosts HTTP(S), opcionais | Para a retomada, pede só o protocolo e o host selecionados. O padrão de permissão do Chromium abrange as portas do host. A regra compara também a porta. |

A ação geral de esquecer limpa as preferências em disco, para ciclos ligados a regras salvas e tenta liberar permissões opcionais ociosas. Nos [testes de diálogos reais](verificacao.md), Stop retirou o acesso a abas, cache e site depois de um ciclo ativo. O acesso a notificações permaneceu concedido. O worker distingue as concessões recém-pedidas das anteriores e protege as usadas por outros ciclos, regras salvas e pedidos em andamento.

## Dados

- Em `storage.local` ficam segundos por endereço e, apenas quando solicitadas, regras simples de retomada. As chaves derivam da URL ou origem por SHA-256. O identificador pode ser correlacionado por tentativa de endereços conhecidos. Não é anonimização. Uma concessão persistente também identifica o site para o navegador.
- Em `storage.session` podem ficar a URL da aba, as opções e o rascunho, inclusive seletor, lista de URLs, busca e som local. Stop pode manter o rascunho para reuso. Fechar a aba remove o estado dessa aba. Evite incluir segredos nos campos ou nas URLs.
- A sessão também guarda identificadores aleatórios de instância e ciclo e uma lista provisória de nomes de permissões e padrões de host para limpeza. Se o worker morrer antes da resposta, um item ainda sem concessão pode permanecer na lista até outra decisão ou o fim da sessão. A autorização de continuar um pedido fica apenas em memória.
- A digitação envia só um sinal de atividade. A busca é local na página principal e retorna uma condição booleana. O seletor visual transmite o caminho CSS escolhido. Os avisos não contêm o texto procurado nem a URL.
- Sem coleta de métricas, sincronização de preferências, analytics ou chamadas a serviços da extensão. A política do pacote bloqueia conexões nas páginas da extensão. Recarregar sites, navegar pela lista e clicar em elementos pode gerar tráfego e efeitos próprios desses sites. O cache global e os cliques merecem atenção especial.

Referências oficiais consultadas sobre [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [abas](https://developer.chrome.com/docs/extensions/reference/api/tabs), [permissões opcionais](https://developer.chrome.com/docs/extensions/reference/api/permissions), [armazenamento](https://developer.chrome.com/docs/extensions/reference/api/storage) e [alarmes](https://developer.chrome.com/docs/extensions/reference/api/alarms).
