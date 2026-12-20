# Desenho próprio em coordenadas de 128 unidades. Requer Windows e System.Drawing.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$icons = Join-Path $PSScriptRoot '..\extension\icons'
[void][System.IO.Directory]::CreateDirectory($icons)
foreach ($kind in @('blue','on','reset')) {
    foreach ($size in @(16,32,48,128)) {
        if ($kind -ne 'blue' -and $size -gt 48) { continue }
        $bitmap = [System.Drawing.Bitmap]::new($size,$size)
        $g = [System.Drawing.Graphics]::FromImage($bitmap)
        $g.SmoothingMode = 'AntiAlias'
        $g.ScaleTransform(($size / 128.0),($size / 128.0))
        $palette = @{blue='#2463E8';on='#008DFF';reset='#594BCE'}
        $color = [System.Drawing.ColorTranslator]::FromHtml($palette[$kind])
        $brush = [System.Drawing.SolidBrush]::new($color)
        $ink = if ($kind -eq 'blue') { $brush } else {
            $g.FillEllipse($brush,0,0,128,128)
            $g.TranslateTransform(12,12)
            $g.ScaleTransform(0.81,0.81)
            [System.Drawing.Brushes]::White
        }
        $pen = [System.Drawing.Pen]::new($ink,16)
        $pen.StartCap = 'Round'
        $pen.EndCap = 'Round'
        for ($turn=0; $turn -lt 2; $turn++) {
            $g.DrawArc($pen,20,20,88,88,191,128)
            $g.FillPolygon($ink,[System.Drawing.Point[]]@(
                [System.Drawing.Point]::new(70,45),[System.Drawing.Point]::new(109,45),
                [System.Drawing.Point]::new(108,6)))
            $g.TranslateTransform(128,128)
            $g.RotateTransform(180)
        }
        $bitmap.Save((Join-Path $icons "$kind$size.png"),[System.Drawing.Imaging.ImageFormat]::Png)
        $pen.Dispose()
        $brush.Dispose()
        $g.Dispose()
        $bitmap.Dispose()
    }
}
