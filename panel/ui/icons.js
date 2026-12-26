window.Box31.ui.icons = function (app) {
  'use strict';
  const { all } = app;
  const icons = {
    star: 'm12 2 3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1z',
    folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
    back: 'M10 5 3 12l7 7M3 12h18',
    search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6',
    sliders: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12',
    redo: 'm15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12',
    import: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    download: 'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
    split: 'M3 4h18v16H3zM12 4v16',
    flat: 'M3 8h18v8H3zM8 3h8v18H8z',
    cube: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
    down: 'm6 9 6 6 6-6',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    reset: 'M4 10a8.2 8.2 0 1 1 .6 6M4 4v6h6',
    rotate: 'M4 11c-6 5 2 9 8 9s14-4 8-9M8 16l4 4-4 3M12 2v11m-4-7 4-4 4 4',
    ruler: 'm3 15 12-12 6 6L9 21zM7 11l2.5 2.5M10 8l2 2m1-5 2.5 2.5',
    layers: 'm3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5',
    fit: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 8h8v8H8z',
    expand: 'M14 3h7v7m0-7-8 8M3 14v7h7m-7 0 8-8',
    image: 'M3 4h18v16H3zM3 16l6-6 7 7 3-3 2 2M15 8h1',
    capture: 'M8 3H3v5M3 16v5h5m8 0h5v-5m0-8V3h-5M7 7h10v10H7z',
    orbit:
      'M22 12c0 3-5 5-10 5S2 15 2 12s5-5 10-5 10 2 10 5ZM12 2c3 0 5 5 5 10s-2 10-5 10-5-5-5-10S9 2 12 2Z',
    play: 'M7 4v16l13-8z',
    pause: 'M6 4h4v16H6zM15 4h4v16h-4z',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 2.8m0 3v.1',
    close: 'M6 6l12 12M6 18 18 6',
  };
  function icon(el, id) {
    const prev = el.querySelector(':scope > svg');
    if (prev) prev.remove();
    if (!el.textContent.trim() && el.title) el.setAttribute('aria-label', el.title);
    const size = id === 'down' ? 14 : 16;
    el.insertAdjacentHTML(
      'afterbegin',
      `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play', 'pause'].includes(id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[id]}"/></svg>`,
    );
  }
  all('[data-icon]').forEach((el) => icon(el, el.dataset.icon));
  return {
    icon,
  };
};
