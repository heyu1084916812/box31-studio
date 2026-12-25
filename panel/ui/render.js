window.Box31.ui.render = function (app) {
  'use strict';
  const { $, B, art, session, view } = app;
  let scheduled = false;
  function refresh() {
    session.dirty = true;
    schedule();
  }
  function schedule() {
    app.projects?.scheduleDraft();
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(paint);
    }
  }
  function paint() {
    scheduled = false;
    if (session.dirty) {
      session.dirty = false;
      const issue = app.validation.validate();
      session.problem = issue?.message || '';
      session.problemKey = issue?.key;
      // Retain the completed sheet and its own parameter snapshot, never
      // a partially prepared atlas or a sheet belonging to another style.
      const previous=session.model;
      if (!session.problem)
        try {
          const model = B.prepare(B.sketch(session.params), art);
          if(!model.ready && previous?.ready && B.currentStyle(previous.p)===B.currentStyle(model.p))
            throw Error(B.checkOutput(model).error);
          session.model = model;
          $('metrics').textContent = `展开尺寸  ${B.fmt(model.w)} × ${B.fmt(model.h)} mm`;
          $('dieIcon').innerHTML = app.library.thumbnail(model);
          B.finishLayers(model,app.finishes.finishSpecs());
          app.finishes.selectionInfo();
          $('plateSave').hidden=!B.printable(app.finishes.processSpec());
          if ($('region').value==='objects') app.finishes.showObjectStatus();
          $('quality').title='贴图清晰度 · '+model.atlas.width+' × '+model.atlas.height+' px';
          if (model.shift) {
            const [l,t,r,b]=B.bounds([model.windowCut]);
            $('moveHint').textContent='实际展开窗宽 '+B.fmt(r-l)+' × '+B.fmt(b-t)+' mm。'+
              (session.params.windowShape===3 && [1,2].includes(session.params.slian)?'上下拖动，跨角宽度控制侧窗。':'拖动窗口，右、下为正。');
            for (const [i,key] of ['windowX','windowY'].entries()) {
              if (Math.abs(session.params[key]-model.shift[i])<1e-6) continue;
              session.params[key]=model.p[key]=model.shift[i];
              if($('opt-'+key)) $('opt-'+key).value=B.fmt(session.params[key]);
            }
          }
          if (model.plate) {
            const source=model.plate.base.map(B.fmt).join(' × ');
            $('netHint').textContent=model.flatPlate && (model.plate.rig||model.plate.flex||model.plate.bandForm||model.plate.pillow)
              ? '非等比拉伸时仅预览展开图。选「保持原图比例」恢复分步折叠。'
              : model.flatPlate
              ? '原展开 '+source+' mm。按整版缩放，含孔位和粘口。未配置装配顺序，可旋转查看展开材质。'
              : model.bandForm==='loose'?'盖面与围条周长不符，仅展示分件卷合，请核实刀线。'
              : model.rig?.stopReason?'前沿两段压痕之间没有插口刀线。预览停在盖舌对位处，生产前请核对原图。'
              : model.plate.rig?.[4]===2 && / 11203[01]$/.test(model.title)?'底部已合拢，心形盖片停在穿扣前。请用实样确认穿扣方法。'
              : model.plate.rig?.[4]===2?'按原刀线预折，未模拟粘合或完整装配。生产前请打样。'
              : model.rig?.bottomMotion?'原尺寸 '+source+' mm · '+model.rig.bottomMotion.join('%–')+'% 底舌弯曲后回落。点「查看锁底」斜看盒底，生产前请打样。'
              : model.rig?.bottomReview?'原尺寸 '+source+' mm · '+model.rig.bottomReview.join('%–')+'% 底片可能交叉。将 3D 进度拖到 46% 点「检查盒底」，生产前请打样。'
              : '原尺寸 '+source+' mm · '+model.plate.mode+'。按原刀线联动，生产前请打样。';
          } else if (model.product) {
            $('netHint').textContent=({cup:'杯壁扇形展开，搭接量按杯口计算，不含杯底和卷边。',
              label:'环标沿直身包覆，距底按容器底面计算。仅输出标签刀线。',
              band:'套长沿开口方向，宽、高按餐盒外尺寸加装配余量填写。'})[model.product];
          } else if (model.kit) {
            const [, outer] = model.kit.sheets;
            $('netHint').textContent = !outer ? '单片托盘 · 四角粘耳成型' :
              model.kit.sheets.length===3 ? '从左到右为底托、上盖和内围条。' :
              `左：底托 · 右：${outer.name} ${B.fmt(outer.w)} × ${B.fmt(outer.h)} mm` +
              (session.params.kitStyle === 0 && !session.params.lidDrop ? ` · 自动盖深 ${B.fmt(outer.depth)} mm` : '');
          } else if (model.panels) {
            const depth = model.panels[0].depth;
            $('netHint').textContent =
              `长盖 ${B.fmt(depth)} · 短翼 ${B.fmt(model.panels[1].depth)} · 搭接 ${B.fmt(2 * depth - model.dims[1])} mm`;
          } else if (model.wrap) {
            const widths = model.wrap.ends.slice(0, 2).map((f) => B.fmt(Math.abs(f.tip - f.root)));
            $('netHint').textContent = `填 0 自动计算：端墙 ${widths[1]} · 副摇盖 ${widths[0]} mm`;
          } else if (model.pouch)
            $('netHint').textContent = model.pouch.fin ? '正面居中，两侧在背面中封。背窗位于中封一侧。' :
              model.pouch.side ? '沿侧边对折，上下及另一侧热封。' : model.pouch.gusset?'底部沿三道折线折成 W 形，背膜图稿需倒置。':model.pouch.joined
              ? '沿底部压痕对折，背膜图稿需倒置。'
              : `前后膜间距 ${B.fmt(model.pouch.gap)} mm，易撕口填 0 可关闭。`;
          $('precision').textContent = model.rig?'分步预演 · 复杂折片可能干涉，请打样':model.flatPlate&&model.plate.rig?'等比缩放可折叠':model.flatPlate ? '展开材质 · 未配置折叠' : model.kit
            ? ['','单片托盘','双片装配','三片装配'][model.kit.sheets.length] + ' · 结构示意'
            : model.pouch
              ? '充盈度仅影响成型预览'
              : model.product ? "参考尺寸 · 生产前请打样" : model.panels || model.wrap
                ? '制造尺寸 · 生产前请打样'
                : session.params.slian === 5 && session.params.zxhxin % 2
                  ? '单联展开 · 仅半箱'
                  : session.params.slian === 1
                    ? '设计预览 · 生产前请打样'
                    : '特殊结构折叠为近似预览';
          const tc = $('thumb').getContext('2d'),
            x = model.xs[0],
            y = model.ys[0],
            u = model.atlas.width / model.w,
            v = model.atlas.height / model.h;
          tc.drawImage(model.atlas, x * u, y * v, (model.xs[1] - x) * u, (model.ys[1] - y) * v, 0, 0, 96, 96);
        } catch (e) {
          if(session.model!==previous)console.error(e);
          session.model=previous;
          session.problem = e.message || '无法生成刀模，请检查当前参数。';
        }
      app.validation.updateWarnings();
      if (session.problem) {
        $('sheetNotes').hidden=$('sheetMeta').hidden=true;
        $('flatHeading').hidden=false;
        $('metrics').textContent = session.held ?
          '上次展开尺寸  '+B.fmt(previous.w)+' × '+B.fmt(previous.h)+' mm' : '等待有效尺寸';
        if(!session.held)$('dieIcon').replaceChildren();
        else if(!$('dieIcon').firstElementChild)$('dieIcon').innerHTML=app.library.thumbnail(previous);
        $('netHint').hidden = true;
      } else $('netHint').hidden = session.params.slian < 6;
      if (session.problem || !session.model?.ready || session.model.flatPlate) app.playback.stop();
      app.sync.queueDie();
    }
    app.fields.updateInspection();
    const { model } = session;
    for (const id of ['plan', 'model']) {
      const cn = $(id),
        { width: W, height: H } = cn.getBoundingClientRect();
      if (!W || !H) continue;
      const ratio = Math.min(2, window.devicePixelRatio || 1),
        c = cn.getContext('2d');
      if (cn.width !== Math.round(W * ratio) || cn.height !== Math.round(H * ratio)) {
        cn.width = Math.round(W * ratio);
        cn.height = Math.round(H * ratio);
      }
      c.setTransform(cn.width / W, 0, 0, cn.height / H, 0, 0);
      c.clearRect(0, 0, W, H);
      if (!model || (session.problem && !session.held)) continue;
      if (id === 'plan') app.drawing.flat(c, W, H);
      else if (model.ready) {
        if (view.wide && session.fitKey && (session.fitKey.model !== model || session.fitKey.W !== W || session.fitKey.H !== H)) {
          Object.assign(view, B.fitFrame(model, W, H, view));
          session.fitKey = { model, W, H };
        }
        // An open lid may extend past a body-framed camera. Fit this pose
        // temporarily, without overwriting hand zoom, pan or the saved view.
        let preview=view;
        if(session.held && !view.wide && view.z===1 && !view.x && !view.y &&
          !view.panX && !view.panY && view.position.every(v=>v===0)){
          const frame=B.fitFrame(model,W,H,view,session.progress);
          if(frame.z<1)preview={...view,...frame};
        }
        B.folded(c, model, model.atlas, W, H, preview, session.progress, preview.z, app.fields.mark);
      }
    }
  }
  return {
    refresh,
    schedule,
    paint,
  };
};
