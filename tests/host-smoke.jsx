(function(data){
var n=app.documents.length,prev=n?app.activeDocument:null,d=null,log=[];
try{
 var r=Box31Host.create(data);log.push(r,"before="+n);if(r.indexOf('OK:')!==0)return log.join(';');
 d=app.activeDocument;log.push('layers='+d.layers.length,'paths='+d.pathItems.length);
 var cut=d.layers.getByName('盒型工作台 · 刀线'),fold=d.layers.getByName('盒型工作台 · 压痕');
 var windows=0;for(var wi=0;wi<data.list.length;wi++)if(data.list[wi].opening)windows++;
 var win=d.layers.getByName('盒型工作台 · 开窗');
 if(win.locked||win.printable||win.pathItems.length!==data.windows.length)throw Error('Window layer');
 if(windows && Box31Host.readWindows(data.w,data.h,data.registration).indexOf('OK:')!==0)throw Error('Window readback');
 var board=d.artboards[0].artboardRect,unit=72/25.4;
 function near(actual,expected,label){
  if(!(Math.abs(actual-expected)<.01))throw Error(label+' '+actual+' vs '+expected+' mm');
 }
 near((board[2]-board[0])/unit,data.w+2*data.margin,'Board width');
 near((board[1]-board[3])/unit,data.h+data.topMargin+data.bottom,'Board height');
 function checkLayer(layer,kind,items){
  var paths=layer.pathItems;
  if(paths.length!==items.length)throw Error('Wrong '+kind+' count');
  for(var i=0;i<items.length;i++){
   // Illustrator places each new path at the front of the layer.
   var path=paths[items.length-1-i],item=items[i],tag=kind+' '+(i+1);
   if(path.closed!==item.closed||path.pathPoints.length!==item.ps.length)throw Error('Path structure '+tag);
   if(kind==='cut'&&!i&&path.note!==data.registration)throw Error('Wrong registration');
   for(var j=0;j<item.ps.length;j++){
    var point=path.pathPoints[j],coords=[point.anchor,point.leftDirection,point.rightDirection];
    for(var k=0;k<3;k++){
     var label=tag+' point '+j+' coordinate '+k;
     near((coords[k][0]-board[0])/unit-data.margin,item.ps[j][k][0],label+' x');
     near((board[1]-coords[k][1])/unit-data.topMargin,item.ps[j][k][1],label+' y');
    }
   }
  }
  log.push(kind+'='+items.length);
 }
 var groups={cut:[],crease:[],bleed:[]};
 for(var j=0;j<data.list.length;j++){
  var item=data.list[j];
  if(!item.opening&&groups[item.type])groups[item.type].push(item);
 }
 checkLayer(cut,'cut',groups.cut);
 checkLayer(fold,'crease',groups.crease);
 checkLayer(win,'window',data.windows);
 checkLayer(d.layers.getByName('盒型工作台 · 出血线'),'bleed',groups.bleed);
 if(d.textFrames.length!==data.labels.length||d.pathItems.length!==data.list.length-windows+data.windows.length||d.layers.length!==6)throw Error('Missing guides');
 for(var i=0;i<cut.pathItems.length;i++)if(cut.pathItems[i].pathPoints.length!==2)throw Error('Joined paths');
 if(cut.locked||fold.locked||Math.abs(cut.pathItems[0].strokeWidth-1.2)>.001||(fold.pathItems.length&&fold.pathItems[0].strokeDashes.length!==2))throw Error('Line style');
 log.push('labels='+d.textFrames.length,'stroke='+cut.pathItems[0].strokeWidth);
 var artBounds=d.visibleBounds,pad=15*unit;
 for(var side=0;side<4;side++)if(Math.abs(board[side]-artBounds[side])<pad-.01)throw Error('Insufficient board margin');
 for(var j=0;j<data.labels.length;j++){
  var label=data.labels[j];
  if(!label.align)continue;
  var frame=null;
  for(var f=0;f<d.textFrames.length;f++)if(d.textFrames[f].contents===label.text){frame=d.textFrames[f];break;}
  if(!frame)throw Error('Missing title');
  var side=label.align==='right'?2:0;
  var delta=frame.geometricBounds[side]-board[0]-(data.margin+label.at[0])*72/25.4;
  if(Math.abs(delta)>.05)throw Error('Title alignment '+label.align+' '+delta);
 }
 if(!windows && data.w>190 && data.h>220){
  var group=win.groupItems.add(),compound=group.compoundPathItems.add();
  function at(x,y){return [board[0]+(data.margin+x)*unit,board[1]-(data.topMargin+y)*unit];}
  function ring(l,t,r,b){
   var path=compound.pathItems.add();
   path.setEntirePath([at(l,t),at(r,t),at(r,b),at(l,b)]);
   path.closed=true;
   return path;
  }
  var outer=ring(95,110,165,190);
  outer.pathPoints[1].rightDirection=at(174,130);
  ring(125,130,145,150);
  var result=Box31Host.readWindows(data.w,data.h,data.registration);
  if(result.indexOf('OK:')!==0)throw Error('Compound readback '+result);
  log.push('compound='+result.slice(3));
  if(Box31Host.readWindows(data.w,data.h,'Box31-other').indexOf('ERROR:')!==0)throw Error('Missing registration check');
  outer.closed=false;
  if(Box31Host.readWindows(data.w,data.h,data.registration).indexOf('ERROR:')!==0)throw Error('Accepted open path');
  outer.closed=true;
 }
 var box=d.artboards[0].artboardRect;log.push('bounds='+box.join(','));var rec=d.activeLayer.pathItems.rectangle(box[1],box[0],box[2]-box[0],box[1]-box[3]);var rgb=new RGBColor();rgb.red=28;rgb.green=146;rgb.blue=95;rec.fillColor=rgb;rec.filled=true;rec.stroked=false;
 var png=Box31Host.capture('auto',data.w,data.h,'','',null,data.registration);log.push('png='+png);log.push('restored='+d.layers[0].visible+','+d.layers[0].locked+','+d.layers[1].visible+','+d.layers[1].locked);
 return log.join(';');
}catch(e){return 'FAIL '+e+' '+e.line+' '+log.join(';');}
finally{
 if(d&&app.documents.length===n+1&&d!==prev)d.close(SaveOptions.DONOTSAVECHANGES);
 if(prev&&app.activeDocument!==prev)prev.activate();
 if(app.documents.length!==n||(prev&&app.activeDocument!==prev))throw Error('Document restoration failed');
}
})(DATA);
