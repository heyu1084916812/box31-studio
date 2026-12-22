param([ValidateSet('window','cup','label','band','lock','plate','large')][string]$Layout='lock')
$ErrorActionPreference = 'Stop'
$ai = [Runtime.InteropServices.Marshal]::GetActiveObject('Illustrator.Application')
$src = Get-Content -Raw -Encoding UTF8 'panel/host/box.jsx'
$payload = node -e "for(const k of ['engine','paper','catalog','materials','contour','drafting'])require('./panel/'+k);const layouts={large:{slian:2,hegk3:2,hzcd2:320,hzkd2:270,hzgd2:130},window:{slian:1,hzkc:1,windowX:4,windowY:-20},cup:{slian:9},label:{slian:10},band:{slian:11},lock:{slian:1,schxin:2,hegk:5,csk:0}};console.log(JSON.stringify(Box31.drawing(Box31.sketch(layouts['$Layout']),{dims:true,bleed:3,productName:'$Layout'==='large'?'\u67da\u5b50\u6c14\u6ce1\u6c34':''})));"
if ($Layout -eq 'plate'){
 $payload = node -e "for(const k of ['engine','paper','catalog','materials','contour','drafting','plates'])require('./panel/'+k);const B=Box31,styles=B.installPlates(require('./panel/refs.json').map(B.referenceSheet)).flatMap(f=>f.styles);const p=B.selectStyle(B.defaults,styles.find(s=>s.label.endsWith(' 362080')));B.changeValue(p,'sheetWidth',393.9);console.log(JSON.stringify(B.drawing(B.sketch(p),{dims:true,bleed:3})))"
}
if ($LASTEXITCODE -ne 0 -or !$payload) { throw 'Missing drawing' }
$test=Get-Content 'tests/host-smoke.jsx' -Raw -Encoding UTF8
$result=$ai.DoJavaScript("(function(){`n"+$src+"`nreturn "+$test.TrimStart([char]0xFEFF).Replace('DATA',$payload)+"`n})()");$result
if($result -match 'png=OK:([^;]+)'){
 $path=$Matches[1];if($path -match '\\box31_[0-9]+_[0-9]+\.png$' -and (Split-Path $path) -eq $env:TEMP){ Copy-Item -LiteralPath $path -Destination 'tests/results/illustrator.png';Remove-Item -LiteralPath $path }
}
$after=$ai.DoJavaScript('String(app.documents.length);')
"documents after test: $after"
if ($result -match 'before=(\d+)' -and $after -ne $Matches[1]){throw 'Unexpected document count'}
[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai)
if($result -match 'compound=([^;]+)'){
 $json=$Matches[1]
 if($Layout -eq 'lock'){
  $json | node -e "for(const k of ['engine','paper','catalog','materials','contour','drafting'])require('./panel/'+k);const B=Box31,p={slian:1,schxin:2,hegk:5,csk:0},paths=JSON.parse(require('fs').readFileSync(0,'utf8'));const m=B.sketch({...p,customWindow:{registration:B.registration(B.sketch(p)),paths}});require('assert').deepStrictEqual(B.drawing(m).windows.map(it=>it.ps),paths);console.log('AI compound round-trip OK');"
  if($LASTEXITCODE -ne 0){throw 'Compound round-trip failed'}
 }
 $paths=ConvertFrom-Json -InputObject $json
 if($paths.Count -ne 2 -or $paths[0].Count -ne 4 -or $paths[1].Count -ne 4){throw 'Missing compound paths'}
 $coords=foreach($ring in $paths){foreach($point in $ring){foreach($pair in $point){if([Math]::Abs($pair[0]-174) -lt .001 -and [Math]::Abs($pair[1]-130) -lt .001){1}}}}
 if(!$coords){throw 'Missing curve handles'}
}
if($result -notmatch '^OK:.*png=OK:'){throw 'Illustrator drawing check failed'}
