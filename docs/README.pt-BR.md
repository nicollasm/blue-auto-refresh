# Blue Auto Refresh

[English](../README.md) · **Português (Brasil)** · [Español](README.es.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md) · [العربية](README.ar.md) · [Русский](README.ru.md)

Extensão para o Brave que recarrega páginas por intervalo ou horário, com controle por aba, contagem regressiva e permissões opcionais sob demanda.

A extensão usa Manifest V3 e funciona localmente, sem telemetria, conta, dependências externas ou etapa de compilação. Em **Advanced Options**, você pode sortear intervalos, percorrer uma lista de URLs, clicar em um elemento ou receber avisos quando uma condição for atendida.

## Uso em perfil de avaliação

1. Em um perfil separado do Brave Desktop, abra `brave://extensions`, ative o **Modo do desenvolvedor** e escolha **Carregar sem compactação**.
2. Selecione a pasta [`extension/`](../extension/) na raiz do projeto. O [manifesto](../extension/manifest.json) exige Chromium 153.0.8010.36 ou posterior.
3. Abra uma página HTTP(S), clique no ícone azul, informe o intervalo em segundos e pressione **Start**. O padrão é 10 segundos. Confira **ON** ao reabrir o painel. Use **Stop** para encerrar.

Por padrão, o ciclo vale para a URL exata da aba. **Retomar ao reabrir este endereço** salva uma regra simples com autorização para o site. Ao clicar em **Stop** em uma aba que usa essa regra, você encerra todos os ciclos vinculados. Ao comparar com outra extensão, use apenas um temporizador por página.

**Limpar o cache** afeta todo o perfil. Recarregar todas as abas pode descartar edições em andamento. Cliques automáticos podem executar ações reais. Confira as [permissões e os dados armazenados](../wiki/procedencia.md).

## Validação no Windows

Na rodada registrada, **32 de 32 testes automatizados passaram**. Em perfis descartáveis do Brave 1.101.67, com páginas locais, o ciclo começou com um único clique em **Start** seguido de **Permitir**. **Negar** preservou o formulário e **Stop** impediu novas recargas durante a observação. O Brave concedeu acesso ao cache sem exibir uma caixa de confirmação.

Os ensaios usaram Node.js 26.15.0 no `PATH` e Brave em `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe`. O laboratório usa perfis temporários, pipes de depuração, portas de loopback e a pasta local `.ops/`. Os diálogos exigem Brave em português do Brasil, sessão gráfica desbloqueada e PowerShell 7 com `pwsh.exe` no `PATH`, UI Automation, CIM e `Add-Type`.

Para reproduzir a verificação curta, execute um comando por vez na raiz do projeto.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

Para avaliação manual, `node tests/manual.mjs` fornece duas páginas locais com contadores. Consulte os [resultados e limites](../wiki/verificacao.md) e a [comparação funcional](../wiki/paridade.md).

## Limites e licença

Os alarmes podem atrasar. A entrega de notificações pelo Windows, o áudio e a retomada após reiniciar o navegador inteiro permanecem sem validação. A edição profissional do Easy Auto Refresh não foi testada. A comparação não demonstra paridade integral.

A implementação e os ícones são próprios. O pacote de referência não acompanha o projeto. Licença ainda não definida.
