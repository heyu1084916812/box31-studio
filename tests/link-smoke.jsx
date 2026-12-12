(function(data){
  var n=app.documents.length,prev=n?app.activeDocument:null,d=null,temp=null,log=[];
  function grab(action,want){
    var result=Box31Host.capture('auto',data.w,data.h,action,'test');
    if(result.indexOf('OK:')===0){
      var f=new File(result.substring(3));
      var ok=f.exists&&f.length>100, size=f.length;
      if(/^box31_\d+_\d+\.png$/.test(f.name))f.remove();
      if(!want||!ok)throw Error('unexpected: '+result);
      log.push(action+':'+size);
    }else if(want)throw Error(result);else log.push('blocked');
  }
  try{
    if(Box31Host.create(data).indexOf('OK:')!==0)throw Error('create failed');
    d=app.activeDocument;var rect=d.artboards[0].artboardRect;
    var art=d.activeLayer.pathItems.rectangle(rect[1],rect[0],rect[2]-rect[0],rect[1]-rect[3]);art.filled=true;art.stroked=false;art.selected=true;
    grab('bind',true);grab('refresh',true);
    if(!d.layers[0].locked||!d.layers[0].visible||!art.selected)throw Error('restore');
    temp=app.documents.add();grab('refresh',false);temp.close(SaveOptions.DONOTSAVECHANGES);temp=null;d.activate();
    d.layers[0].locked=d.layers[1].locked=false;d.layers[0].name='刀线图层';d.layers[1].name='标注图层';
    var g=d.layers[0].groupItems.add();while(d.layers[0].pathItems.length>0)d.layers[0].pathItems[0].move(g,ElementPlacement.PLACEATEND);
    grab('bind',true);grab('refresh',true);
    d.layers[0].name='Test';grab('refresh',false);d.selection=[g];grab('bind',true);d.selection=[art];grab('refresh',true);
    if(!art.selected||g.hidden||g.selected)throw Error('reselection');
    Box31Host.unlink();grab('refresh',false);return 'PASS '+log.join(',');
  }catch(e){return 'FAIL '+e+' line '+e.line+' '+log.join(',');}
  finally{if(temp)temp.close(SaveOptions.DONOTSAVECHANGES);if(d&&app.documents.length===n+1&&d!==prev)d.close(SaveOptions.DONOTSAVECHANGES);if(prev)prev.activate();}
})(DATA);
