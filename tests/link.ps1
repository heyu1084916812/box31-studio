$ErrorActionPreference='Stop'
$ai=New-Object -ComObject Illustrator.Application
try{
 $src=Get-Content -Raw -Encoding UTF8 'panel/host/box.jsx'
 $payload=node -e "require('./panel/engine');require('./panel/paper');const {w,h,list}=Box31.sketch({slian:2,hegk3:2});console.log(JSON.stringify({w,h,list}));"
 $test=Get-Content 'tests/link-smoke.jsx' -Raw -Encoding UTF8
 $result=$ai.DoJavaScript("(function(){`n"+$src+"`nreturn "+$test.TrimStart([char]0xFEFF).Replace('DATA',$payload)+"`n})()")
 $result
 if($result -notmatch '^PASS '){throw 'Linked capture failed'}
} finally{[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai)}
