window.Box31.ui.drawing = function (app) {
  'use strict';
  const { $, B, plan, session } = app;
  const planHits=[];
  const measureInput=key=>key && $(key==='bleedMM'?key:'opt-'+key);
  function focusMeasure(key){
    const input=measureInput(key);
    if(!input || input.disabled)return;
    const details=input.closest('details');
    if(details)details.open=true;
    input.focus({preventScroll:true});
    input.scrollIntoView({block:'nearest'});
    input.select();
    return input;
  }
  function measureHit(e){
    if(session.problem || !plan.dims || e.ctrlKey || e.shiftKey || app.finishes.picking)return;
    const area=$('plan').getBoundingClientRect();
    return planHits.find(hit=>Math.abs(e.clientX-area.left-hit.x)<=hit.w/2 &&
      Math.abs(e.clientY-area.top-hit.y)<=hit.h/2);
  }
  $('productName').oninput=()=>{
    plan.productName=$('productName').value;
    app.render.schedule();
    app.sync.queueDie();
  };
  let noteSignature='';
  function sheetHeader(clearance){
    const meta=$('sheetMeta'), notes=$('sheetNotes');
    $('flatHeading').hidden=plan.dims;
    meta.hidden=!plan.dims;
    notes.hidden=!plan.dims || !!app.fields.mark || !!app.finishes.picking || clearance<74;
    if(meta.hidden)return;
    const {name,sizes,product,info}=B.sheetInfo(session.model,plan);
    const title=(product?product+' · ':'')+name;
    if(meta.firstElementChild.textContent!==title)meta.firstElementChild.textContent=title;
    if(meta.lastElementChild.textContent!==sizes)meta.lastElementChild.textContent=sizes;
    meta.title=title+' · '+sizes;
    if(notes.hidden)return;
    notes.style.maxHeight=clearance>=110?'55px':'26px';
    const signature=JSON.stringify(info);
    if(signature===noteSignature)return;
    noteSignature=signature;
    notes.replaceChildren();
    for(const {key,text} of info){
      const input=measureInput(key);
      if(!input || input.disabled || input.type!=='number')continue;
      const btn=document.createElement('button');
      btn.textContent=text;
      btn.title='编辑'+input.parentElement.firstChild.textContent.trim();
      btn.onclick=()=>focusMeasure(key);
      notes.append(btn);
    }
  }
  function flat(c, W, H) {
    const { model } = session;
    planHits.length=0;
    const pad = plan.dims ? Math.min(51, Math.max(44, W * 0.084)) : 22,
      s = Math.max(0.001, Math.min((W - 2 * pad) / (model.w + 2 * plan.bleed), (H - 2 * pad) / (model.h + 2 * plan.bleed)) * plan.z),
      x = (W - model.w * s) / 2 + plan.x,
      y = (H - model.h * s) / 2 + plan.y;
    Object.assign(plan,{tx:x,ty:y,s});
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (model.ready) {
      c.save();
      c.clip(model.clip, 'evenodd');
      c.drawImage(model.atlas, 0, 0, model.w, model.h);
      if(model.effect) c.drawImage(model.effect.preview,0,0,model.w,model.h);
      c.restore();
      B.film(c,model);
    }
    // One point is 96/72 CSS pixels at 100% workbench zoom.
    const unit = 96 / 72 * plan.z / s;
    sheetHeader(y-plan.bleed*s-Math.max(0,plan.z-1)*44);
    function stroke(type, path, hot=false) {
      const pen = B.pens[type];
      c.lineWidth = (hot?1.4:pen.width) * unit;
      c.strokeStyle = hot?'#1955ee':pen.color;
      c.setLineDash(pen.dash.map((n) => n * unit));
      c.stroke(path);
    }
    if (plan.lines || !model.ready) {
      c.fillStyle = 'rgba(47,59,84,.34)';
      for (const it of model.slots) c.fill(new Path2D(B.path(it)));
      for (const { type, path } of model.lines) stroke(type, path);
    }
    const note = $('bleedNote');
    note.hidden = !plan.bleed;
    if (plan.bleed) {
      try {
        const paths = B.bleeds(model, plan.bleed);
        for (const it of paths) stroke(it.type, new Path2D(B.path(it)));
        const gap = model.kit ? session.params.sheetGap : model.pouch?.gap;
        const overlap=paths.length > 1 && gap < 2 * plan.bleed;
        note.classList.toggle('warning',overlap);
        note.textContent = overlap ? '两片出血范围重叠，请增大间距或减小出血位。' :
          '沿外轮廓向外偏移，随 AI 和 SVG 输出。';
      } catch (e) {
        note.classList.add('warning');
        note.textContent = e.message;
      }
    }
    if (plan.dims) {
      const { list, labels } = B.dimensions(model, plan.bleed, unit);
      for (const it of list) stroke(it.type, new Path2D(B.path(it)), !!it.key && app.fields.selected===it.key);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const { at, size, text, vertical, key } of labels) {
        c.save();
        c.translate(...at);
        if (vertical) c.rotate(-Math.PI / 2);
        c.font = '600 '+size * unit + 'px Arial, sans-serif';
        const width=c.measureText(text).width+4/s, height=size*unit*1.18;
        const input=measureInput(key), hot=!!key && app.fields.selected===key;
        if(input && !input.disabled && input.type==='number'){
          planHits.push({key,vertical,x:x+at[0]*s,y:y+at[1]*s,
            w:(vertical?height:width)*s+3,h:(vertical?width:height)*s+3});
        }
        c.fillStyle=hot?'#1955ee':'#ffffffed';
        c.fillRect(-width/2,-height/2,width,height);
        c.fillStyle=hot?'white':B.pens.dimension.color;
        c.fillText(text, 0, 0);
        c.restore();
      }
    }
    c.setLineDash([]);
    if (app.fields.mark) B.highlight(c, model, app.fields.mark, s);
    if(app.finishes.marquee){
      c.lineWidth=1.25/s;
      c.setLineDash([5/s,3/s]);
      c.strokeStyle=app.finishes.picking==='erase'?'#ba4236':'#2459dc';
      c.fillStyle=app.finishes.picking==='erase'?'#ba42361c':'#2459dc18';
      c.fillRect(...app.finishes.marquee);
      c.strokeRect(...app.finishes.marquee);
    }
    c.restore();
    $('scale').textContent = Math.round(plan.z * 100) + '%';
  }
  function invalidateNotes() { noteSignature = ''; }
  return {
    focusMeasure,
    measureHit,
    flat,
    invalidateNotes,
  };
};
