// Independent Illustrator adapter. No dependency on the original JSXBIN or its data folders.
var Box31Host = (function () {
    var mm=72/25.4, cutName='盒型工作台 · 刀线', creaseName='盒型工作台 · 压痕', sealName='盒型工作台 · 热封';
    var windowName='盒型工作台 · 开窗';
    var dimName='盒型工作台 · 尺寸标注', bleedName='盒型工作台 · 出血线';
    function fail(e){return 'ERROR:'+(e.message||e);}
    function color(r,g,b){var rgb=new RGBColor();rgb.red=r;rgb.green=g;rgb.blue=b;return rgb;}
    // Read back Illustrator's own coordinates, including its rounding. A user
    // can unlock, edit a handle and relock without changing any object count.
    function layerState(layer){
        var items=layer.pageItems,rows=[layer.printable],n=items.length;
        for(var i=0;i<n;i++){
            var it=items[i],row=[it.typename,it.uuid,it.name,it.note,it.hidden,it.locked,it.opacity];
            if(it.typename==='PathItem'){
                row.push(it.closed,it.filled,it.stroked,it.strokeWidth,it.strokeDashes);
                if(it.stroked){
                    var ink=it.strokeColor;
                    row.push(ink.typename);
                    if(ink.typename==='RGBColor')row.push(ink.red,ink.green,ink.blue);
                }
                var points=it.pathPoints,len=points.length;
                for(var j=0;j<len;j++){
                    var p=points[j];
                    row.push(p.anchor,p.leftDirection,p.rightDirection);
                }
            }else if(it.typename==='TextFrame'){
                row.push(it.contents,it.geometricBounds);
            }else throw Error('工程层含非工作台对象，请核对后再同步。');
            rows.push(row.join('|'));
        }
        return rows.join('\n');
    }
    function checkLayer(entry){
        var layer=entry.layer;
        if(!layer.locked||layer.name!==entry.name||layer.layers.length||
           layer.pageItems.length!==entry.count||layerState(layer)!==entry.state)
            throw Error('「'+entry.name+'」已手动修改，已保留原内容。请核对后另建刀模。');
    }
    // Compare incoming drawing instructions per layer. Moving the artboard
    // margin does not move the die origin, so an unchanged layer can stay put.
    function layerKeys(data,all,pens){
        var keys={cut:[data.registration],crease:[]};
        if(data.registration)keys.window=[];
        for(var i=0;i<all.length;i++){
            var item=all[i];
            if(item.opening)continue;
            var kind=i<data.list.length?item.type:'window';
            if(!keys[kind])keys[kind]=[];
            keys[kind].push((item.closed?'C':'O')+item.ps.join(','));
        }
        for(var k in keys){
            var pen=pens[k==='window'?'cut':k];
            keys[k].push(pen.width,pen.color,pen.dash);
            keys[k]=keys[k].join('|');
        }
        return keys;
    }
    // A live session owns only the locked guide layers in its new document.
    var session=null;
    function release(id){
        if(session&&session.id===id){
            for(var i=0;i<session.items.length;i++)try{session.items[i].layer.locked=false;}catch(ignore){}
            session=null;
        }
        return 'OK:';
    }
    function update(data,id){
        if(!session||session.id!==id||!app.documents.length||session.doc!==app.activeDocument)
            return 'ERROR:文档已切换或关闭，已停止同步。';
        return create(data,id,session);
    }
    function create(data,id,previous){
        var doc=null,layers={},kept={},items=[],oldRect=null,committed=false;
        function removeLayer(ly){ly.locked=false;ly.remove();}
        try{
            var margin=data.margin||15,top=data.topMargin||margin,w=data.w+2*margin,h=data.h+top+(data.bottom||margin);
            if(!(w>0 && h>0 && w<5500 && h<5500))throw Error('展开尺寸超出可用范围。');
            var pens=data.pens||{cut:{width:1.2,dash:[]},crease:{width:1.2,dash:[5,3]},seal:{width:1.2,dash:[2,2]}};
            var all=data.list.concat(data.windows||[]),keys=id?layerKeys(data,all,pens):{};
            var art,rect,entry,idx,follow=false;
            if(previous){
                doc=previous.doc;
                if(doc.artboards.length!==1)throw Error('画板数量已改变，请结束同步。');
                var board=doc.artboards[0],bounds=board.artboardRect;
                for(idx=0;idx<4;idx++)if(Math.abs(bounds[idx]-previous.rect[idx])>.01)
                    throw Error('画板已手动调整。');
                art=doc.activeLayer;
                for(idx=0;idx<previous.items.length;idx++){
                    entry=previous.items[idx];
                    checkLayer(entry);
                    if(entry.kind!=='dimension' && entry.key===keys[entry.kind]){
                        kept[entry.kind]=entry.layer;
                        items.push(entry);
                    }
                    if(art===entry.layer)art=previous.art;
                    if(entry.name===cutName&&link&&link.doc===doc&&link.layer===entry.layer)follow=true;
                }
                // Anchor the cut, including when changing bleed or dimensions.
                var offset=(previous.margin-margin)*mm;
                var offsetY=(top-previous.top)*mm;
                rect=[bounds[0]+offset,bounds[1]+offsetY,bounds[0]+offset+w*mm,bounds[1]+offsetY-h*mm];
                oldRect=bounds;
            }else{
                var preset = new DocumentPreset();preset.units=RulerUnits.Millimeters;preset.width=w*mm;preset.height=h*mm;preset.colorMode=DocumentColorSpace.RGB;
                doc=app.documents.addDocument('',preset,false);
                rect=doc.artboards[0].artboardRect;
                art=doc.layers[0];art.name='图稿';
            }
            function xy(q){return [rect[0]+(margin+q[0])*mm,rect[1]-(top+q[1])*mm];}
            var names={cut:cutName,crease:creaseName,window:windowName,halfcut:'盒型工作台 · 半穿',perf:'盒型工作台 · 齿刀',seal:sealName,dimension:dimName,bleed:bleedName};
            function addLayer(kind){
                if(kept[kind]||layers[kind])return;
                layers[kind]=doc.layers.add();
                layers[kind].name=names[kind];
            }
            addLayer('crease');addLayer('cut');
            if(data.registration)addLayer('window');
            var inks={cut:color(225,75,67),crease:color(39,123,219),seal:color(131,56,170)};
            for(var key in pens)if(pens[key].color){
                var hex=pens[key].color;
                inks[key]=color(parseInt(hex.substr(1,2),16),parseInt(hex.substr(3,2),16),parseInt(hex.substr(5,2),16));
            }
            var registered=false;
            for(var i=0;i<all.length;i++){
                var item=all[i],type=item.type,pen=pens[type];
                // Window contours are kept closed for the next Illustrator edit.
                if(item.opening)continue;
                if(i>=data.list.length)type='window';
                if(kept[type])continue;
                addLayer(type);
                var ps=item.ps,path=layers[type].pathItems.add(),points=[];
                for(var j=0;j<ps.length;j++)points.push(xy(ps[j][0]));
                if(type==='cut'&&data.registration&&!registered){path.note=data.registration;registered=true;}
                path.setEntirePath(points);path.closed=item.closed;path.filled=false;path.stroked=true;
                path.strokeWidth=pen.width;path.strokeColor=inks[item.type];path.strokeDashes=pen.dash;
                for(var k=0;k<ps.length;k++){
                    var pt=ps[k],p;
                    if(pt[0][0]===pt[1][0]&&pt[0][1]===pt[1][1]&&pt[0][0]===pt[2][0]&&pt[0][1]===pt[2][1])continue;
                    p=path.pathPoints[k];p.leftDirection=xy(pt[1]);p.rightDirection=xy(pt[2]);
                }
            }
            function firstFont(names){
                for(var i=0;i<names.length;i++)try{return app.textFonts.getByName(names[i]);}catch(ignore){}
                return null;
            }
            var regular=firstFont(['MicrosoftYaHei','SimHei','PingFangSC-Regular','SourceHanSansCN-Regular']);
            var bold=firstFont(['MicrosoftYaHei-Bold','SimHei','PingFangSC-Semibold','SourceHanSansCN-Bold'])||regular;
            for(var n=0;data.labels&&n<data.labels.length;n++){
                var label=data.labels[n],text=layers.dimension.textFrames.add(),at=xy(label.at);
                text.contents=label.text;
                var attr=text.textRange.characterAttributes,font=label.role==='header'?bold:regular;
                if(font)attr.textFont=font;
                attr.size=label.size;
                var hex=label.color;
                attr.fillColor=hex?color(parseInt(hex.substr(1,2),16),parseInt(hex.substr(3,2),16),parseInt(hex.substr(5,2),16)):inks.dimension;
                if(label.maxWidth && text.width>label.maxWidth*mm)
                    attr.horizontalScale=100*label.maxWidth*mm/text.width;
                if(label.vertical)text.rotate(90);
                var b=text.geometricBounds,anchorX=(b[0]+b[2])/2;
                if(label.align==='left')anchorX=b[0];
                if(label.align==='right')anchorX=b[2];
                text.translate(at[0]-anchorX,at[1]-(b[1]+b[3])/2);
            }
            for(var kind in layers){
                var layer=layers[kind];
                layer.printable=false;layer.locked=!!id||!data.pens;
                if(id)items.push({kind:kind,key:keys[kind],layer:layer,name:layer.name,count:layer.pageItems.length,state:layerState(layer)});
            }
            if(previous){
                board.artboardRect=rect;
                doc.activeLayer=art;
                committed=true;
                if(follow)link.layer=kept.cut||layers.cut;
                for(idx=0;idx<previous.items.length;idx++){
                    entry=previous.items[idx];
                    if(!kept[entry.kind])removeLayer(entry.layer);
                }
            }else{
                doc.activeLayer=art;doc.selection=null;
                if(session)release(session.id);
            }
            if(id)session={id:id,doc:doc,items:items,margin:margin,top:top,rect:rect,art:art};
            app.redraw();
            if(follow)return 'OK:linked';
            return previous?'OK:已同步':'OK:已新建刀模文档，请在「图稿」层设计。';
        }catch(e){
            if(previous){
                if(!committed){
                    for(var key in layers)try{removeLayer(layers[key]);}catch(ignore){}
                    if(oldRect)try{doc.artboards[0].artboardRect=oldRect;doc.activeLayer=art;}catch(ignore){}
                }
            }else if(doc)try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ignore){}
            return fail(e);
        }
    }
    // A single capture also has a document identity. Two documents can have
    // the same die registration, or even the same visible filename.
    var link=null,source=null;
    function unlink(){link=null;return 'OK:';}
    function checkDocument(doc,expected){
        if((session&&session.doc!==doc)||(link&&link.doc!==doc)||
           (expected&&(!source||source.id!==expected||source.doc!==doc)))
            throw Error('当前文档与工作台来源不同。请切回原文档，或结束关联并重新取图。');
    }
    function checkRegistration(paths,registration){
        var found=false,n=paths.length;
        for(var i=0;i<n;i++){
            var note=paths[i].note;
            if(!note||note.indexOf('Box31-')!==0)continue;
            if(note!==registration)throw Error('刀模结构与当前工作台不匹配，请核对款式、方向和尺寸。');
            found=true;
        }
        return found;
    }
    // Read fully enclosed Illustrator objects as alpha, independent of their
    // colour. Keep groups and text frames atomic. Never hide/edit source art.
    function objectPlate(doc,bounds,layers,box,file,opt){
        var i,boxes=box[0] instanceof Array?box:[box],areas=[];
        for(i=0;i<boxes.length;i++){
            var q=boxes[i],l=bounds[0]+Math.min(q[0],q[0]+q[2])*mm;
            var t=bounds[1]-Math.min(q[1],q[1]+q[3])*mm;
            areas.push([l,t,l+Math.abs(q[2])*mm,t-Math.abs(q[3])*mm]);
        }
        var picked=[],scratch=null;
        function visit(layer){
            if(!layer.visible)return;
            var j;
            for(j=0;j<layers.length;j++)if(layers[j]===layer)return;
            for(j=0;j<layer.pageItems.length;j++){
                var item=layer.pageItems[j];
                if(item.hidden||item.guides||item.opacity<=0)continue;
                var rect=item.visibleBounds;
                // Require containment in one box. Overlapping marquees must
                // neither clip an object nor duplicate its opacity.
                for(var k=0;k<areas.length;k++){
                    var a=areas[k];
                    if(rect[0]>=a[0]-.001&&rect[1]<=a[1]+.001&&rect[2]<=a[2]+.001&&rect[3]>=a[3]-.001){
                        picked.push([item,rect[0],rect[1]]);
                        break;
                    }
                }
            }
            for(j=0;j<layer.layers.length;j++)visit(layer.layers[j]);
        }
        for(i=0;i<doc.layers.length;i++)visit(doc.layers[i]);
        if(!picked.length)throw Error('框内没有完整对象。请框住整个文字、路径或编组。');
        try{
            var width=bounds[2]-bounds[0],height=bounds[1]-bounds[3];
            scratch=app.documents.add(DocumentColorSpace.RGB,width,height);
            var board=scratch.artboards[0].artboardRect;
            for(i=0;i<picked.length;i++){
                var row=picked[i],copy=row[0].duplicate(scratch.layers[0],ElementPlacement.PLACEATEND);
                copy.locked=false;
                var bb=copy.visibleBounds;
                copy.translate(board[0]+row[1]-bounds[0]-bb[0],board[1]+row[2]-bounds[1]-bb[1]);
            }
            app.redraw();scratch.imageCapture(file,board,opt);
        }finally{
            if(scratch&&scratch!==doc)scratch.close(SaveOptions.DONOTSAVECHANGES);
            doc.activate();
        }
    }
    function capture(mode,w,h,action,token,box,registration,context){
        var hidden=[],saved=[],file=null,doc=null,sel=null,active=null,bounds=null,lines=[],layers=[],cuts=[],touched=false;
        function include(b){if(!bounds){bounds=[b[0],b[1],b[2],b[3]];return;}bounds=[Math.min(bounds[0],b[0]),Math.max(bounds[1],b[1]),Math.max(bounds[2],b[2]),Math.min(bounds[3],b[3])];}
        function hideLayer(ly){if(ly.visible){saved.push([ly,ly.locked]);if(ly.locked)ly.locked=false;ly.visible=false;}}
        try{
            if(!app.documents.length)throw Error('请先打开包含展开图稿的 AI 文档。');
            doc=app.activeDocument;
            var objects=mode==='objects';
            if(objects)mode='auto';
            var i,j,ly,verified=false,live=action==='refresh',start=action==='bind';
            if(live&&(!link||link.token!==token||link.doc!==doc))throw Error('已切换文档，请在目标文档重新开启自动取图。');
            if(objects&&token&&(!link||link.token!==token))throw Error('取图关联已失效，请重新关联。');
            checkDocument(doc,context&&context.source);
            if((live||start)&&mode!=='auto')throw Error('自动取图仅支持刀模范围。');
            active=doc.activeLayer;sel=doc.selection;
            if(mode==='board')bounds=doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
            for(i=0;i<doc.layers.length;i++){
                ly=doc.layers[i];
                var cut=ly.name===cutName||ly.name==='刀线图层';
                if(cut||ly.name===windowName||ly.name==='开窗'||ly.name==='盒型工作台 · 半穿'||ly.name==='盒型工作台 · 齿刀'||ly.name===creaseName||ly.name===sealName||ly.name===dimName||ly.name===bleedName||ly.name==='标注图层')layers.push(ly);
                if(cut&&mode==='auto')cuts.push(ly);
            }
            if(cuts.length>1)throw Error('检测到多个刀线图层，请仅保留一个专用层名，或改用画板截取。');
            if((live||(objects&&link))&&(cuts[0]||null)!==link.layer)throw Error('原刀线图层已变化，请重新选择刀模。');
            if(cuts.length){
                verified=checkRegistration(cuts[0].pathItems,registration);
                // pageItems includes groups and compound paths, not just top-level PathItems.
                var items=cuts[0].pageItems;
                for(j=0;j<items.length;j++)include(items[j].geometricBounds);
                if(!bounds)throw Error('刀线图层为空，请先放入完整刀模。');
            }else if(!bounds){
                var pick=live?link.lines:sel;
                if(!pick||!pick.length||!pick[0].geometricBounds)throw Error('请只选中整套刀线，或选择「当前画板」截取。');
                if(mode==='auto')verified=checkRegistration(pick,registration);
                for(i=0;i<pick.length;i++){
                    include(pick[i].geometricBounds);
                    if(mode==='auto')lines.push(pick[i]);
                }
            }
            if(objects&&!verified)throw Error('未找到刀模标识，请打开工作台生成的对应文档。');
            if(live&&link.verified&&!verified)throw Error('刀模标识已丢失，请重新核对刀线。');
            var width=bounds[2]-bounds[0],height=bounds[1]-bounds[3];
            if(!(width>1&&height>1))throw Error('截取范围过小，请选中完整线稿。');
            if(mode==='auto'&&(Math.abs(width/mm-w)>Math.max(1,w*.01)||Math.abs(height/mm-h)>Math.max(1,h*.01)))throw Error('线稿为 '+(width/mm).toFixed(1)+' × '+(height/mm).toFixed(1)+' mm，请先匹配面板参数，或改用画板并手动对齐。');
            file=new File(Folder.temp.fsName+'/box31_'+new Date().getTime()+'_'+Math.floor(Math.random()*1000000)+'.png');
            var opt=new ImageCaptureOptions();opt.antiAliasing=true;opt.transparency=true;opt.resolution=Math.max(72,Math.min(350,3600*72/Math.max(width,height)));
            if(objects){
                objectPlate(doc,bounds,layers,box,file,opt);
            }else{
                touched=true;
                for(i=0;i<layers.length;i++)hideLayer(layers[i]);
                for(i=0;i<lines.length;i++)if(!lines[i].hidden){hidden.push(lines[i]);lines[i].hidden=true;}
                app.redraw();doc.imageCapture(file,bounds,opt);
            }
            if(!file.exists||file.length<30)throw Error('AI 没有输出图稿，请检查图层可见性。');
            if(start)link={doc:doc,layer:cuts[0]||null,lines:lines,token:token,verified:verified};
            if(context){
                if(!source||source.doc!==doc)source={doc:doc,id:new Date().getTime()+'-'+Math.random()};
                return 'OK:'+source.id+'|'+encodeURIComponent(doc.name)+'|'+(verified?'verified':'bounds')+'|'+file.fsName;
            }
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
    // Read only the active document. Work in the cut layer's bounds rather
    // than the active artboard or the user's current ruler origin.
    function readWindows(w,h,registration,expected){
        try{
            if(!app.documents.length)throw Error('请先打开工作台生成的 AI 文档。');
            var doc=app.activeDocument,cut=null,win=null,i,j;
            checkDocument(doc,expected);
            for(i=0;i<doc.layers.length;i++){
                var ly=doc.layers[i];
                if(ly.name===cutName){
                    if(cut)throw Error('存在多个刀线图层。');
                    cut=ly;
                }
                if(ly.name===windowName||ly.name==='开窗'){
                    if(win)throw Error('请只保留一个开窗图层。');
                    win=ly;
                }
            }
            if(!cut||!cut.pathItems.length||!win)throw Error('请在工作台新建刀模，或在原刀模文档中添加「开窗」图层。');
            checkRegistration(cut.pathItems,registration);
            var left=Infinity,top=-Infinity,right=-Infinity,bottom=Infinity;
            for(i=0;i<cut.pathItems.length;i++){
                var it=cut.pathItems[i],b=it.geometricBounds;
                left=Math.min(left,b[0]);top=Math.max(top,b[1]);
                right=Math.max(right,b[2]);bottom=Math.min(bottom,b[3]);
            }
            if(Math.abs((right-left)/mm-w)>.15||Math.abs((top-bottom)/mm-h)>.15)
                throw Error('刀线尺寸不匹配，请核对盒型、尺寸和纸厚。');
            var paths=[],count=0;
            function pair(p){
                return '['+((p[0]-left)/mm).toFixed(5)+','+((top-p[1])/mm).toFixed(5)+']';
            }
            function visit(item){
                if(item.hidden)return;
                var k;
                if(item.typename==='CompoundPathItem'){
                    for(k=0;k<item.pathItems.length;k++)visit(item.pathItems[k]);
                }else if(item.typename==='GroupItem'&&!item.clipped){
                    for(k=0;k<item.pageItems.length;k++)visit(item.pageItems[k]);
                }else if(item.typename==='PathItem'&&!item.guides&&!item.clipping){
                    if(!item.closed)throw Error('开窗含未闭合路径，请连接端点。');
                    var ps=item.pathPoints,points=[];
                    count+=ps.length;
                    if(count>4096||paths.length>=128)throw Error('开窗过于复杂，请简化到 128 条轮廓、4096 个锚点以内。');
                    for(k=0;k<ps.length;k++){
                        var pt=ps[k];
                        points.push('['+pair(pt.anchor)+','+pair(pt.leftDirection)+','+pair(pt.rightDirection)+']');
                    }
                    paths.push('['+points.join(',')+']');
                }else throw Error('开窗图层只接收闭合路径、复合路径或编组。请将文字转曲，并扩展实时形状。');
            }
            for(j=0;j<win.pageItems.length;j++)visit(win.pageItems[j]);
            if(!paths.length)throw Error('请在「开窗」图层绘制闭合轮廓，可用 Ctrl+8 建立复合路径。');
            return 'OK:['+paths.join(',')+']';
        }catch(e){return fail(e);}
    }
    function destination(name){try{var f=new File(Folder.desktop.fsName+'/'+name).saveDlg('导出文件','*.'+name.split('.').pop());return 'OK:'+(f?f.fsName:'');}catch(e){return fail(e);}}
    return {create:create,update:update,release:release,readWindows:readWindows,capture:capture,unlink:unlink,destination:destination};
})();
