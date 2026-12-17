$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
Add-Type -AssemblyName System.Drawing
$iconPath = Join-Path $PSScriptRoot 'tray.ico'
$bitmap = [Drawing.Bitmap]::new(64,64)
$g = [Drawing.Graphics]::FromImage($bitmap)
$g.SmoothingMode = 'AntiAlias'
$g.ScaleTransform(64/36,64/36)
function Add-LogoFace($color,$xy) {
  $brush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color))
  $points = for ($i=0;$i -lt $xy.Length;$i+=2) { [Drawing.Point]::new($xy[$i],$xy[$i+1]) }
  $g.FillPolygon($brush,[Drawing.Point[]]$points)
  $brush.Dispose()
}
Add-LogoFace '#ff8b46' @(18,1,34,10,18,19,2,10)
Add-LogoFace '#fa6423' @(2,14,16,22,16,35,2,27)
Add-LogoFace '#d94c18' @(20,22,34,14,34,27,20,35)
$g.Dispose()
$png = [IO.MemoryStream]::new()
$bitmap.Save($png,[Drawing.Imaging.ImageFormat]::Png)
$bitmap.Dispose()
$w = [IO.BinaryWriter]::new([IO.File]::Create($iconPath))
try {
  $w.Write([byte[]]@(0,0,1,0,1,0,64,64,0,0,1,0,32,0))
  $w.Write([int]$png.Length)
  $w.Write([int]22)
  $w.Write($png.ToArray())
} finally { $w.Dispose(); $png.Dispose() }
& $csc /nologo /target:winexe /optimize+ /codepage:65001 /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Management.dll "/win32icon:$iconPath" "/out:$root\Snap2Space.exe" "$PSScriptRoot\Tray.cs"
if ($LASTEXITCODE) { throw 'Tray build failed' }
