# Blue Auto Refresh

[English](../README.md) · [Português (Brasil)](README.pt-BR.md) · [Español](README.es.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · **Français** · [Deutsch](README.de.md) · [हिन्दी](README.hi.md) · [العربية](README.ar.md) · [Русский](README.ru.md)

Blue Auto Refresh recharge les pages dans Brave à intervalles définis ou à des heures programmées. Vous pouvez régler la minuterie et suivre le compte à rebours pour chaque onglet. L’extension demande les autorisations facultatives au moment où vous choisissez une fonction qui en a besoin.

L’extension utilise Manifest V3 et fonctionne en local, sans télémétrie, compte, dépendances externes ni étape de compilation. Dans **Advanced Options**, vous pouvez faire varier les intervalles de manière aléatoire, parcourir une liste d’URL, cliquer sur un élément ou recevoir une notification lorsqu’une condition est remplie.

## Évaluation dans un profil distinct

1. Dans un profil distinct de Brave pour ordinateur, ouvrez `brave://extensions`, activez le **Mode développeur** et cliquez sur **Charger l’extension non empaquetée**.
2. Sélectionnez le dossier [`extension/`](../extension/) à la racine du projet. Le [manifeste](../extension/manifest.json) exige Chromium 153.0.8010.36 ou une version ultérieure.
3. Ouvrez une page HTTP ou HTTPS, cliquez sur l’icône bleue, saisissez l’intervalle en secondes et appuyez sur **Start**. La valeur par défaut est de 10 secondes. Rouvrez le panneau et vérifiez que l’état **ON** s’affiche. Appuyez sur **Stop** pour arrêter le cycle.

Par défaut, la minuterie s’applique à l’URL exacte de l’onglet. Avec l’autorisation d’accéder au site, l’option **Retomar ao reabrir este endereço** (reprendre à la réouverture de cette adresse) enregistre une règle simple. Si vous appuyez sur **Stop** dans un onglet qui utilise cette règle, tous les cycles associés s’arrêtent. Pour comparer plusieurs extensions, n’utilisez qu’une minuterie par page.

**Vider le cache affecte tout le profil.** Le rechargement de tous les onglets peut entraîner la perte de modifications non enregistrées. Les clics automatiques peuvent déclencher des actions réelles. Consultez les [autorisations et données stockées](../wiki/procedencia.md) en portugais.

## Validation sous Windows

Lors de la session documentée, **les 32 tests automatisés ont réussi**. Sur des pages locales dans des profils temporaires de Brave 1.101.67, un seul clic sur **Start** suivi de **Permitir** (Autoriser) a suffi pour lancer le cycle. Le choix **Negar** (Refuser) a conservé les valeurs du formulaire. Après **Stop**, aucun rechargement supplémentaire n’a eu lieu pendant la période d’observation. Brave a autorisé l’accès au cache sans demander de confirmation.

L’environnement utilisé comprenait Node.js 26.15.0 dans le `PATH` et Brave installé dans `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe`. Les scripts utilisent des profils temporaires, des canaux de débogage (pipes), des ports sur l’interface de bouclage et le dossier local `.ops/`. Pour vérifier les boîtes de dialogue natives, il faut Brave en portugais du Brésil, une session graphique déverrouillée, PowerShell 7 avec `pwsh.exe` dans le `PATH`, UI Automation, CIM et `Add-Type`.

Pour reproduire la vérification rapide, exécutez les commandes une à une à la racine du projet.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

Pour une évaluation manuelle, `node tests/manual.mjs` met à disposition deux pages locales avec des compteurs de chargements. Les [résultats et limites](../wiki/verificacao.md) et la [comparaison des fonctionnalités](../wiki/paridade.md) sont en portugais.

## Limites et licence

Les alarmes peuvent se déclencher en retard. La réception des notifications sous Windows, la lecture audio et la reprise après un redémarrage complet du navigateur restent à vérifier. L’édition professionnelle d’Easy Auto Refresh n’a pas été testée. La comparaison ne permet pas de conclure à une équivalence fonctionnelle complète.

Le code et les icônes sont des créations originales du projet. Le paquet de l’extension de référence n’est pas fourni. Aucune licence n’a encore été choisie.
