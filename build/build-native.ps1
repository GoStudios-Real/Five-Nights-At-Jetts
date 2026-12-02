$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$out=Join-Path $root 'dist'
New-Item -ItemType Directory -Force $out | Out-Null

# 1) rebuild the embedded-asset server exe with latest game + key
& (Join-Path $PSScriptRoot 'build-standalone.ps1') | Out-Host
$server=Join-Path $out 'FiveNightsAtJetts-Standalone.exe'
if(-not (Test-Path $server)){ throw 'Server build failed' }

# 2) build the native WebView2 window app
$proj=Join-Path $PSScriptRoot 'NativeApp.csproj'
Set-Content -Path $proj -Value @'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <UseWindowsForms>true</UseWindowsForms>
    <AssemblyName>FiveNightsAtJetts</AssemblyName>
    <RootNamespace>FiveNightsAtJetts</RootNamespace>
    <PublishSingleFile>true</PublishSingleFile>
    <SelfContained>true</SelfContained>
    <RuntimeIdentifier>win-x64</RuntimeIdentifier>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
    <ApplicationIcon>jett.ico</ApplicationIcon>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="NativeApp.cs" />
    <PackageReference Include="Microsoft.Web.WebView2" Version="1.0.2903.40" />
  </ItemGroup>
</Project>
'@ -Encoding UTF8

Push-Location $PSScriptRoot
dotnet publish $proj -c Release -o (Join-Path $out 'native') | Out-Host
Pop-Location

$final=Join-Path $out 'FiveNightsAtJetts-Native'
New-Item -ItemType Directory -Force $final | Out-Null
Copy-Item (Join-Path $out 'native\FiveNightsAtJetts.exe') (Join-Path $final 'FiveNightsAtJetts.exe') -Force
Copy-Item $server (Join-Path $final 'jett-server.exe') -Force
Copy-Item (Join-Path $PSScriptRoot 'jett.ico') (Join-Path $final 'jett.ico') -Force
# WebView2 runtime loader files (if any)
Get-ChildItem (Join-Path $out 'native') -Filter 'WebView2*.dll' -ErrorAction SilentlyContinue | ForEach-Object { Copy-Item $_.FullName $final -Force }

# clean up intermediate build outputs so only the final game folder remains
Remove-Item (Join-Path $out 'native') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $server -Force -ErrorAction SilentlyContinue
Set-Content -Path (Join-Path $final 'START HERE.txt') -Value "Double-click FiveNightsAtJetts.exe to play.`r`nKeep all files in this folder together.`r`nNo browser, no CMD, no installation needed." -Encoding UTF8

"NATIVE EXE: $final\FiveNightsAtJetts.exe"
Get-ChildItem $final | Select-Object Name,Length | Format-Table -AutoSize
