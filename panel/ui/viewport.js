window.Box31.ui.viewport = function (app) {
  'use strict';
  const { $, B, all, plan, session, view } = app;
  let lastWide = 'both';
  function setMode(next) {
    if (next !== 'fold') document.body.classList.remove('focus3d');
    if (next === 'both' && innerWidth <= 980) next = 'flat';
    session.mode = next;
    document.body.dataset.mode = next;
    if (innerWidth > 980) lastWide = next;
    all('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === session.mode));
    if (next === 'flat') app.playback.stop();
    app.render.schedule();
  }
  all('nav button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  $('full').onclick = () => {
    if (innerWidth <= 980) {
      document.body.classList.toggle('focus3d');
      app.render.schedule();
    } else setMode(session.mode === 'fold' ? 'both' : 'fold');
  };
  let narrow = innerWidth <= 980;
  window.addEventListener('resize', () => {
    if (narrow !== innerWidth <= 980) {
      narrow = !narrow;
      setMode(narrow ? (session.mode === 'both' ? 'flat' : session.mode) : lastWide);
    }
    app.render.schedule();
  });
  const observer = new ResizeObserver(app.render.schedule);
  observer.observe($('plan'));
  observer.observe($('model'));
  function resetPlan() {
    Object.assign(plan, { x: 0, y: 0, z: 1 });
    app.render.schedule();
  }
  window.addEventListener('box31-gpu-lost', app.render.schedule);
  window.addEventListener('box31-gpu-restored', app.render.schedule);
  function framing(wide) {
    Object.assign(view, { wide, panX:0,panY:0,x: 0, y: 0, z: 1 });
    session.fitKey = wide ? {} : null;
    $('frameAll').setAttribute('aria-pressed', wide);
    $('frameAll').title = wide ? '聚焦盒身（F）' : '全程取景（F）';
    $('frameAll').setAttribute('aria-label', $('frameAll').title);
    app.render.schedule();
  }
  function resetView() {
    takeOrbit();
    Object.assign(view, B.preset('product'),{objectYaw:0,objectPitch:0,position:[0,0,0]});
    $('angle').value = 'product';
    framing(session.progress < 1);
  }
  $('frameAll').onclick = () => {
    takeOrbit();
    framing(!view.wide);
  };
  $('bleed').onchange = $('bleedMM').oninput = () => {
    const on = $('bleed').checked, field = $('bleedMM');
    field.disabled = $('bleedKey').hidden = $('bleedNote').hidden = !on;
    const valid = !on || (field.value && field.validity.valid);
    field.classList.toggle('invalid', !valid);
    field.setAttribute('aria-invalid',String(!valid));
    app.parameters.updateGuides();
    plan.bleed = on && valid ? field.valueAsNumber : 0;
    app.sync.queueDie();
    app.validation.updateWarnings();
    app.render.schedule();
  };
  $('fit2d').onclick = $('scale').onclick = resetPlan;
  $('plan').ondblclick = e=>{if(!e.ctrlKey && !app.finishes.picking && !app.drawing.measureHit(e))resetPlan();};
  $('fit3d').onclick = $('model').ondblclick = resetView;
  for (const [id, k] of [
    ['dimensions', 'dims'],
    ['lines', 'lines'],
  ])
    $(id).onclick = () => {
      $(id).setAttribute('aria-pressed', (plan[k] = !plan[k]));
      if (k==='dims') app.sync.queueDie();
      app.render.schedule();
    };
  // Pan is in CSS pixels; camera scale is independent of devicePixelRatio.
  function zoom(obj, factor, x = 0, y = 0) {
    if (obj === view) {
      takeOrbit();
      session.fitKey = null;
    }
    const z = Math.max(0.25, Math.min(6, obj.z * factor)),
      ratio = z / obj.z;
    if(obj===view){view.panX*=ratio;view.panY*=ratio;}
    obj.x = x + (obj.x - x) * ratio;
    obj.y = y + (obj.y - y) * ratio;
    obj.z = z;
    app.render.schedule();
  }
  $('plus').onclick = () => zoom(plan, 1.2);
  $('minus').onclick = () => zoom(plan, 1 / 1.2);
  // New input cancels unattended motion, never the user's chosen orientation.
  function takeOrbit() {
    $('orbitReadout').hidden=true;
    if (session.spinning) {
      session.spinning = false;
      $('spin').setAttribute('aria-pressed', 'false');
    }
  }
  $('lens').onchange=()=>{
    view.lens=Number($('lens').value);
    if(view.wide&&session.fitKey)session.fitKey={};
    app.render.schedule();
  };
  let objectMode = false,
    space = false;
  function syncObjectTool() {
    view.pivot = objectMode || space;
    app.render.schedule();
    $('objectMode').setAttribute('aria-pressed', objectMode || space);
    $('model').classList.toggle('rotating', objectMode || space);
    $('orbitHint').textContent = objectMode || space ? '拖动旋转物体' : '拖动环绕镜头';
  }
  $('objectMode').onclick = () => {
    objectMode = !objectMode;
    takeOrbit();
    syncObjectTool();
    $('model').focus({ preventScroll: true });
  };
  $('axes').onclick=()=>{
    $('axes').setAttribute('aria-pressed',view.axes=!view.axes);
    app.render.schedule();
  };
  $('grid').onclick = () => {
    $('grid').setAttribute('aria-pressed', (view.grid = !view.grid));
    app.render.schedule();
  };
  for (const id of ['texture','roughness','relief']) $(id).oninput = () => {
    view[id]=Number($(id).value)/100;
    if (id!=='texture') app.finishes.updateFinish();
    $(id+'Value').textContent=$(id).value+'%';
    app.render.schedule();
  };
  const lights=['lamp','elevation','keyPower','softness','fillLight','rimLight','ambient','intensity'];
  const presets={
    studio:[0,52,100,40,25,15,70,100],soft:[12,62,85,92,68,24,82,90],
    sun:[-24,36,140,3,5,0,45,120],rim:[-85,32,90,32,40,135,48,125],
  };
  function setLight(id){
    const angle=id==='lamp'||id==='elevation';
    view[id]=Number($(id).value)/(angle?1:100);
    $(id+'Value').textContent=$(id).value+(angle?'°':'%');
    if(id==='keyPower')$('lightSummary').textContent='主光 '+$('keyPowerValue').textContent;
    app.render.schedule();
  }
  for(const id of lights) $(id).oninput=()=>{setLight(id);$('lightPreset').value='custom';};
  $('lightPreset').onchange=()=>{
    const values=presets[$('lightPreset').value];
    if(values)lights.forEach((id,i)=>{$(id).value=values[i];setLight(id);});
  };
  $('resetLight').onclick=()=>{$('lightPreset').value='studio';$('lightPreset').onchange();};
  window.addEventListener('keydown', (e) => {
    if (
      e.code !== 'Space' ||
      e.target.matches('input[type=text],textarea,[contenteditable=true]') ||
      $('catalog').open ||
      $('guide').open ||
      session.mode === 'flat'
    )
      return;
    if (e.target.matches('input,button,select') && !$('model').matches(':hover')) return;
    e.preventDefault();
    if (!space) {
      space = true;
      takeOrbit();
      syncObjectTool();
    }
  });
  window.addEventListener('keydown',e=>{
    if(e.key==='Control')$('plan').classList.add('shortcut');
  });
  window.addEventListener('keyup',e=>{
    if(e.key==='Control')$('plan').classList.remove('shortcut');
  });
  function release() {
    $('plan').classList.remove('shortcut');
    space = false;
    syncObjectTool();
  }
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') release();
  });
  window.addEventListener('blur', release);
  function move(id, dx, dy, pan = false) {
    if (id === 'model') {
      if (pan || session.spinning) takeOrbit();
      session.fitKey = null;
    }
    if (id === 'model' && pan && (space || objectMode) && !session.problem && session.model) {
      const el = $('model');
      const f = B.camera(session.model, el.clientWidth, el.clientHeight, view, session.progress, view.z);
      const scale = f.project(f.center)[2] / f.s;
      const next = view.position.map((x, i) => x + scale * (dx * f.worldRight[i] + dy * f.worldDown[i]));
      const limit = Math.min(1, f.radius / (Math.hypot(...next) || 1));
      view.position = next.map((x) => x * limit);
    } else if (id === 'plan' || pan) {
      const target = id === 'plan' ? plan : view;
      if (target === view) {
        view.panX += dx;
        view.panY += dy;
      }
      target.x += dx;
      target.y += dy;
    } else if (space || objectMode) {
      const step = (2 * Math.PI) / Math.max(560, $('model').clientHeight);
      view.objectYaw += dx * step;
      view.objectPitch -= dy * step;
    } else {
      turnCamera(view.yaw,view.pitch,dx,dy);
    }
    app.render.schedule();
  }
  function turnCamera(yaw,pitch,dx,dy) {
    const step=Math.PI/Math.max(480,$('model').clientHeight);
    view.yaw=yaw-dx*step;
    view.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy*step));
    $('angle').value='custom';
  }
  function orbitFromStart(drag,e){
    session.fitKey=null;
    const a=drag.anchor;
    turnCamera(a.yaw,a.pitch,e.clientX-a.x,e.clientY-a.y);
    const degrees=r=>Math.round(r*180/Math.PI)+'°';
    $('orbitReadout').textContent='水平 '+degrees(view.yaw-a.yaw)+'　俯仰 '+degrees(view.pitch-a.pitch);
    $('orbitReadout').hidden=false;
    app.render.schedule();
  }
  return {
    setMode,
    get narrow() { return narrow; },
    resetPlan,
    framing,
    resetView,
    zoom,
    takeOrbit,
    get objectMode() { return objectMode; },
    get space() { return space; },
    move,
    orbitFromStart,
  };
};
