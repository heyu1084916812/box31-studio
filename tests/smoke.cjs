require('node:fs').mkdirSync('tests/results', { recursive: true });
require('../panel/engine');require('../panel/paper');const B=Box31;
const fs=require('fs');let bad=0,ok=0,report=[];
for(let t=0;t<6;t++){
 const key=B.styleKeys[t];for(let j=0;j<B.options[key].length;j++){
 try{const s=B.sketch({slian:t,[key]:j});if(j===0){console.log(t,s.dims,s.list.length,s.w.toFixed(1),s.h.toFixed(1),s.xs.map(B.fmt),s.ys.map(B.fmt));fs.writeFileSync('tests/results/'+t+'.svg',B.svg(s))}report.push([B.options.slian[t],B.options[key][j],s.list.length,B.fmt(s.w),B.fmt(s.h)]);ok++}
 catch(e){console.log(t,j,String(e),e.stack.split('\n')[1]);bad++}
 }}
console.log({ok,bad});fs.writeFileSync('tests/results/geometry-check.json',JSON.stringify(report,null,2));process.exitCode=bad?1:0;
