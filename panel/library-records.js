// The built-in style keys and their enum values belong to the drawing engine.
// Plate indices, in contrast, are assigned when the optional pack is loaded.
(function (B) {
  'use strict';
  function plateKey(sheet) {
    // Use the unscaled source including scores, holes and Bézier controls.
    // A change to the paths invalidates the record even if the title is reused.
    const source = JSON.stringify(sheet.list.map(item => [item.type, item.ps]));
    let a = 2166136261, b = 5381;
    for (let i = 0; i < source.length; i++) {
      const c = source.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619);
      b = Math.imul(b, 33) ^ c;
    }
    return ['plate',source.length,a >>> 0,b >>> 0].join(':');
  }

  function variantFields({t,j}) {
    const direction = [null,'schxin','kdhxin','sthxin'][t];
    const fields = direction ? [direction] : [];
    if ((t === 1 && [2,5,6].includes(j)) || (t === 2 && j === 2)) fields.push('csk');
    if (t === 6 && j !== 3) fields.push('seamSide');
    return fields;
  }

  B.libraryIndex = function (styles) {
    const entries = new Map(), keys = new Map();
    for (const style of styles) {
      const base = style.sheet ? plateKey(style.sheet) : 'core:' + B.styleKeys[style.t] + ':' + style.j;
      const fields = variantFields(style);
      const key = p => base + fields.map(k => ':' + k + '=' + p[k]).join('');
      keys.set(style,key);
      // Enumerate only known options. Never apply arbitrary fields from storage.
      let variants = [{}];
      for (const k of fields)
        variants = variants.flatMap(p => B.options[k].map((_,i) => ({...p,[k]:i})));
      for (const options of variants) {
        const id = key(options);
        entries.set(id, entries.has(id) ? null : {style,options});
      }
    }
    return {
      key: (style,p) => keys.get(style)(p),
      get: id => entries.get(id),
    };
  };

  B.libraryLists = function () {
    const lists = {};
    const storageKey = name => 'box31.' + name + '.v1';
    const recentLimit = 12;
    let warning = '';
    const unavailable = '本机存储不可用，改动仅在本次打开期间保留。';
    const unknown = '有旧记录无法识别，请重新选款。';
    for (const name of ['favorites','recent']) {
      lists[name] = [];
      try {
        const raw = localStorage.getItem(storageKey(name));
        if (raw === null) continue;
        const records = JSON.parse(raw);
        if (!Array.isArray(records)) throw new SyntaxError();
        const valid = records.filter(id => typeof id === 'string' && id.length <= 100 &&
          /^(plate:\d+:\d+:\d+|core:\w+:\d+(:\w+=\d+)*)$/.test(id));
        if (valid.length !== records.length) warning = unknown;
        const unique = [...new Set(valid)];
        lists[name] = name === 'recent' ? unique.slice(0,recentLimit) : unique;
      } catch (e) {
        warning = e instanceof SyntaxError ? unknown : unavailable;
      }
    }
    function save(name, ids) {
      lists[name] = ids;
      try { localStorage.setItem(storageKey(name), JSON.stringify(ids)); }
      catch { warning = unavailable; }
    }
    return {
      lists,
      get warning() { return warning; },
      favorite(id, on) {
        const rest = lists.favorites.filter(item => item !== id);
        save('favorites', on ? [id,...rest] : rest);
      },
      used(id) { save('recent',[id,...lists.recent.filter(item => item !== id)].slice(0,recentLimit)); },
      clearRecent() { save('recent',[]); },
    };
  };
})(globalThis.Box31);
