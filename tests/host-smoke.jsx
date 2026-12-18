(function(data){
var n=app.documents.length,prev=n?app.activeDocument:null,d=null,log=[];
try{
 var r=Box31Host.create(data);log.push(r);if(r.indexOf('OK:')!==0)return log.join(';');
 d=app.activeDocument;log.push('layers='+d.layers.length,'paths='+d.pathItems.length);
 var cut=d.layers.getByName('盒型工作台 · 刀线'),fold=d.layers.getByName('盒型工作台 · 压痕');
 var scores=0;for(var j=0;j<data.list.length;j++)if(data.list[j].type==='crease')scores++;
 if(fold.pathItems.length!==scores)throw Error('Missing scores');
 if(d.textFrames.length!==data.labels.length||d.pathItems.length!==data.list.length||d.layers.length!==5)throw Error('Missing guides');
 for(var i=0;i<cut.pathItems.length;i++)if(cut.pathItems[i].pathPoints.length!==2)throw Error('Joined paths');
 if(cut.locked||fold.locked||Math.abs(cut.pathItems[0].strokeWidth-1.2)>.001||(fold.pathItems.length&&fold.pathItems[0].strokeDashes.length!==2))throw Error('Line style');
 log.push('labels='+d.textFrames.length,'stroke='+cut.pathItems[0].strokeWidth);
 var board=d.artboards[0].artboardRect,artBounds=d.visibleBounds,pad=15*72/25.4;
 for(var side=0;side<4;side++)if(Math.abs(board[side]-artBounds[side])<pad-.01)throw Error('Insufficient board margin');
 var box=d.artboards[0].artboardRect;log.push('bounds='+box.join(','));var rec=d.activeLayer.pathItems.rectangle(box[1],box[0],box[2]-box[0],box[1]-box[3]);var rgb=new RGBColor();rgb.red=28;rgb.green=146;rgb.blue=95;rec.fillColor=rgb;rec.filled=true;rec.stroked=false;
 var png=Box31Host.capture('auto',data.w,data.h);log.push('png='+png);log.push('restored='+d.layers[0].visible+','+d.layers[0].locked+','+d.layers[1].visible+','+d.layers[1].locked);
 return log.join(';');
}catch(e){return 'FAIL '+e+' '+e.line+' '+log.join(';');}
finally{if(d&&app.documents.length===n+1&&d!==prev)d.close(SaveOptions.DONOTSAVECHANGES);if(prev)prev.activate();}
})(DATA);
