# Wiki da Blue Auto Refresh

- [Paridade com a referência](paridade.md)
- [Testes, medições e lacunas](verificacao.md)
- [Procedência, privacidade e dependências](procedencia.md)
- [Histórico local](log.md)
- [README principal em inglês](../README.md) · [Uso e validação em português](../docs/README.pt-BR.md)

## Caminho de uma recarga

O [manifesto](../extension/manifest.json) declara o [popup](../extension/popup.html) e o [worker](../extension/worker.js). O [formulário](../extension/popup.js) envia a aba, a janela, o endereço e as opções no gesto de Start. As [regras](../extension/rules.js) validam o intervalo, calculam o próximo horário e definem o escopo. O worker solicita as permissões opcionais necessárias enquanto o gesto ainda é válido. Ele registra um rascunho e deixa a fila livre durante a decisão do usuário.

Só o pedido mais recente da aba pode continuar na mesma instância, por até 120 s. A confirmação exige permissão efetiva, aba, janela, URL e ciclo compatíveis. O worker serializa as alterações e mantém um alarme compartilhado de 1 s para os ciclos ativos. Ao despertar, ele pode liberar concessões provisórias sem uso. Uma concessão isolada ou um rascunho nunca são comandos de Start. Veja os [testes de interrupção](verificacao.md).

A navegação e o fechamento atualizam o estado por ID de aba. Os [scripts de página](../extension/page.js) são injetados sob demanda no mundo isolado. A ação principal usa a API de abas, sem servidor. O servidor em [tests](../tests/) serve exclusivamente para o laboratório.

A contagem é aproximada. Um ciclo atrasado não gera uma série de recargas para compensar períodos perdidos. Uma interrupção entre gravar o próximo prazo e executar a ação pode perder aquele ciclo. Não há garantia de tempo real ou de entrega exatamente uma vez.
