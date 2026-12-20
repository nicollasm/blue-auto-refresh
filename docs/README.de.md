# Blue Auto Refresh

[English](../README.md) · [Português (Brasil)](README.pt-BR.md) · [Español](README.es.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · **Deutsch** · [हिन्दी](README.hi.md) · [العربية](README.ar.md) · [Русский](README.ru.md)

Blue Auto Refresh lädt Seiten in Brave in einstellbaren Abständen oder zu festgelegten Uhrzeiten neu. Sie können den Timer für jeden Tab einzeln steuern und die verbleibende Zeit ablesen. Optionale Berechtigungen fordert die Erweiterung erst an, wenn Sie die entsprechende Funktion auswählen.

Die Erweiterung basiert auf Manifest V3 und läuft lokal. Sie sendet keine Telemetriedaten und benötigt weder ein Konto noch externe Abhängigkeiten oder einen Build-Schritt. Unter **Advanced Options** können Sie zufällige Intervalle verwenden, eine URL-Liste durchlaufen, ein Element anklicken lassen oder sich benachrichtigen lassen, sobald eine Bedingung erfüllt ist.

## In einem separaten Profil ausprobieren

1. Öffnen Sie in einem separaten Profil von Brave Desktop die Seite `brave://extensions`. Aktivieren Sie den **Entwicklermodus** und wählen Sie **Entpackte Erweiterung laden**.
2. Wählen Sie den Ordner [`extension/`](../extension/) im Stammverzeichnis des Projekts. Das [Manifest](../extension/manifest.json) setzt Chromium 153.0.8010.36 oder höher voraus.
3. Öffnen Sie eine HTTP- oder HTTPS-Seite, klicken Sie auf das blaue Symbol, geben Sie das Intervall in Sekunden ein und klicken Sie auf **Start**. Der Standardwert beträgt 10 Sekunden. Öffnen Sie das Popup erneut und prüfen Sie, ob **ON** angezeigt wird. Mit **Stop** beenden Sie den Vorgang.

Standardmäßig gilt der Timer nur für die genaue URL des Tabs. Mit der Berechtigung für die Website speichert die Option **Retomar ao reabrir este endereço** (beim erneuten Öffnen dieser Adresse fortsetzen) eine einfache Regel. Mit **Stop** in einem Tab, der diese Regel verwendet, beenden Sie alle damit verknüpften Timer. Verwenden Sie beim Vergleich von Erweiterungen nur einen Timer pro Seite.

**Das Leeren des Caches betrifft das gesamte Profil.** Beim Neuladen aller Tabs können ungespeicherte Änderungen verloren gehen. Automatische Klicks können echte Aktionen auslösen. Weitere Informationen zu [Berechtigungen und gespeicherten Daten](../wiki/procedencia.md) finden Sie auf Portugiesisch.

## Überprüfung unter Windows

Im dokumentierten Durchlauf **bestanden alle 32 automatisierten Tests**. Die Prüfung erfolgte auf lokalen Seiten in temporären Profilen von Brave 1.101.67. Nach dem ersten Klick auf **Start** und der Bestätigung mit **Permitir** (Zulassen) begann der Ladezyklus. Bei **Negar** (Ablehnen) blieben die Eingaben erhalten. Nach **Stop** wurden die Seiten im Beobachtungszeitraum nicht erneut geladen. Brave gewährte den Cache-Zugriff ohne Rückfrage.

Für die Überprüfung war Node.js 26.15.0 über `PATH` verfügbar. Brave war unter `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe` installiert. Die Testumgebung nutzt temporäre Profile, Debugging-Pipes, Loopback-Ports und den lokalen Ordner `.ops/`. Für die Prüfung der nativen Dialoge sind Brave mit brasilianischem Portugiesisch als Anzeigesprache, eine entsperrte Desktopsitzung, PowerShell 7 mit `pwsh.exe` im `PATH`, UI Automation, CIM und `Add-Type` erforderlich.

Für die Kurzprüfung führen Sie die folgenden Befehle einzeln im Stammverzeichnis des Projekts aus.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

Für eine manuelle Prüfung stellt `node tests/manual.mjs` zwei lokale Seiten mit Ladezählern bereit. Die [Ergebnisse und Einschränkungen](../wiki/verificacao.md) sowie der [Funktionsvergleich](../wiki/paridade.md) sind auf Portugiesisch dokumentiert.

## Einschränkungen und Lizenz

Alarme können sich verzögern. Die Zustellung von Benachrichtigungen unter Windows, die Audiowiedergabe und die Wiederaufnahme nach einem vollständigen Browserneustart sind noch nicht validiert. Die professionelle Version von Easy Auto Refresh wurde nicht getestet. Der Vergleich belegt keine vollständige Funktionsgleichheit.

Die Implementierung und die Symbole stammen aus diesem Projekt. Das Paket der Referenzerweiterung ist nicht enthalten. Eine Lizenz wurde noch nicht ausgewählt.
