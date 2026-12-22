window.Box31.ui.sync = function (app) {
  'use strict';
  const { $, B, art, host, notice, plan, session } = app;
  let token = '',
    busy = false,
    away = false,
    timer = 0,
    epoch = 0;
  function unbind(reason = '') {
    if (!host.active) return;
    clearTimeout(timer);
    away = false;
    epoch++;
    if (token) host.unlink().catch(() => {});
    token = '';
    if(linkedDie)linkedDie.needsArt=false;
    $('live').checked = false;
    $('syncState').dataset.live = 'false';
    $('syncState').textContent = reason || '识别专用刀线层，也可先选中整套刀线。';
  }
  function changedDie() {
    if(token && linkedDie){
      clearTimeout(timer);
      epoch++;
      linkedDie.needsArt=true;
    }else if (token) unbind('刀模已调整，确认 AI 稿件一致后重新开启。');
    else if (busy) epoch++;
  }
  async function grab(action = '') {
    if (busy) return;
    if (session.dirty) app.render.paint();
    if (session.problem || !session.model || $('grab').disabled) {
      if (action) unbind('请先修正刀模参数。');
      return;
    }
    const seq = epoch,
      mode = $('source').value;
    busy = true;
    $('grab').disabled = true;
    $('source').disabled = true;
    $('grab').lastChild.nodeValue = '正在截取…';
    if (action === 'bind') token = String(Date.now()) + '-' + String(Math.random());
    try {
      const url = await host.capture(mode, session.model, action, token);
      if (seq !== epoch) return;
      const image = new Image();
      image.src = url;
      await image.decode();
      if (seq !== epoch) return;
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 8e7)
        throw Error('AI 图稿过大，请缩小截取范围。');
      app.artwork.cancelLoad();
      if (action === 'refresh' && art.image) {
        art.image = image;
        $('artSize').textContent = `${image.naturalWidth} × ${image.naturalHeight} px`;
        app.render.refresh();
      } else app.artwork.showArt(image, 'Illustrator 贴图');
      if (action) {
        $('syncState').dataset.live = 'true';
        $('syncState').textContent =
          '已关联当前刀模 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + ' 更新';
      } else notice('已从 Illustrator 截取并裁切贴图');
    } catch (e) {
      if (seq === epoch) {
        if (action) unbind('已暂停：' + e.message);
        notice(e.message);
      }
    } finally {
      busy = false;
      $('source').disabled = false;
      $('grab').lastChild.nodeValue = '从 AI 截取贴图';
      app.validation.updateWarnings();
    }
  }
  // Serialize CEP writes. Coalesce rapid edits and recompute from the last
  // valid sheet only, so a delayed reply can never replace a newer pose.
  let linkedDie=null;
  function endDie(message) {
    const state=linkedDie;
    linkedDie=null;
    $('pushDie').checked=false;
    $('pushStatus').textContent=message;
    if(state && token && (state.needsArt||state.busy))unbind('同步中止，请核对文档后重新取图。');
    if(state) host.release(state.id).catch(e=>notice(e.message));
  }
  function refreshLinkedArt(state){
    if(!token||state!==linkedDie||!state.needsArt)return;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!token||state!==linkedDie||!state.needsArt||session.problem||document.querySelector('input.invalid'))return;
      if(busy||session.dirty||state.busy||state.pending||state.scheduled)return refreshLinkedArt(state);
      state.needsArt=false;
      grab('refresh');
    },350);
  }
  function queueDie() {
    const state=linkedDie;
    if(!state || state.scheduled) return;
    state.scheduled=true;
    requestAnimationFrame(async ()=>{
      state.scheduled=false;
      if(state!==linkedDie || session.problem || !session.model || document.querySelector('input.invalid'))return;
      if(session.dirty || state.busy){state.pending=true;return;}
      state.pending=false;
      try {
        const data=B.drawing(session.model,plan), key=JSON.stringify(data);
        if(key===state.key)return;
        state.busy=true;
        $('pushStatus').textContent='正在同步刀模…';
        const bound=token;
        const result=await host.update(data,state.id);
        if(state!==linkedDie)return;
        state.key=key;
        if(token && token===bound){
          if(result==='linked'){
            epoch++;
            state.needsArt=true;
          }else unbind('自动取图未关联这份刀模，请核对后重新开启。');
        }
        $('pushStatus').textContent='已同步至 AI · 专用层锁定中，取消同步即可编辑。';
      } catch(e){
        if(state===linkedDie)endDie('同步已停止 · '+e.message);
      } finally {
        state.busy=false;
        if(state===linkedDie && state.pending)queueDie();
        else refreshLinkedArt(state);
      }
    });
  }
  if (host.active) {
    $('region').add(new Option('AI 完整对象','objects'));
    $('linkDie').hidden=false;
    $('pushDie').onchange=()=>{
      if (!$('pushDie').checked) endDie('同步已关闭。新建时勾选可重新关联。');
      else $('pushStatus').textContent='点击「新建到 AI」开始同步。图稿保留原位。';
    };
    $('create').hidden = $('ai-tools').hidden = false;
    $('export').classList.remove('primary');
    $('hostStatus').textContent = 'Illustrator';
    $('clearOpening').onclick = () => app.history.applyParameters({...session.params,customWindow:null});
    $('readOpening').onclick = async () => {
      if (session.dirty) app.render.paint();
      if (session.problem || !session.model) return notice(session.problem || '请先检查刀模。');
      const source=session.model;
      $('readOpening').disabled=true;
      try {
        const customWindow=await host.readWindows(source);
        if (source!==session.model || session.dirty) throw Error('参数已改变，请重新读取。');
        const next={...session.params,customWindow};
        B.sketch(next); // Validate the entire compound before touching the current sheet.
        app.history.applyParameters(next);
        notice('已按刀线位置导入 '+customWindow.paths.length+' 条开窗轮廓。');
      } catch (e) {
        $('openingStatus').textContent=e.message;
        notice(e.message);
      } finally { $('readOpening').disabled=false; }
    };
    $('create').onclick = async () => {
      if (session.dirty) app.render.paint();
      if (session.problem) return;
      const b = $('create');
      b.disabled = true;
      try {
        unbind();
        const id=$('pushDie').checked ? String(Date.now())+'-'+Math.random() : '';
        if(linkedDie)endDie('已结束上一个文档的同步。');
        $('pushDie').checked=!!id;
        $('pushDie').disabled=true;
        const key=id && JSON.stringify(B.drawing(session.model,plan));
        notice(await host.create(session.model, plan,id));
        if(id){
          linkedDie={id,key};
          $('pushStatus').textContent='已关联 · 改动参数自动同步，取消后可编辑专用层。';
          queueDie();
        }
      } catch (e) {
        notice(e.message);
      } finally {
        b.disabled = false;
        $('pushDie').disabled=false;
      }
    };
    $('localHint').hidden = true;
    $('grab').onclick = () => grab(token ? 'refresh' : '');
    $('source').onchange = () => {
      const auto = $('source').value === 'auto';
      unbind(auto ? '' : '仅自动定位刀模时可开启自动取图。');
      $('live').disabled = !auto;
    };
    $('live').onchange = () => {
      if (!$('live').checked) return unbind();
      if (busy) return unbind('请等待当前截取结束后再开启。');
      grab('bind');
    };
    function leave() {
      if (token && !busy) {
        clearTimeout(timer);
        away = true;
      }
    }
    function enter() {
      if (!away || !token || busy || document.hidden) return;
      away = false;
      clearTimeout(timer);
      if(linkedDie?.needsArt)return refreshLinkedArt(linkedDie);
      timer = setTimeout(() => {
        if (token && !busy && !document.hidden) grab('refresh');
      }, 350);
    }
    document.documentElement.addEventListener('pointerleave', leave);
    document.documentElement.addEventListener('pointerenter', enter);
    window.addEventListener('blur', leave);
    window.addEventListener('focus', enter);
    document.addEventListener('visibilitychange', () => (document.hidden ? leave() : enter()));
  }
  return {
    get busy() { return busy; },
    unbind,
    changedDie,
    get linkedDie() { return linkedDie; },
    endDie,
    queueDie,
  };
};
