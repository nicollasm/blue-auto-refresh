# Blue Auto Refresh

[English](../README.md) · [Português (Brasil)](README.pt-BR.md) · [Español](README.es.md) · [日本語](README.ja.md) · **简体中文** · [Français](README.fr.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md) · [العربية](README.ar.md) · [Русский](README.ru.md)

Blue Auto Refresh 是一款适用于 Brave 的扩展，可按设定的间隔或在指定时间自动刷新页面。每个标签页都可以单独设置计时器并查看倒计时。只有在选择需要额外权限的功能时，扩展才会申请相应的可选权限。

扩展采用 Manifest V3，在本地运行，不发送遥测数据，无需账号、外部依赖或构建步骤。在 **Advanced Options** 中，可以设置随机刷新间隔、轮流访问网址列表中的页面、点击页面元素，或在满足条件时接收通知。

## 使用独立的浏览器个人资料进行评估

1. 在 Brave 桌面版中使用独立的浏览器个人资料，打开 `brave://extensions`，启用**开发者模式**，选择**加载已解压的扩展程序**。
2. 选择项目根目录下的 [`extension/`](../extension/) 文件夹。[清单文件](../extension/manifest.json)要求使用 Chromium 153.0.8010.36 或更高版本。
3. 打开一个 HTTP 或 HTTPS 页面，点击蓝色图标，输入以秒为单位的刷新间隔，然后点击 **Start**。默认间隔为 10 秒。重新打开弹出面板，确认状态为 **ON**。点击 **Stop** 即可停止。

默认情况下，计时器仅适用于与该标签页网址完全匹配的页面。授予网站访问权限并选择 **Retomar ao reabrir este endereço**（再次打开此网址时恢复），即可保存一条简单规则。在使用该规则的标签页中点击 **Stop**，会停止与该规则关联的所有计时器。与其他扩展比较时，每个页面只运行一个计时器。

**清除缓存会影响当前浏览器个人资料下的所有网站。** 刷新所有标签页可能导致尚未保存的修改丢失。自动点击可能触发实际操作。详见[权限与存储的数据](../wiki/procedencia.md)（葡萄牙语）。

## Windows 验证记录

根据已有验证记录，**32 项自动化测试全部通过**。测试使用 Brave 1.101.67 的临时个人资料和本地页面。首次点击 **Start** 后选择 **Permitir**（允许），计时器即开始运行。选择 **Negar**（拒绝）后，表单中的值仍会保留。点击 **Stop** 后，在观察期内未发生新的刷新。Brave 直接授予了缓存访问权限，没有显示确认对话框。

验证环境中的 Node.js 26.15.0 已加入 `PATH`，Brave 的安装路径为 `%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe`。测试工具使用临时浏览器个人资料、调试管道、回环端口和本地 `.ops/` 文件夹。验证原生对话框时，需要将 Brave 的界面语言设为巴西葡萄牙语，保持桌面会话解锁，并使用 PowerShell 7（`pwsh.exe` 位于 `PATH` 中）、UI Automation、CIM 和 `Add-Type`。

要复现简短验证，请在项目根目录中逐条运行以下命令。

```powershell
node --test --test-reporter=spec tests/rules.test.mjs tests/worker.test.mjs
node tests/brave.mjs
node tests/dialogs.mjs tabs
```

手动评估时，可运行 `node tests/manual.mjs` 启动两个带有加载计数器的本地页面。[验证结果与限制](../wiki/verificacao.md)和[功能对比](../wiki/paridade.md)均以葡萄牙语撰写。

## 限制与许可

定时任务可能延迟触发。Windows 通知能否正常送达、音频能否播放以及完全重启浏览器后能否恢复运行，仍有待验证。未测试 Easy Auto Refresh 专业版，现有对比无法证明两者的功能完全一致。

实现代码与图标均为本项目原创。项目不包含作为对比对象的扩展程序包。尚未选定许可证。
