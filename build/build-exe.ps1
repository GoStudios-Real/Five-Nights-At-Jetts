# Builds a real Windows .exe launcher for Five Nights at Jett's.
# Requires the .NET SDK (installed) and Node.js on the player's machine.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out  = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $out | Out-Null

$proj = Join-Path $PSScriptRoot 'Launcher.csproj'
$csproj = @'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <UseWindowsForms>false</UseWindowsForms>
    <AssemblyName>FiveNightsAtJetts</AssemblyName>
    <RootNamespace>FiveNightsAtJetts</RootNamespace>
    <PublishSingleFile>true</PublishSingleFile>
    <SelfContained>false</SelfContained>
    <RuntimeIdentifier>win-x64</RuntimeIdentifier>
    <EnableDefaultCompileItems>true</EnableDefaultCompileItems>
  </PropertyGroup>
</Project>
'@
Set-Content -Path $proj -Value $csproj -Encoding UTF8

Push-Location $PSScriptRoot
dotnet publish $proj -c Release -o (Join-Path $out 'launcher') | Out-Host
Pop-Location

$exe = Join-Path $out 'launcher\FiveNightsAtJetts.exe'
if (Test-Path $exe) {
    Copy-Item $exe (Join-Path $out 'FiveNightsAtJetts.exe') -Force
    Write-Host "EXE built: $out\FiveNightsAtJetts.exe"
} else {
    throw "Build failed: exe not found"
}
