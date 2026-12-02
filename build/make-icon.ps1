$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class IconMaker {
  [DllImport("user32.dll")] public static extern IntPtr CreateIconIndirect(ref ICONINFO info);
  [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct ICONINFO {
    public bool fIcon; public int xHotspot; public int yHotspot;
    public IntPtr hbmMask; public IntPtr hbmColor;
  }
}
'@
$root=Split-Path -Parent $PSScriptRoot
$size=64
$bmp=New-Object System.Drawing.Bitmap $size,$size
$g=[System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::FromArgb(3,7,9))
$red=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255,59,48))
$g.FillRectangle($red,12,17,40,35)
$dark=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(12,18,20))
$g.FillRectangle($dark,16,21,32,27)
$amber=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255,180,59))
$g.FillRectangle($amber,22,27,8,5); $g.FillRectangle($amber,34,27,8,5)
$white=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220,216,200))
for($i=0;$i -lt 5;$i++){ $g.FillRectangle($white,22+$i*5,40,3,6) }
$g.Dispose()

$hicon=$bmp.GetHicon()
$icon=[System.Drawing.Icon]::FromHandle($hicon)
$path=Join-Path $root 'jett.ico'
$fs=[IO.File]::Create($path); $icon.Save($fs); $fs.Dispose()
$icon.Dispose(); [IconMaker]::DestroyIcon($hicon) | Out-Null
"ICON: $path ($((Get-Item $path).Length) bytes)"
