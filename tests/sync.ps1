$ErrorActionPreference='Stop'
$ai=[Runtime.InteropServices.Marshal]::GetActiveObject('Illustrator.Application')
$src=Get-Content -Raw -Encoding UTF8 panel/host/box.jsx
$data=node -e "for(const k of ['engine','paper','catalog','materials','contour','drafting'])require('./panel/'+k);const B=Box31;console.log(JSON.stringify([0,1,2,3].map(i=>B.drawing(B.sketch({...B.defaults,slian:1,hzcd2:120+i*10,hzkc:i%2}),{dims:i!==1,bleed:i===2?3:0}))));"
if($LASTEXITCODE -or !$data){throw 'Invalid test data'}
$test=@'
(function(data){
 var prev=app.documents.length?app.activeDocument:null,d=null,other=null,log=[];
 function ok(s){if(s.indexOf('OK:')!==0)throw Error(s);}
 function countWindows(v){var k=0;for(var j=0;j<v.list.length;j++)if(v.list[j].opening)k++;return k;}
 try{
   ok(Box31Host.create(data[0],'sync-test'));
   d=app.activeDocument;
   var art=d.activeLayer,shape=art.pathItems.rectangle(50,50,20,20),original=shape.left;
   var ref=d.artboards[0].artboardRect[0]+data[0].margin*72/25.4;
   var refTop=d.artboards[0].artboardRect[1]-data[0].topMargin*72/25.4;
   function checkCapture(action,v){
     var capture=Box31Host.capture('auto',v.w,v.h,action,'image-test',null,v.registration);
     ok(capture);
     var file=new File(capture.substring(3));
     if(file.parent.fsName!==Folder.temp.fsName||!/^box31_[0-9]+_[0-9]+[.]png$/.test(file.name))throw Error('temp path');
     if(action==='bind')file.remove();
     else return file.fsName;
   }
   checkCapture('bind',data[0]);
   for(var i=1;i<data.length;i++){
     var start=+new Date();
     if(Box31Host.update(data[i],'sync-test')!=='OK:linked')throw Error('capture link lost');
     log.push((+new Date()-start)+' ms');
     var b=d.artboards[0].artboardRect,cut=d.layers.getByName('盒型工作台 · 刀线');
     if(!cut.locked||Math.abs(b[1]-data[i].topMargin*72/25.4-refTop)>.01||Math.abs(b[0]+data[i].margin*72/25.4-ref)>.01||
        Math.abs((b[2]-b[0])*25.4/72-data[i].w-2*data[i].margin)>.01||
        art.pageItems.length!==1||shape.left!==original||d.textFrames.length!==data[i].labels.length||
        d.activeLayer!==art)throw Error([cut.locked, b, ref, data[i].margin, data[i].w,art.pageItems.length,shape.left,d.textFrames.length,data[i].labels.length,d.activeLayer.name,art.name].join('|'));
     if(d.pathItems.length!==1+data[i].list.length+data[i].windows.length-countWindows(data[i]))throw Error('paths');
   }
   var unit=72/25.4,top=b[1]-data[3].topMargin*unit;
   function block(parent,x,w){
     var obj=parent.pathItems.rectangle(top-130*unit,ref+x*unit,w*unit,8*unit);
     obj.stroked=false;obj.filled=true;
     var c=new RGBColor();c.red=188;c.green=0;c.blue=0;obj.fillColor=c;return obj;
   }
   block(art,70,10);block(art,80,14);var moved=block(art,120,8);
   moved.translate(-14*unit,0);
   var pair=art.groupItems.add();
   block(pair,58,5);block(pair,95,5);
   var artwork=checkCapture('refresh',data[3]);
   Box31Host.unlink();
   var v=data[3],png=Box31Host.capture('objects',v.w,v.h,'','',[[88,160,-33,-40],[82,120,35,40],[69,129,12,10]],v.registration);
   ok(png);
   if(d!==app.activeDocument||art.pageItems.length!==5||!cut.locked)throw Error('object capture changed source');
   other=app.documents.add();
   if(Box31Host.update(data[0],'sync-test').indexOf('ERROR:')!==0||other.pathItems.length)throw Error('switch');
   other.close(SaveOptions.DONOTSAVECHANGES);other=null;d.activate();
   cut.locked=false;
   if(Box31Host.update(data[0],'sync-test').indexOf('ERROR:')!==0)throw Error('unlocked');
   ok(Box31Host.release('sync-test'));
   if(d.layers.getByName('盒型工作台 · 开窗').locked)throw Error('release');
   return 'OK '+log.join(', ')+'|'+png.substring(3)+'|'+v.w+'|'+v.h+'|'+artwork;
 }catch(e){return 'FAIL '+e+' '+e.line+' '+log.join(',');}
 finally{
   if(other)other.close(SaveOptions.DONOTSAVECHANGES);
   if(d&&d!==prev)d.close(SaveOptions.DONOTSAVECHANGES);
   if(prev)prev.activate();
 }
})(DATA);
'@
$before=$ai.DoJavaScript('String(app.documents.length);')
$result=$ai.DoJavaScript("(function(){`n"+$src+"`nreturn "+$test.Replace('DATA',$data)+"`n})()")
$after=$ai.DoJavaScript('String(app.documents.length);')
[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ai)
if($before -ne $after -or $result -notmatch '^OK '){throw $result}
$times,$path,$w,$h,$artwork=$result.Split('|')
Add-Type -AssemblyName System.Drawing
function Test-CaptureAlpha([string]$FileName,[int[]]$Opaque){
    if((Split-Path -Parent $FileName) -ne $env:TEMP -or $FileName -notmatch '\\box31_\d+_\d+\.png$'){throw 'Unexpected capture path'}
    $img=[System.Drawing.Bitmap]::FromFile($FileName)
    try{
        foreach($x in 60,74,84,98,110,124){
            $alpha=$img.GetPixel([int]($x*$img.Width/[double]$w),[int](134*$img.Height/[double]$h)).A
            if($alpha -ne $(if($Opaque -contains $x){255}else{0})){throw "Unexpected alpha at $x mm, got $alpha"}
        }
    }finally{$img.Dispose();Remove-Item -LiteralPath $FileName}
}
Test-CaptureAlpha $path @(74,110)
Test-CaptureAlpha $artwork @(60,74,84,98,110)
"$times, linked artwork additions and moves, intact objects only"
