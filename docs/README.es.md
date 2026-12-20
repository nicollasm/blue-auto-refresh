# Blue Auto Refresh

[English](../README.md) · [Português (Brasil)](README.pt-BR.md) · **Español** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md) · [العربية](README.ar.md) · [Русский](README.ru.md)

Blue Auto Refresh recarga páginas en Brave a intervalos definidos o a horas programadas. Puedes controlar el temporizador de cada pestaña y consultar la cuenta atrás. La extensión solicita los permisos opcionales solo al elegir una función que los necesita.

La extensión utiliza Manifest V3 y funciona de forma local, sin telemetría, cuenta, dependencias externas ni compilación previa. En **Advanced Options** puedes usar intervalos aleatorios, recorrer una lista de URL, hacer clic en un elemento o recibir un aviso cuando se cumpla una condición.

## Evaluación en un perfil separado

1. En un perfil independiente de Brave Desktop, abre `brave://extensions`, activa el **Modo de desarrollador** y selecciona **Cargar descomprimida**.
2. Selecciona la carpeta [`extension/`](../extension/) en la raíz del proyecto. El [manifiesto](../extension/manifest.json) requiere Chromium 153.0.8010.36 o posterior.
3. Abre una página HTTP o HTTPS, pulsa el icono azul, indica el intervalo en segundos y pulsa **Start**. El valor predeterminado es de 10 segundos. Vuelve a abrir el panel y comprueba que indique **ON**. Pulsa **Stop** para detener el ciclo.

De forma predeterminada, el temporizador se aplica a la URL exacta de la pestaña. Con permiso de acceso al sitio, **Retomar ao reabrir este endereço** (reanudar al volver a abrir esta dirección) guarda una regla sencilla. Si pulsas **Stop** en una pestaña que usa esa regla, se detienen todos los ciclos vinculados. Si comparas extensiones, utiliza un solo temporizador por página.

**Borrar la caché afecta a todo el perfil.** Al recargar todas las pestañas se pueden perder cambios sin guardar. Los clics automáticos pueden ejecutar acciones reales. Consulta los [permisos y datos almacenados](../wiki/procedencia.md) en portugués.

## Validación en Windows

En la ejecución documentada **se superaron las 32 pruebas automatizadas**. Con páginas locales en perfiles desechables de Brave 1.101.67, bastó con pulsar **Start** una vez y elegir **Permitir** para iniciar el ciclo. **Negar** conservó los valores del formulario. Tras pulsar **Stop**, no hubo más recargas durante el periodo de observación. Brave concedió acceso a la caché sin pedir confirmación.

Se utilizó Node.js 26.15.0 en `PATH` y Brave en `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe`. El entorno de pruebas usa perfiles temporales, canales de depuración mediante pipes, puertos de la interfaz de bucle local y la carpeta local `.ops/`. Para comprobar los diálogos nativos se necesita Brave en portugués de Brasil, una sesión gráfica desbloqueada, PowerShell 7 con `pwsh.exe` en `PATH`, UI Automation, CIM y `Add-Type`.

Para repetir la comprobación breve, ejecuta los comandos uno a uno desde la raíz del proyecto.

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

Para la evaluación manual, `node tests/manual.mjs` sirve dos páginas locales con contadores de carga. Los [resultados y límites](../wiki/verificacao.md) y la [comparación funcional](../wiki/paridade.md) están en portugués.

## Limitaciones y licencia

Las alarmas pueden retrasarse. Quedan por validar la entrega de notificaciones a través de Windows, la reproducción de audio y la reanudación tras reiniciar por completo el navegador. No se probó la edición profesional de Easy Auto Refresh. La comparación no demuestra una equivalencia funcional total.

La implementación y los iconos son propios. El proyecto no incluye el paquete de referencia. Aún no se ha elegido una licencia.
