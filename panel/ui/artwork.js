window.Box31.ui.artwork = function (app) {
  'use strict';
  const { $, B, art, notice, session } = app;
  let targetPart = '';
  function partControls() {
    const group = $('parts');
    group.hidden = session.params.slian !== 8;
    group.replaceChildren();
    if (group.hidden) return;
    for (const part of B.kitParts(session.params.kitStyle)) {
      const patch = art.patches[part],
        row = document.createElement('div'),
        pick = document.createElement('button');
      pick.className = 'text';
      pick.textContent = patch ? part + ' · ' + patch.name : '导入' + part + '图稿';
      pick.title = part + '：按该片展开边界铺满，覆盖整稿对应区域';
      pick.dataset.part = part;
      pick.onclick = () => {
        targetPart = part;
        $('partFile').click();
      };
      row.append(pick);
      if (patch) {
        const clear = document.createElement('button');
        clear.textContent = '移除';
        clear.className = 'text';
        clear.setAttribute('aria-label', '移除' + part + '图稿');
        clear.onclick = () => {
          delete art.patches[part];
          partControls();
          app.render.refresh();
        };
        row.append(clear);
      }
      group.append(row);
    }
  }
  $('partFile').onchange = async (e) => {
    const file = e.target.files[0],
      part = targetPart;
    e.target.value = '';
    if (!file || !part) return;
    if (file.size > 45 * 1024 * 1024) return notice('单片图稿不能大于 45 MB。');
    const id = ++loadingID,
      url = URL.createObjectURL(file);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      if (id !== loadingID || !session.model?.kit?.sheets.some((s) => s.name === part)) return;
      if (!im.naturalWidth || !im.naturalHeight || im.naturalWidth * im.naturalHeight > 8e7) throw Error();
      const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)),
        image = document.createElement('canvas');
      image.width = Math.max(1, Math.round(im.naturalWidth * k));
      image.height = Math.max(1, Math.round(im.naturalHeight * k));
      image.getContext('2d').drawImage(im, 0, 0, image.width, image.height);
      app.sync.unbind();
      art.patches[part] = { image, name: file.name };
      art.enabled = $('enabled').checked = true;
      partControls();
      app.render.refresh();
    } catch (_) {
      notice('单片图稿读取失败，请选择尺寸合适的图片。');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  function showArt(image, name, keepParts = false) {
    if (!keepParts) {
      art.documentId = '';
      art.patches = {};
      partControls();
    }

    Object.assign(art, { image, sample: !image, enabled: true, fit: 'fill', x: 0, y: 0, scale: 100 });
    $('enabled').checked = true;
    $('align').hidden = !image;
    $('choose').hidden = !!image;
    $('artName').textContent = name || '柚子气泡水';
    $('artSize').textContent = image ? `${image.naturalWidth} × ${image.naturalHeight} px` : '内置示例图稿';
    $('fit').value = art.fit;
    $('offset').replaceChildren();
    for (const k of ['scale', 'x', 'y']) app.fields.field('offset', k, null, false, art);
    app.render.refresh();
  }
  let loadingID = 0;
  async function loadURL(url, name) {
    const id = ++loadingID;
    const image = new Image();
    image.src = url;
    await image.decode();
    if (id !== loadingID) return;
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 8e7)
      throw Error('图稿尺寸不合适，请导出较小的 PNG。');
    showArt(image, name);
    notice('已按当前刀模裁切图稿');
  }
  async function openFile(file) {
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) return notice('文件过大，请压缩至 45 MB 以内。');
    app.sync.unbind();
    const u = URL.createObjectURL(file);
    try {
      await loadURL(u, file.name);
    } catch (e) {
      notice('请使用可读取的 PNG、JPG、WebP 或自包含 SVG。');
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  $('load').onclick = $('choose').onclick = $('replace').onclick = () => $('fileInput').click();
  $('fileInput').onchange = (e) => {
    openFile(e.target.files[0]);
    e.target.value = '';
  };
  $('enabled').onchange = (e) => {
    art.enabled = e.target.checked;
    app.render.refresh();
  };
  $('fit').onchange = (e) => {
    art.fit = e.target.value;
    app.render.refresh();
  };
  $('realign').onclick = () => showArt(art.image, $('artName').textContent, true);
  $('restoreArt').onclick = () => {
    app.sync.unbind();
    loadingID++;
    $('toast').hidden = true;
    showArt(null);
  };
  window.addEventListener('paste', (e) => {
    if (e.clipboardData.files.length && !$('projectDialog').open) {
      e.preventDefault();
      openFile(e.clipboardData.files[0]);
    }
  });
  window.ondragover = (e) => {
    e.preventDefault();
    $('droplayer').hidden = false;
  };
  window.ondragleave = (e) => {
    if (!e.relatedTarget) $('droplayer').hidden = true;
  };
  window.ondrop = (e) => {
    e.preventDefault();
    $('droplayer').hidden = true;
    if(!$('projectDialog').open)openFile(e.dataTransfer.files[0]);
  };
  function cancelLoad() { loadingID++; }
  return {
    restore(saved) {
      cancelLoad();
      showArt(saved.image,saved.name);
      Object.assign(art,saved,{documentId:''});
      $('enabled').checked=art.enabled;
      $('fit').value=art.fit;
      $('quality').value=String(art.quality);
      for(const key of ['scale','x','y'])$('opt-'+key).value=art[key];
      partControls();
    },
    partControls,
    showArt,
    cancelLoad,
  };
};
