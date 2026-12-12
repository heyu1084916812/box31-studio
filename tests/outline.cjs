require('../panel/engine');require('../panel/paper');require('../panel/contour');const B=Box31;
for(let t=0;t<6;t++){
 const key=B.styleKeys[t];const a=B.options[key].map((name,j)=>{const s=B.sketch({slian:t,[key]:j});const o=B.outline(s);return o.ratio.toFixed(2)+'/'+o.rings.length});console.log(t,a.join(' '));
}
