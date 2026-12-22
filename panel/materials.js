// Stock specifications are local design presets, not a mill specification.
// A thickness lives only in its native die field. The stock/finish identity
// lives alongside it so families sharing a field also share the user's choice.
(function (B) {
  'use strict';
  const white = [255, 255, 255],
    ivory = [239, 235, 222],
    kraft = [192, 148, 96],
    liner = [166, 128, 85];
  const stocks = {};
  function define(id, name, gauge, face, back, sheen = 0.045) {
    stocks[id] = { id, name, gauge, face, back, sheen };
  }
  define('white', '白卡纸 · 350 g/m²', 0.5, white, ivory);
  define('light', '白卡纸 · 250 g/m²', 0.35, white, [245, 242, 231]);
  define('coated', '铜版卡 · 300 g/m²', 0.4, [254, 254, 255], [250, 248, 244], 0.15);
  define('kraft', '牛皮卡 · 350 g/m²', 0.5, kraft, liner, 0.02);
  define('paperE', '白面微坑 · E 瓦', 1.5, [252, 250, 244], liner);
  define('e', '牛皮瓦楞 · E 瓦', 1.5, kraft, liner, 0.02);
  define('whiteE', '白面瓦楞 · E 瓦', 2, [248, 245, 237], liner);
  define('b', '牛皮瓦楞 · B 瓦', 2.5, kraft, liner, 0.02);
  define('whiteB', '白面瓦楞 · B 瓦', 2.5, white, liner);
  define('c', '牛皮瓦楞 · C 瓦', 3.5, kraft, liner, 0.02);
  define('a', '牛皮瓦楞 · A 瓦', 4.5, kraft, liner, 0.02);
  define('be', '双瓦楞 · BE 瓦', 4.5, [212, 177, 126], liner, 0.02);
  define('bc', '双瓦楞 · BC 瓦', 6.5, [207, 171, 117], liner, 0.02);
  define('ab', '双瓦楞 · AB 瓦', 7.5, [207, 171, 117], liner, 0.02);
  define('pe', '复合膜 · 70 μm', 0.07, white, [240, 241, 244], 0.2);
  define('al', '铝箔膜 · 100 μm', 0.1, [238, 242, 248], [184, 190, 199], 0.28);
  define('heavy', '加厚铝箔膜 · 120 μm', 0.12, [229, 233, 240], [174, 181, 190], 0.24);
  define('grey', '裱纸灰板 · 1.5 mm', 1.5, [248, 244, 236], [169, 166, 157], 0.03);
  define('rigid', '裱纸灰板 · 2 mm', 2, [248, 244, 236], [161, 158, 149], 0.03);
  define('cotton', '棉纹纸 · 300 g/m²', 0.47, [250, 246, 236], [244, 240, 231], 0.025);
  define('pearl', '珠光卡 · 320 g/m²', 0.45, [248, 244, 242], ivory, 0.29);
  define('silver', '镭银卡 · 350 g/m²', 0.5, [218, 225, 233], ivory, 0.44);
  define('champagne', '香槟金卡 · 350 g/m²', 0.5, [249, 219, 163], ivory, 0.43);
  define('satin', '柔触哑膜 · 90 μm', 0.09, [248, 245, 241], ivory, 0.09);
  define('pet', '高亮 PET 复合膜 · 85 μm', 0.085, white, [231, 236, 239], 0.39);
  define('mirror', '镜面银膜 · 110 μm', 0.11, [215, 220, 229], [175, 178, 185], 0.58);
  define('bagKraft', '牛皮纸复合膜 · 140 μm', 0.14, kraft, ivory, 0.035);
  const cards = ['white', 'light', 'coated', 'kraft', 'cotton', 'pearl', 'silver', 'champagne'];
  const boards = ['whiteE', 'e', 'whiteB', 'b', 'c', 'a', 'be', 'bc', 'ab'];
  const groups = {
    zzhd1: boards,
    zzhd2: [...cards, 'paperE'],
    board: ['whiteB', ...boards.filter((k) => k !== 'whiteB')],
    filmGauge: ['al', 'pe', 'heavy', 'mirror', 'pet', 'satin', 'bagKraft'],
    kitGauge: [...cards, 'grey', 'rigid'],
  };
  B.gaugeRange = {
    zzhd1: [0.05, 9],
    zzhd2: [0.05, 4],
    board: [1, 9],
    filmGauge: [0.03, 0.5],
    kitGauge: [0.1, 4],
  };
  const keys = [
    'zzhd1',
    'zzhd2',
    'zzhd2',
    'zzhd2',
    'zzhd2',
    'zzhd1',
    'board',
    'filmGauge',
    'kitGauge',
    'zzhd2',
    'filmGauge',
    'zzhd2',
  ];
  for (const [key, ids] of Object.entries(groups)) {
    B.defaults[key + 'Stock'] = ids[0];
    B.defaults[key + 'Finish'] = 'natural';
    B.defaults[key + 'Grain'] = 'vertical';
  }
  // A deliberately simple, opt-in size rule. No payload, strength or load claims.
  function recommended(p, key) {
    const span = Math.max(...B.dimensionKeys(p.slian, p).map((k) => p[k]));
    if (key === 'filmGauge') return span <= 150 ? 'pe' : span <= 300 ? 'al' : 'heavy';
    if (key === 'kitGauge') return span <= 200 ? 'white' : span <= 350 ? 'grey' : 'rigid';
    if (key === 'zzhd2') return span <= 110 ? 'light' : 'white';
    return span <= 220 ? 'whiteE' : span <= 450 ? 'whiteB' : span <= 700 ? 'c' : 'bc';
  }
  const stockKey=p=>keys[p.slian] || B.families[p.slian].gauge;
  function stockOf(p) {
    const key = stockKey(p),
      ids = groups[key],
      selected = p[key + 'Stock'] || ids[0],
      finish = p[key + 'Finish'] || 'natural';
    const stock = stocks[selected === 'auto' ? recommended(p, key) : selected];
    if (!stock || !ids.includes(stock.id)) throw Error('该材质不适用于当前结构。');
    // A tiny, UV-anchored rib signal replaces a second large texture. These
    // illustrative pitches are not flute tooling specifications.
    const flute = boards.includes(stock.id) || stock.id === 'paperE';
    const pitch = flute ? Math.max(3.5, Math.min(9, stock.gauge * 2.2)) : 0;
    const grain = p[key + 'Grain'] || 'vertical';
    return {
      ...stock,
      key,
      fiber:
        stock.id === 'cotton'
          ? 0.195
          : stock.id === 'bagKraft' || stock.id === 'kraft'
            ? 0.15
            : flute ? 0.09 : key === 'filmGauge' ? 0.02
            : ['silver','champagne','coated','pearl'].includes(stock.id) ? 0.04 : 0.078,
      metal: ['al', 'heavy', 'mirror', 'silver', 'champagne'].includes(stock.id),
      selected,
      finish,
      flute,
      pitch,
      grain,
      choices: ids.map((id) => stocks[id]),
      custom: stock.gauge !== p[key],
      sheen: finish === 'matte' ? 0.008 : finish === 'gloss' ? 0.32 : stock.sheen,
    };
  }
  function syncStock(p) {
    const key = stockKey(p);
    if (p[key + 'Stock'] === 'auto') p[key] = stockOf(p).gauge;
    return p;
  }
  function fitStock(p) {
    syncStock(p);
    // A thick left-hinged hanger has an open boundary in the original V3.1
    // calculation. Use its corresponding right-hinged layout, never patch cuts.
    if (p.slian === 2 && [3, 4].includes(p.hegk3) && p.zzhd2 >= 0.8)
      p.kdhxin = { 0: 3, 1: 2, 4: 5 }[p.kdhxin] ?? p.kdhxin;
    return p;
  }
  function chooseStock(p, id) {
    const key = stockKey(p),
      next = { ...p, [key + 'Stock']: id };
    next[key] = stockOf(next).gauge;
    return fitStock(next);
  }
  function changeValue(p, key, value) {
    const gauge = stockKey(p);
    if (key === gauge && p[gauge + 'Stock'] === 'auto') p[gauge + 'Stock'] = stockOf(p).id;
    p[key] = value;
    if (B.families[p.slian].plates) B.resizePlate(p,key);
    return fitStock(p);
  }
  function dieChanged(a, b) {
    return Object.keys(a).some(
      (k) => !/(Stock|Finish|Grain)$/.test(k) && !['windowFilm', 'fillLevel'].includes(k) && a[k] !== b[k],
    );
  }
  // Specular response rotates with each folded face. This affects rendering only,
  // never the flat artwork, crop masks or engineering paths.
  function surface(stock, frame) {
    const { grain, pitch } = stock;
    const k = pitch ? (2 * Math.PI) / pitch : 0;
    const strength = k ? 0.043 * (frame.texture ?? 1) * Math.min(1, Math.max(0, (frame.s * pitch - 1.8) / 2)) : 0;
    return [grain === 'vertical' ? k : 0, grain === 'horizontal' ? k : 0, strength];
  }
  function sheen(stock, f, frame, side) {
    if (!stock) return 0;
    const h = f.n.reduce(
      (s, n, i) => s + n * frame.half[i],
      0,
    );
    return (
      Math.pow(Math.max(0, Math.min(1, side < 0 ? -h : h)), (stock.sheen > 0.15 ? 18 : 7)/(frame.spread||1)) *
      stock.sheen *
      (side < 0 ? 0.4 : 1)
    );
  }
  Object.assign(B, { stockOf, syncStock, fitStock, chooseStock, changeValue, dieChanged, sheen, surface });
})(globalThis.Box31);
