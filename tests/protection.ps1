# Windows PowerShell 5.1. Only attach to a running Illustrator; never target an existing document.
$ErrorActionPreference = 'Stop'
$src = Get-Content -LiteralPath "$PSScriptRoot/../panel/host/box.jsx" -Raw -Encoding UTF8
$generator = @'
for (const k of ['engine','paper','catalog','materials','contour','drafting']) require('./panel/' + k);
const B = Box31;
const carton = (hegk, hzcd2=120) => B.sketch({...B.defaults,slian:1,hegk,hzcd2});
const sheet = carton(0);
const data = {normal:B.drawing(sheet), other:B.drawing(carton(2)),
  plain:B.drawing(sheet,{dims:false}), resized:B.drawing(carton(0,130))};
if (data.normal.w!==data.other.w || data.normal.h!==data.other.h ||
    !data.normal.registration || data.normal.registration===data.other.registration)
  throw Error('Expected distinct registrations for equal-size dielines');
if (require('fs').existsSync('panel/refs.json')) {
  require('./panel/plates');
  const plates=B.installPlates(require('./panel/refs.json').map(B.referenceSheet)).flatMap(f=>f.styles);
  const bag=plates.find(s=>s.spec.flex && s.sheet.w===470 && s.sheet.h===200);
  if (bag) data.bag=B.drawing(B.sketch(B.selectStyle(B.defaults,bag)));
}
// Keep the PowerShell 5.1 pipe independent of the active Windows code page.
console.log(JSON.stringify(data).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
'@
Push-Location -LiteralPath "$PSScriptRoot/.."
try {
    $data = node -e $generator
    if ($LASTEXITCODE -or !$data) { throw 'Invalid protection fixtures' }
} finally { Pop-Location }

$test = @'
(function(data){
  var prev=app.documents.length?app.activeDocument:null, original=[], created=[], mm=72/25.4;
  var normal=data.normal, id='protect-die', token='protect-art', cutName='盒型工作台 · 刀线';
  for(var i=0;i<app.documents.length;i++)original.push(app.documents[i]);
  function check(cond,msg){if(!cond)throw Error(msg);}
  function ok(reply){check(reply.indexOf('OK:')===0,reply);}
  function blocked(reply,msg){check(reply.indexOf('ERROR:')===0,msg+' '+reply);}
  function makeDocument(syncId,drawing){
    var n=app.documents.length;
    ok(Box31Host.create(drawing||normal,syncId));
    var doc=app.activeDocument;
    check(app.documents.length===n+1,'Expected a new document');
    for(var j=0;j<original.length;j++)check(doc!==original[j],'Refusing to use original document');
    for(var k=0;k<created.length;k++)check(doc!==created[k],'Document reused');
    created.push(doc);
    var b=doc.artboards[0].artboardRect;
    var rect=doc.activeLayer.pathItems.rectangle(b[1]-(normal.topMargin+120)*mm,
      b[0]+(normal.margin+40)*mm,12*mm,8*mm);
    rect.stroked=false;rect.filled=true;
    return doc;
  }
  var lastId;
  function capture(v,action,key,objects,expected){
    var reply=Box31Host.capture(objects?'objects':'auto',v.w,v.h,action,key,
      objects?[30,110,35,30]:null,v.registration,{source:expected||''});
    if(reply.indexOf('OK:')===0){
      var parts=reply.substring(3).split('|'), file=new File(parts[3]);
      check(file.parent.fsName===Folder.temp.fsName && /^box31_\d+_\d+[.]png$/.test(file.name),'Unexpected capture path');
      try{
        check(file.exists&&file.length>30,'Empty capture');
        check(parts[0] && (!expected||parts[0]===expected),'Lost source id');
        check(decodeURIComponent(parts[1])===app.activeDocument.name && parts[2]==='verified','Bad capture metadata');
        lastId=parts[0];
      }
      finally{if(file.exists)check(file.remove(),'Capture cleanup failed');}
    }
    return reply;
  }
  function snapshot(layer){
    var paths=layer.pathItems,rows=[];
    for(var i=0;i<paths.length;i++){
      var path=paths[i],points=path.pathPoints;
      check(path.uuid,'Missing path identity');
      rows.push(path.uuid);
      for(var j=0;j<points.length;j++)rows.push(points[j].anchor,points[j].leftDirection,points[j].rightDirection);
    }
    return rows.join('|');
  }
  try{
    if(data.bag){
      var bag=makeDocument('',data.bag), found=false;
      for(var k=0;k<bag.textFrames.length;k++)
        if(bag.textFrames[k].contents==='展开尺寸  470 × 200 mm')found=true;
      check(found,'Wrong sheet caption in Illustrator');
    }
    // A positive control in B ensures a negative result later is not an empty box.
    var b=makeDocument('');
    ok(capture(normal,'','',true));
    var bId=lastId;
    var a=makeDocument(id);
    blocked(capture(data.other,'',''),'Wrong die captured');
    blocked(capture(data.other,'bind',token),'Wrong die linked');
    ok(capture(normal,'bind',token));
    var aId=lastId;
    check(aId!==bId,'Different documents share source id');
    ok(capture(normal,'',token,true,aId));
    b.activate();
    blocked(capture(normal,'',token,true),'Objects crossed documents');
    blocked(capture(normal,'','',true),'Missing token bypassed document binding');
    blocked(capture(normal,'refresh',token),'Refresh crossed documents');
    a.activate();
    ok(capture(normal,'refresh',token));
    ok(Box31Host.unlink());

    var layer=a.layers.getByName(cutName), before=snapshot(layer);
    check(a.textFrames.length>0,'Missing dimensions');
    ok(Box31Host.update(data.plain,id));
    check(!a.textFrames.length && layer===a.layers.getByName(cutName) &&
      layer.locked && snapshot(layer)===before,'Toggling dimensions replaced or moved the die');
    layer.locked=false;
    var path=layer.pathItems[1],left=path.left;
    path.translate(2*mm,0);
    layer.locked=true;
    var manual=snapshot(layer);
    check(Math.abs(path.left-left-2*mm)<.01,'Failed to move test path');
    blocked(Box31Host.update(data.resized,id),'Relocked edit overwritten');
    check(snapshot(a.layers.getByName(cutName))===manual && !a.textFrames.length,'Manual change lost or partial update');
    ok(Box31Host.release(id));
    b.activate();
    blocked(capture(normal,'','',true,aId),'Single capture crossed documents without live mode');
    var wrongWindow=Box31Host.readWindows(normal.w,normal.h,normal.registration,aId);
    check(wrongWindow.indexOf('ERROR:当前文档')===0,'Wrong window source '+wrongWindow);
    var renamed=b.layers.getByName(cutName),chosen=[];
    renamed.name='Manual selection';
    for(var k=0;k<renamed.pathItems.length;k++)chosen.push(renamed.pathItems[k]);
    b.selection=chosen;
    check(capture(data.other,'','').indexOf('ERROR:刀模结构')===0,'Selected die mismatch missed');
    a.activate();
    ok(capture(normal,'','',true,aId));

    var c=makeDocument(id);
    layer=c.layers.getByName(cutName);
    var untouched=snapshot(layer);
    layer.locked=false;
    var point=layer.pathItems[1].pathPoints[0],dir=point.rightDirection;
    point.rightDirection=[dir[0]+mm,dir[1]];
    layer.locked=true;
    manual=snapshot(layer);
    check(untouched!==manual,'Failed to move test handle');
    blocked(Box31Host.update(data.plain,id),'Relocked handle overwritten');
    check(snapshot(c.layers.getByName(cutName))===manual && c.textFrames.length>0,'Handle lost or labels removed');
    return 'OK metadata, same-size mismatch, single and live source checks, stable UUIDs, relocked path and handle edits'+(data.bag?', sheet caption':'');
  }catch(e){return 'FAIL '+e+' line '+e.line;}
  finally{
    for(var j=created.length-1;j>=0;j--){
      try{created[j].close(SaveOptions.DONOTSAVECHANGES);}catch(ignore){}
    }
    if(prev && app.activeDocument!==prev)prev.activate();
  }
})(DATA);
'@

$ai = [Runtime.InteropServices.Marshal]::GetActiveObject('Illustrator.Application')
try {
    $before = $ai.DoJavaScript('String(app.documents.length);')
    $result = $ai.DoJavaScript("(function(){`n" + $src + "`nreturn " + $test.Replace('DATA',$data) + "`n})()")
    $after = $ai.DoJavaScript('String(app.documents.length);')
    if ($before -ne $after) { throw "Document count changed ($before to $after). $result" }
    if ($result -notmatch '^OK ') { throw $result }
    $result
} finally {
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($ai)
}
