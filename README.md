# Blue Auto Refresh

**English** · [Português (Brasil)](docs/README.pt-BR.md) · [Español](docs/README.es.md) · [日本語](docs/README.ja.md) · [简体中文](docs/README.zh-CN.md) · [Français](docs/README.fr.md) · [Deutsch](docs/README.de.md) · [हिन्दी](docs/README.hi.md) · [العربية](docs/README.ar.md) · [Русский](docs/README.ru.md)

Blue Auto Refresh reloads pages in Brave on a timer or at scheduled times. You can control each tab separately and see the countdown to the next reload. The extension requests optional permissions only when you choose a feature that needs them.

Built on Manifest V3, the extension runs locally without telemetry, an account, external dependencies or a build step. Under **Advanced Options**, you can randomize intervals, cycle through a list of URLs, click a page element or receive a notification when a condition is met.

## Try it in a separate profile

1. In a separate Brave Desktop profile, open `brave://extensions`, enable **Developer mode** and select **Load unpacked**.
2. Select the [`extension/`](extension/) folder in the project root. The [manifest](extension/manifest.json) requires Chromium 153.0.8010.36 or later.
3. Open an HTTP or HTTPS page, click the blue icon, enter the interval in seconds and press **Start**. The default is 10 seconds. Reopen the popup to check for **ON**. Press **Stop** to end the cycle.

By default, the timer applies to the tab’s exact URL. With site access, **Retomar ao reabrir este endereço** (resume when you reopen this address) saves a simple rule. Pressing **Stop** in a tab using that rule ends all linked cycles. When comparing extensions, run only one timer per page.

**Clearing the cache affects the entire profile.** Reloading all tabs can discard unsaved edits. Automated clicks can trigger real actions. See [permissions and stored data](wiki/procedencia.md) in Portuguese.

## Windows validation

**All 32 automated tests passed** in the recorded run. On local pages in disposable Brave 1.101.67 profiles, the cycle began after a single click on **Start** followed by **Permitir** (Allow). **Negar** (Deny) preserved the form values. No further reloads occurred during observation after **Stop**. Brave granted cache access without a confirmation dialog.

The recorded setup used Node.js 26.15.0 on `PATH` and Brave at `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe`. The harness uses temporary profiles, debugging pipes, loopback ports and the local `.ops/` folder. Native dialog checks require Brave in Brazilian Portuguese, an unlocked desktop session, PowerShell 7 with `pwsh.exe` on `PATH`, UI Automation, CIM and `Add-Type`.

To repeat the short check, run these commands one at a time from the project root.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

For manual evaluation, `node tests/manual.mjs` serves two local pages with load counters. The [results and limitations](wiki/verificacao.md) and [feature comparison](wiki/paridade.md) are in Portuguese.

## Limitations and license

Alarms can fire late. Windows notification delivery, audio playback and resuming after a full browser restart remain unverified. The professional edition of Easy Auto Refresh was not tested. Full feature parity has not been established.

The implementation and icons are original. The reference extension’s package is not included. No license has been selected.
