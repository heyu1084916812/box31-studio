// Independent Illustrator adapter. No dependency on the original JSXBIN or its data folders.
var Box31Host = (function () {
    var mm=72/25.4, cutName='盒型工作台 · 刀线', creaseName='盒型工作台 · 压痕', sealName='盒型工作台 · 热封';
    var dimName='盒型工作台 · 尺寸标注', bleedName='盒型工作台 · 出血线';
    function fail(e){return 'ERROR:'+(e.message||e);}
    function color(r,g,b){var rgb=new RGBColor();rgb.red=r;rgb.green=g;rgb.blue=b;return rgb;}
    function create(data){
        var doc=null;
        try{
            var margin=data.margin||15,w=data.w+2*margin,h=data.h+2*margin;
            if(!(w>0 && h>0 && w<5500 && h<5500))throw Error('展开尺寸超出可用范围。');
            var preset = new DocumentPreset();preset.units=RulerUnits.Millimeters;preset.width=w*mm;preset.height=h*mm;preset.colorMode=DocumentColorSpace.RGB;
            doc=app.documents.addDocument('',preset,false);
            var rect=doc.artboards[0].artboardRect;
            function xy(q){return [rect[0]+(margin+q[0])*mm,rect[1]-(margin+q[1])*mm];}
            var art=doc.layers[0];art.name='图稿';
            var fold=doc.layers.add(),cut=doc.layers.add();cut.name=cutName;fold.name=creaseName;
            var layers={cut:cut,crease:fold}, names={halfcut:'盒型工作台 · 半穿',perf:'盒型工作台 · 齿刀',seal:sealName,dimension:dimName,bleed:bleedName};
            var pens=data.pens||{cut:{width:1.2,dash:[]},crease:{width:1.2,dash:[5,3]},seal:{width:1.2,dash:[2,2]}};
            var inks={cut:color(225,75,67),crease:color(39,123,219),seal:color(131,56,170)};
            for(var key in pens)if(pens[key].color){
                var hex=pens[key].color;
                inks[key]=color(parseInt(hex.substr(1,2),16),parseInt(hex.substr(3,2),16),parseInt(hex.substr(5,2),16));
            }
            for(var i=0;i<data.list.length;i++){
                var item=data.list[i],type=item.type,pen=pens[type];
                if(!layers[type]){layers[type]=doc.layers.add();layers[type].name=names[type];}
                var ps=item.ps,path=layers[type].pathItems.add(),points=[];
                for(var j=0;j<ps.length;j++)points.push(xy(ps[j][0]));
                path.setEntirePath(points);path.closed=item.closed;path.filled=false;path.stroked=true;
                path.strokeWidth=pen.width;path.strokeColor=inks[type];path.strokeDashes=pen.dash;
                for(var k=0;k<ps.length;k++){var p=path.pathPoints[k];p.leftDirection=xy(ps[k][1]);p.rightDirection=xy(ps[k][2]);}
            }
            for(var n=0;data.labels&&n<data.labels.length;n++){
                var label=data.labels[n],text=layers.dimension.textFrames.add(),at=xy(label.at);
                text.contents=label.text;
                text.textRange.characterAttributes.size=label.size;
                text.textRange.characterAttributes.fillColor=inks.dimension;
                if(label.vertical)text.rotate(90);
                var b=text.geometricBounds;
                text.translate(at[0]-(b[0]+b[2])/2,at[1]-(b[1]+b[3])/2);
            }
            for(var kind in layers){layers[kind].printable=false;layers[kind].locked=!data.pens;}
            doc.activeLayer=art;doc.selection=null;app.redraw();
            return 'OK:已新建刀模文档，请在「图稿」层设计。';
        }catch(e){if(doc)try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ignore){}return fail(e);}
    }
    // Only keep references after the user explicitly enables linked capture. Never follow a document switch.
    var link=null;
    function unlink(){link=null;return 'OK:';}
    function capture(mode,w,h,action,token){
        var hidden=[],saved=[],file=null,doc=null,sel=null,active=null,bounds=null,lines=[],layers=[],cuts=[],touched=false;
        function include(b){if(!bounds){bounds=[b[0],b[1],b[2],b[3]];return;}bounds=[Math.min(bounds[0],b[0]),Math.max(bounds[1],b[1]),Math.max(bounds[2],b[2]),Math.min(bounds[3],b[3])];}
        function hideLayer(ly){if(ly.visible){saved.push([ly,ly.locked]);if(ly.locked)ly.locked=false;ly.visible=false;}}
        try{
            if(!app.documents.length)throw Error('请先打开包含展开图稿的 AI 文档。');
            doc=app.activeDocument;
            var i,j,ly,live=action==='refresh',start=action==='bind';
            if(live&&(!link||link.token!==token||link.doc!==doc))throw Error('已切换文档，请在目标文档重新开启自动取图。');
            if((live||start)&&mode!=='auto')throw Error('自动取图仅支持刀模范围。');
            active=doc.activeLayer;sel=doc.selection;
            if(mode==='board')bounds=doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
            for(i=0;i<doc.layers.length;i++){
                ly=doc.layers[i];
                var cut=ly.name===cutName||ly.name==='刀线图层';
                if(cut||ly.name==='盒型工作台 · 半穿'||ly.name==='盒型工作台 · 齿刀'||ly.name===creaseName||ly.name===sealName||ly.name===dimName||ly.name===bleedName||ly.name==='标注图层')layers.push(ly);
                if(cut&&mode==='auto')cuts.push(ly);
            }
            if(cuts.length>1)throw Error('检测到多个刀线图层，请仅保留一个专用层名，或改用画板截取。');
            if(live&&(cuts[0]||null)!==link.layer)throw Error('原刀线图层已变化，请重新选择刀模。');
            if(cuts.length){
                // pageItems includes groups and compound paths, not just top-level PathItems.
                var items=cuts[0].pageItems;
                for(j=0;j<items.length;j++)include(items[j].geometricBounds);
                if(!bounds)throw Error('刀线图层为空，请先放入完整刀模。');
            }else if(!bounds){
                var pick=live?link.lines:sel;
                if(!pick||!pick.length||!pick[0].geometricBounds)throw Error('请只选中整套刀线，或选择「当前画板」截取。');
                for(i=0;i<pick.length;i++){
                    include(pick[i].geometricBounds);
                    if(mode==='auto')lines.push(pick[i]);
                }
            }
            var width=bounds[2]-bounds[0],height=bounds[1]-bounds[3];
            if(!(width>1&&height>1))throw Error('截取范围过小，请选中完整线稿。');
            if(mode==='auto'&&(Math.abs(width/mm-w)>Math.max(1,w*.01)||Math.abs(height/mm-h)>Math.max(1,h*.01)))throw Error('线稿为 '+(width/mm).toFixed(1)+' × '+(height/mm).toFixed(1)+' mm，请先匹配面板参数，或改用画板并手动对齐。');
            touched=true;
            for(i=0;i<layers.length;i++)hideLayer(layers[i]);
            for(i=0;i<lines.length;i++)if(!lines[i].hidden){hidden.push(lines[i]);lines[i].hidden=true;}
            file=new File(Folder.temp.fsName+'/box31_'+new Date().getTime()+'_'+Math.floor(Math.random()*1000000)+'.png');
            var opt=new ImageCaptureOptions();opt.antiAliasing=true;opt.transparency=true;opt.resolution=Math.max(72,Math.min(350,3600*72/Math.max(width,height)));
            app.redraw();doc.imageCapture(file,bounds,opt);
            if(!file.exists||file.length<30)throw Error('AI 没有输出图稿，请检查图层可见性。');
            if(start)link={doc:doc,layer:cuts[0]||null,lines:lines,token:token};
            return 'OK:'+file.fsName;
        }catch(e){if(file&&file.exists)try{file.remove();}catch(ignore){}return fail(e);}
        finally{
            for(var j=hidden.length-1;j>=0;j--)try{hidden[j].hidden=false;}catch(e1){}
            for(var k=saved.length-1;k>=0;k--)try{saved[k][0].visible=true;saved[k][0].locked=saved[k][1];}catch(e2){}
            if(touched){
                try{if(active&&doc.activeLayer!==active)doc.activeLayer=active;}catch(e3){}
                try{if(sel&&sel.length&&(!doc.selection||doc.selection.length!==sel.length))doc.selection=sel;}catch(e4){}
                app.redraw();
            }
        }
    }
    function destination(name){try{var f=new File(Folder.desktop.fsName+'/'+name).saveDlg('导出文件','*.'+name.split('.').pop());return 'OK:'+(f?f.fsName:'');}catch(e){return fail(e);}}
    return {create:create,capture:capture,unlink:unlink,destination:destination};
})();
