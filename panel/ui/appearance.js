// Preferences belong to this installation. They never travel with artwork.
window.Box31.ui.appearance = function (app) {
  'use strict';
  const { $, all, host, sidebar } = app;
  const root = document.documentElement, dialog = $('appearanceDialog');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const settings = { browsing:'continuous', theme:'auto' };
  function applyTheme() {
    const skin = host.panelTheme();
    const theme = settings.theme === 'auto' ? skin || (system.matches ? 'dark' : 'light') : settings.theme;
    $('themeHint').textContent = settings.theme === 'auto'
      ? '跟随' + (skin ? ' Illustrator' : '系统') + '，当前为' + (theme === 'dark' ? '深色' : '浅色') + '。'
      : '仅调整工作台显示，导出颜色保持不变。';
    if (root.dataset.theme === theme) return;
    const initial = !root.dataset.theme;
    root.dataset.theme = theme;
    if (!initial) app.render.schedule();
  }
  function applyBrowsing() {
    const section = settings.browsing === 'section';
    sidebar.setSectionMode(section);
    $('browsingHint').textContent = section
      ? '只看当前分区，点分区栏切换。查找参数时自动跳转。'
      : '上下滚动查看全部设置，点分区栏快速定位。';
  }
  for (const key of Object.keys(settings)) {
    const options = all('#appearanceDialog input[name="'+key+'"]');
    const store = 'box31.'+key+'.v1';
    try {
      const saved = localStorage.getItem(store);
      if (options.some(o=>o.value===saved)) settings[key] = saved;
    } catch { $('appearanceWarning').hidden = false; }
    for (const input of options) {
      input.checked = input.value === settings[key];
      input.onchange = () => {
        settings[key] = input.value;
        if (key === 'theme') applyTheme();
        else applyBrowsing();
        try { localStorage.setItem(store,input.value); }
        catch { $('appearanceWarning').hidden = false; }
      };
    }
  }
  applyTheme();
  applyBrowsing();
  system.addEventListener('change',applyTheme);
  host.onThemeChange(applyTheme);
  $('appearance').onclick = () => { applyTheme(); dialog.showModal(); };
  $('closeAppearance').onclick = () => dialog.close();
};
