$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$envPath=Join-Path $root '.env'
$key=''
if(Test-Path $envPath){ foreach($line in Get-Content $envPath){ if($line -match '^\s*GROQ_API_KEY\s*=\s*(.+)$'){ $key=$Matches[1].Trim() } } }
if(-not $key){ throw 'GROQ_API_KEY not found in .env' }

# Build asset map: path -> base64
$assets=@{}
Get-ChildItem -File -Recurse (Join-Path $root 'public') | ForEach-Object {
  $rel='/'+$_.FullName.Substring((Join-Path $root 'public').Length+1).Replace('\','/')
  $assets[$rel]=[Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName))
}
$jsonAssets=$assets | ConvertTo-Json -Compress -Depth 4

$src=Get-Content (Join-Path $PSScriptRoot 'standalone.js') -Raw
$src=$src.Replace('__GROQ_KEY__',$key)
# insert assets constant before server creation
$inject="const ASSETS = $jsonAssets;`n"
$src=$src.Replace('const server = http.createServer', $inject+'const server = http.createServer')

$built=Join-Path $PSScriptRoot 'standalone-built.cjs'
# pkg needs CommonJS
$src=$src -replace "import 'dotenv/config';",'' -replace "import http from 'node:http';","const http = require('node:http');" -replace "import fs from 'node:fs';","" -replace "import path from 'node:path';","const path = require('node:path');" -replace "import \{ fileURLToPath \} from 'node:url';",""
Set-Content -Path $built -Value $src -Encoding UTF8

Push-Location $root
npx --yes pkg@5.8.1 $built --targets node18-win-x64 --output (Join-Path $root 'dist\FiveNightsAtJetts-Standalone.exe') | Out-Host
Pop-Location
$exe=Join-Path $root 'dist\FiveNightsAtJetts-Standalone.exe'
if(Test-Path $exe){ "STANDALONE EXE: $exe ($((Get-Item $exe).Length) bytes)" } else { throw 'Build failed' }
