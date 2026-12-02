$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$out=Join-Path $root 'dist'
New-Item -ItemType Directory -Force $out | Out-Null

# 1) Rebuild the self-contained server exe (pkg) with the latest game + key.
& (Join-Path $PSScriptRoot 'build-standalone.ps1') | Out-Host
$serverExe=Join-Path $out 'FiveNightsAtJetts-Standalone.exe'
if(-not (Test-Path $serverExe)){ throw 'Server exe build failed' }

# 2) Build a Windows GUI launcher (no console window).
$proj=Join-Path $PSScriptRoot 'SilentLauncher.csproj'
Set-Content -Path $proj -Value @'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <AssemblyName>FiveNightsAtJetts</AssemblyName>
    <RootNamespace>FiveNightsAtJetts</RootNamespace>
    <PublishSingleFile>true</PublishSingleFile>
    <SelfContained>false</SelfContained>
    <RuntimeIdentifier>win-x64</RuntimeIdentifier>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="SilentLauncher.cs" />
  </ItemGroup>
</Project>
'@ -Encoding UTF8

Push-Location $PSScriptRoot
dotnet publish $proj -c Release -o (Join-Path $out 'silent') | Out-Host
Pop-Location

# 3) Package: final exe + hidden server exe beside it in a quiet subfolder.
$finalDir=Join-Path $out 'FiveNightsAtJetts'
New-Item -ItemType Directory -Force $finalDir | Out-Null
Copy-Item (Join-Path $out 'silent\FiveNightsAtJetts.exe') (Join-Path $finalDir 'FiveNightsAtJetts.exe') -Force
Copy-Item $serverExe (Join-Path $finalDir 'jett-server.exe') -Force

"FINAL EXE: $finalDir\FiveNightsAtJetts.exe"
