(function(data){
var n=app.documents.length,prev=n?app.activeDocument:null,d=null,log=[];
try{
 var r=Box31Host.create(data);log.push(r);if(r.indexOf('OK:')!==0)return log.join(';');
 d=app.activeDocument;log.push('layers='+d.layers.length,'paths='+d.pathItems.length);
 var box=d.artboards[0].artboardRect;log.push('bounds='+box.join(','));var rec=d.activeLayer.pathItems.rectangle(box[1],box[0],box[2]-box[0],box[1]-box[3]);var rgb=new RGBColor();rgb.red=28;rgb.green=146;rgb.blue=95;rec.fillColor=rgb;rec.filled=true;rec.stroked=false;
 var png=Box31Host.capture('auto',data.w,data.h);log.push('png='+png);log.push('restored='+d.layers[0].visible+','+d.layers[0].locked+','+d.layers[1].visible+','+d.layers[1].locked);
 if(png.indexOf('OK:')===0 && File(png.substring(3)).exists){
   var temp=new File(png.substring(3));if(temp.name.indexOf('box31_')===0)temp.remove();
 }
 d.layers[0].name='SampleCut';d.layers[1].name='SampleFold';d.layers[0].locked=false;d.layers[1].locked=false;
 var lines=[];for(var j=0;j<2;j++)for(var i=0;i<d.layers[j].pathItems.length;i++)lines.push(d.layers[j].pathItems[i]);
 d.selection=lines;var cropped=Box31Host.capture('auto',data.w,data.h);log.push('manual='+cropped,'selection='+d.selection.length);var vis=0;for(var i=0;i<lines.length;i++)if(!lines[i].hidden)vis++;log.push('restored lines='+vis);
 return log.join(';');
}catch(e){return 'FAIL '+e+' '+e.line+' '+log.join(';');}
finally{if(d&&app.documents.length===n+1&&d!==prev)d.close(SaveOptions.DONOTSAVECHANGES);if(prev)prev.activate();}
})(DATA);
