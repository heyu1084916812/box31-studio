param([ValidateSet('window','cup','label','band','lock')][string]$Layout='lock')
$ErrorActionPreference = 'Stop'
$ai = [Runtime.InteropServices.Marshal]::GetActiveObject('Illustrator.Application')
$src = Get-Content -Raw -Encoding UTF8 'panel/host/box.jsx'
$payload = node -e "for(const k of ['engine','paper','catalog','materials','contour','drafting'])require('./panel/'+k);const layouts={window:{slian:1,hzkc:1,windowX:4,windowY:-20},cup:{slian:9},label:{slian:10},band:{slian:11},lock:{slian:1,schxin:2,hegk:5,csk:0}};console.log(JSON.stringify(Box31.drawing(Box31.sketch(layouts['$Layout']),{dims:true,bleed:3})));"
if ($LASTEXITCODE -ne 0 -or !$payload) { throw 'Missing drawing' }
$test=Get-Content 'tests/host-smoke.jsx' -Raw -Encoding UTF8
$result=$ai.DoJavaScript("(function(){`n"+$src+"`nreturn "+$test.TrimStart([char]0xFEFF).Replace('DATA',$payload)+"`n})()");$result
if($result -match 'png=OK:([^;]+)'){
 $path=$Matches[1];if($path -match '\\box31_[0-9]+_[0-9]+\.png$' -and (Split-Path $path) -eq $env:TEMP){ Copy-Item -LiteralPath $path -Destination 'tests/results/illustrator.png';Remove-Item -LiteralPath $path }
}
$ai.DoJavaScript('"documents after test: " + app.documents.length;');[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai)
if($result -notmatch '^OK:.*png=OK:'){throw 'Illustrator drawing check failed'}
