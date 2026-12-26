(function () {
  'use strict';
  const cep = window.__adobe_cep__,
    fs = window.cep && window.cep.fs;
  function call(method, ...args) {
    return new Promise((resolve, reject) => {
      const script = 'Box31Host.' + method + '(' + args.map((v) => JSON.stringify(v)).join(',') + ')';
      cep.evalScript(script, (reply) => {
        if (typeof reply === 'string' && reply.startsWith('OK:')) resolve(reply.slice(3));
        else
          reject(Error((reply || '').replace(/^ERROR:/, '') || '无法连接 Illustrator，请重新打开扩展。'));
      });
    });
  }
  async function capture(mode, m, action = '', token = '', box = null, source = '') {
    if (!fs) throw Error('当前环境不支持读取 AI 截图。');
    const reply = await call('capture', mode, m.w, m.h, action, token, box, Box31.registration(m), {source});
    const [id, name, match, path] = reply.split('|');
    if (!id || !path || (source && id !== source)) throw Error('图稿来源未确认，请重新打开扩展并取图。');
    if (!/(?:^|[\\/])box31_\d+_\d+\.png$/i.test(path)) throw Error('截取文件名无效。');
    try {
      const f = fs.readFile(path, 'Base64');
      if (f.err || !f.data) throw Error('读取 AI 图稿失败');
      return {url:'data:image/png;base64,' + f.data, id, name:decodeURIComponent(name), verified:match==='verified'};
    } finally {
      fs.deleteFile(path);
    }
  }
  function create(m, options, id='') {
    return call('create', window.Box31.drawing(m, options),...(id?[id]:[]));
  }
  async function save(data, name) {
    const png = name.endsWith('.png');
    if (cep) {
      const path = await call('destination', name);
      if (!path) return false;
      if (!fs || fs.writeFile(path, png ? data.split(',')[1] : data, png ? 'Base64' : 'UTF8').err)
        throw Error('未能保存，请检查目录写入权限。');
      return true;
    }
    const link = document.createElement('a');
    const type = name.endsWith('.json') ? 'application/json' : 'image/svg+xml;charset=utf-8';
    link.href = png ? data : URL.createObjectURL(new Blob([data], { type }));
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    if (!png) setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    return true;
  }
  function referenceData(rig=false) {
    const embedded = document.getElementById(rig?'rigData':'referenceData')?.textContent;
    if (embedded) return embedded;
    if (!fs || !cep?.getSystemPath) return '';
    const dir = decodeURI(cep.getSystemPath('extension')).replace(/^file:\/\/\/?/i, '');
    const pack = fs.readFile(dir + (rig?'/rigs.json':'/refs.json'), 'UTF8');
    return pack.err ? '' : pack.data;
  }
  async function readWindows(m, source = '') {
    const registration = Box31.registration(m);
    const paths = JSON.parse(await call('readWindows', m.w, m.h, registration, source));
    return { registration, paths };
  }
  function panelTheme() {
    // Some CEP runtimes do not expose the application skin.
    try {
      const env = cep?.getHostEnvironment?.();
      const rgb = (typeof env === 'string' ? JSON.parse(env) : env)?.appSkinInfo?.panelBackgroundColor?.color;
      if (rgb && [rgb.red,rgb.green,rgb.blue].every(n=>Number.isFinite(n) && n>=0 && n<=255))
        return .2126*rgb.red + .7152*rgb.green + .0722*rgb.blue < 140 ? 'dark' : 'light';
    } catch { /* Fall back to the system appearance. */ }
    return null;
  }
  function onThemeChange(listener) {
    try { cep?.addEventListener?.('com.adobe.csxs.events.ThemeColorChanged',listener); }
    catch { /* Initial skin and manual selection are still available. */ }
  }
  window.BoxHost = { referenceData, readWindows, active: !!cep, capture, create, save, panelTheme, onThemeChange,
    update: (data,id)=>call('update',data,id), release:id=>call('release',id), unlink: () => call('unlink') };
})();
