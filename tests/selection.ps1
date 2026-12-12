$ErrorActionPreference = 'Stop'
$ai = New-Object -ComObject Illustrator.Application
$src = Get-Content -Raw -Encoding UTF8 'panel/host/box.jsx'
$payload = node -e "require('./panel/engine');require('./panel/paper');const {w,h,list}=Box31.sketch({slian:1});console.log(JSON.stringify({w,h,list}));"
$test=Get-Content 'tests/selection-smoke.jsx' -Raw -Encoding UTF8
$result=$ai.DoJavaScript($src+"`n"+$test.Replace('DATA',$payload));$result
if($result -match 'manual=OK:([^;]+)'){
 $path=$Matches[1];if($path -match '\\box31_[0-9]+_[0-9]+\.png$' -and (Split-Path $path) -eq $env:TEMP){ Copy-Item -LiteralPath $path -Destination 'tests/results/manual.png';Remove-Item -LiteralPath $path }
}
$ai.DoJavaScript('"documents after test: " + app.documents.length;');[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai)
