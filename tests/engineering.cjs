// Exercise the checks with artificial failures. Do not move any local data packs.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { plan } = require('../scripts/check.cjs');
const { budget, ledger, links } = require('../scripts/check-docs.cjs');

const core = {core:85,plates:0,rigs:0};
const sheets = {...core,plates:144};
const complete = {...sheets,rigs:121};
function jobs(mode,counts) { return plan(mode,counts).jobs.map(j=>j[0]); }
for (const data of [core,sheets,{...complete,plates:143},{...complete,rigs:120}])
  assert.throws(()=>plan('--full',data),/完整验收/);
assert.throws(()=>plan('--geometry',{...core,core:84}),/内置刀模/);
assert.equal(plan(undefined,core).skips.length,2);
assert.equal(plan(undefined,sheets).skips.length,1);
assert.equal(plan('--full',complete).skips.length,0);
assert(!jobs(undefined,core).includes('formed'));
assert(jobs(undefined,sheets).includes('formed'));
assert(!jobs(undefined,sheets).includes('rig-contact'));
assert.deepEqual(jobs('--package',complete),['docs','package','installer']);
assert.deepEqual(plan('--package',complete).jobs.at(-1),['installer','scripts/build-installer.py','--check']);
assert.deepEqual(jobs('--docs'),['docs']);
const all = plan('--full',complete).jobs;
const testFiles = fs.readdirSync(path.join(__dirname)).filter(name=>name.endsWith('.cjs')).sort();
assert.deepEqual(all.filter(j=>j[1].startsWith('tests/')).map(j=>path.basename(j[1])).sort(),testFiles);
assert(all.every(j=>!j[1].endsWith('.ps1')));
const panel = plan('--panel',complete).jobs;
assert.equal(panel[1][0],'build');
assert(panel.slice(2,-1).every(j=>j[2]==='盒型工作台.html'));
assert.equal(panel.at(-1)[2],'--check');

const active = '| 编号 | 状态 | 现状 | 依据 |\n| QA-003 | 待执行 | 操作 | 依据 |';
const records = new Map([['LEDGER.md',active],['ledger/batch-2026-12.md','## QA-002 验收']]);
assert.equal(ledger(records).closed,1);
assert.throws(()=>ledger(new Map([['LEDGER.md','缺表头']])),/表头/);
assert.throws(()=>ledger(new Map([...records,['LEDGER.md',active.replace('003','002')]])),/重复/);
assert.throws(()=>ledger(new Map([['LEDGER.md',active.replace('待执行','已完成')]])),/结项/);
assert.throws(()=>budget(new Map([['AGENTS.md',('试'.repeat(100)+'\n').repeat(30)]])),/超出阅读预算/);
assert.throws(()=>budget(new Map([['AGENTS.md','x'.repeat(361)]])),/超出阅读预算/);
assert.throws(()=>links(new Map([['docs/README.md','[丢失](missing-test-page.md)']])),/链接失效/);
assert.throws(()=>links(new Map([['docs/new.md','未登记']])),/索引中缺少/);
console.log('Check selection, data coverage, documentation and ledger guardrails OK');
execFileSync('python',['tests/package-check.py'],{stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}});
