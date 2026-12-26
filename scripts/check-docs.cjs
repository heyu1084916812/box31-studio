'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const ensure = (ok,why) => { if (!ok) throw Error(why); };
const limits = {
  'AGENTS.md': [100,6144], 'PRODUCT.md': [80,4096],
  'LEDGER.md': [100,12288], '.memory/MEMORY.md': [120,12288]
};

function budget(files) {
  let total=0;
  for (const [file,[maxLines,maxBytes]] of Object.entries(limits)) {
    const raw=files.get(file);
    ensure(raw?.trim(),file+' 缺少内容');
    const lines=raw.trimEnd().split('\n'), bytes=Buffer.byteLength(raw);
    ensure(lines.length<=maxLines && bytes<=maxBytes && lines.every(l=>l.length<=360),
      file+' 超出阅读预算，请归档长记录。当前 '+lines.length+' 行，'+bytes+' 字节');
    total+=bytes;
  }
  ensure(total<=25600,'四份接手文档合计超过 25 KiB，请精简');
  return total;
}

function ledger(files) {
  const ids = new Set(), index = ['# 已验收事项索引','',
    '由 `node scripts/check-docs.cjs --write-index` 生成。未完成事项见[当前清单](../LEDGER.md)。',''];
  function register(id,file) {
    ensure(/^[A-Z]+-\d{3,}$/.test(id),file+' 编号无效 '+id);
    ensure(!ids.has(id),'对账编号重复或已归档 '+id);
    ids.add(id);
  }
  const live=files.get('LEDGER.md');
  ensure(/^\| 编号 \| 状态 \|/m.test(live),'LEDGER.md 缺少待办表头');
  let active=0;
  for (const line of live.split('\n')) {
    if (!line.startsWith('|') || /^\| 编号 |^\|[ :-]+\|/.test(line)) continue;
    const cells=line.slice(1,-1).split('|').map(c=>c.trim());
    ensure(!/✅|已完成|已验收/.test(cells[1]),'LEDGER.md 只保留待办，结项请移入 ledger/');
    ensure(line.endsWith('|') && cells.length===4 && cells.every(Boolean) &&
      ['待开发','进行中','待验证','待实机','待执行'].includes(cells[1]),'待办格式或状态错误 '+line);
    register(cells[0],'LEDGER.md');
    active++;
  }
  for (const file of [...files.keys()].filter(f=>f.startsWith('ledger/') && f!=='ledger/README.md').sort()) {
    const entries=files.get(file).split('\n').filter(l=>l.startsWith('## '));
    ensure(entries.length,file+' 缺少结项条目');
    for(const entry of entries) {
      const [,id,title]=entry.match(/^## (\S+) (.+)$/) || [];
      register(id,file);
      index.push('- ['+id+' '+title+']('+path.posix.relative('ledger',file)+')');
    }
  }
  return {active,closed:ids.size-active,index:index.join('\n')+'\n'};
}

function links(files) {
  const indexed=new Set(['docs/README.md','ledger/README.md']);
  for (const [file,raw] of files) {
    for (const [,href] of raw.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(?:https?:|#|mailto:)/.test(href)) continue;
      const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),href.split('#')[0]));
      ensure(!target.startsWith('../') && fs.existsSync(path.join(root,target)),file+' 链接失效 '+href);
      if(file==='docs/README.md' || file==='ledger/README.md')indexed.add(target);
    }
  }
  for (const file of files.keys()) ensure(indexed.has(file),'文档索引中缺少 '+file);
}

function check(write) {
  const files = new Map();
  function collect(dir) {
    for(const item of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) {
      const file=path.posix.join(dir,item.name);
      if(item.isFile() && /\.md$/i.test(file))files.set(file,read(file));
      if(item.isDirectory() && (dir || ['docs','ledger','.memory'].includes(item.name)))collect(file);
    }
  }
  collect('');
  const total=budget(files);
  const {active,closed,index}=ledger(files);
  const file='ledger/README.md';
  ensure(write || files.get(file)===index,'归档索引过期，请运行 node scripts/check-docs.cjs --write-index');
  files.set(file,index);
  links(files);
  if(write) fs.writeFileSync(path.join(root,file),index);
  console.log('文档 %d 份，接手必读 %d / 25600 字节，待办 %d 项，归档 %d 项',files.size,total,active,closed);
}
if (require.main===module) {
  try {
    const args=process.argv.slice(2);
    ensure(!args.length || (args.length===1 && args[0]==='--write-index'),'仅支持 --write-index');
    check(args.length===1);
  } catch(e) { console.error(e.message);process.exitCode=1; }
}
module.exports={budget,ledger,links};
