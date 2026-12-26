param([ValidateSet('window','cup','label','band','lock','plate','large','film','kit')][string]$Layout='lock')
$ErrorActionPreference = 'Stop'
$src = Get-Content -Raw -Encoding UTF8 'panel/host/box.jsx'
$generator = @'
const assert=require('node:assert/strict');
for(const k of ['engine','paper','catalog','assembly','materials','contour','drafting','plates'])require('./panel/'+k);
const B=Box31, layout=process.argv[1];
const layouts={
  large:{slian:2,hegk3:2,hzcd2:320,hzkd2:270,hzgd2:130},window:{slian:1,hzkc:1,windowX:4,windowY:-20},
  cup:{slian:9},label:{slian:10},band:{slian:11},lock:{slian:1,schxin:2,hegk:5,csk:0},kit:{slian:8,kitStyle:1}
};
let p=layouts[layout];
if(layout==='plate'||layout==='film'){
  const styles=B.installPlates(require('./panel/refs.json').map(B.referenceSheet)).flatMap(f=>f.styles);
  const style=styles.find(s=>layout==='film'?s.label==='\u80f6\u7247\u76f4\u63d2\u76d2':s.label.endsWith(' 362080'));
  assert(style,'Missing '+layout);
  p=B.selectStyle(B.defaults,style);
  if(layout==='plate')B.changeValue(p,'sheetWidth',393.9);
}
const m=B.sketch(p),options={dims:true,bleed:3,productName:layout==='large'?'\u67da\u5b50\u6c14\u6ce1\u6c34':''};
const data=B.drawing(m,options),svg=B.drawingSVG(m,options);
const size=svg.match(/<svg [^>]*width=\x22([\d.]+)mm\x22 height=\x22([\d.]+)mm\x22/);
assert.equal(size[1],B.fmt(data.w+2*data.margin));
assert.equal(size[2],B.fmt(data.h+data.topMargin+data.bottom));
const paths=[...svg.matchAll(/<path id=\x22([a-z]+_\d+)\x22 d=\x22([^\x22]+)\x22/g)];
assert.equal(paths.length,data.list.length);
const actual=new Map(paths.map(([,id,d])=>[id,d])),counts={};
for(const item of data.list){
  const type=item.opening?'window':item.type;
  counts[type]=(counts[type]||0)+1;
  const id=type+'_'+counts[type];
  assert.equal(actual.get(id),B.path(item),id);
}
console.log(JSON.stringify(data).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
'@
$payload = node -e $generator $Layout
if ($LASTEXITCODE -ne 0 -or !$payload) { throw 'Missing drawing' }
$test=Get-Content 'tests/host-smoke.jsx' -Raw -Encoding UTF8
$ai = [Runtime.InteropServices.Marshal]::GetActiveObject('Illustrator.Application')
try {
$result=$ai.DoJavaScript("(function(){`n"+$src+"`nreturn "+$test.TrimStart([char]0xFEFF).Replace('DATA',$payload)+"`n})()");$result
if($result -match 'png=OK:([^;]+)'){
 $path=$Matches[1];if($path -match '\\box31_[0-9]+_[0-9]+\.png$' -and (Split-Path $path) -eq $env:TEMP){ Copy-Item -LiteralPath $path -Destination 'tests/results/illustrator.png';Remove-Item -LiteralPath $path }
}
$after=$ai.DoJavaScript('String(app.documents.length);')
"documents after test: $after"
if ($result -match 'before=(\d+)' -and $after -ne $Matches[1]){throw 'Unexpected document count'}
} finally { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai) }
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
