window.Box31.ui.updates = function (app) {
  'use strict';
  const { $, host, library, notice } = app;
  const cep = window.__adobe_cep__, api = window.cep;
  if (!host.active || !cep?.getSystemPath || !api?.fs?.stat || !api?.process?.createProcess) return;
  let root;
  try {
    const roaming = decodeURIComponent(cep.getSystemPath('userData')).replace(/^file:\/\/\/?/i,'').replace(/\\/g,'/').replace(/\/$/,'');
    if (!/^[a-z]:\//i.test(roaming)) return;
    root = roaming + '/Box31/Updates/';
    if (api.fs.stat(root+'Box31.exe').err || !api.fs.stat(root+'paused').err) return;
  } catch { return; }

  const button = $('checkUpdate'), message = $('updateMessage');
  $('updateInfo').hidden = false;
  message.style.overflowWrap = 'anywhere';
  function read(name) {
    const result = api.fs.readFile(root+name,'UTF8');
    if (result.err) throw Error('更新信息不可用');
    return JSON.parse(result.data);
  }
  const version = document.title.split(' · ').pop();
  let seen = '';
  function check() {
    let previous = '';
    try { previous = read('status.json').id; } catch { /* First launch. */ }
    button.disabled = true;
    message.textContent = '正在检查 GitHub 更新…';
    let attempts = 0;
    const finish = text => { message.textContent = text; button.disabled = false; };
    function poll() {
      try {
        const s = read('status.json');
        if (s.id && (s.id !== previous || s.state === 'ready' && s.from === version)) {
          const notes = s.notes ? ' · '+s.notes : '';
          if (s.state === 'current') return finish('当前已是最新版本。');
          if (s.state === 'unpublished') return finish('GitHub 暂无可获取的公开版本，当前版本可继续使用。');
          if (s.state === 'installed') return finish('已更新至 '+s.version+'，重新打开后生效。');
          if (s.state === 'offline') return finish('暂时无法连接更新源，可继续离线使用。');
          if (s.state === 'error') return finish('更新未完成，请稍后重试或检查安装目录。');
          if (s.state === 'downloading') message.textContent = '正在下载 '+s.version+notes;
          if (s.state === 'ready' && s.from === version) {
            if (s.catalog) library.queueCatalog(() => {
              const data = read('catalog.json');
              if (data.version !== s.version) throw Error('刀模版本不一致');
              return data;
            });
            const text = s.version+' 已下载，退出 Illustrator 后自动更新。';
            if (seen !== s.version) notice(text);
            seen = s.version;
            return finish(text+notes);
          }
        }
      } catch { /* A missing status must not block startup. */ }
      if (++attempts < 120) setTimeout(poll, 750);
      else finish('暂时没有更新结果，可稍后再试。');
    }
    try {
      const result = api.process.createProcess((root+'Box31.exe').replace(/\//g,'\\'),'--panel');
      if (!result.err) return setTimeout(poll, 500);
    } catch { /* Show the failure only in the guide. */ }
    finish('更新程序未能启动，可使用安装包修复。');
  }
  button.onclick = check;
  setTimeout(check, 900);
};
