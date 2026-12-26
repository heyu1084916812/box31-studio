// Run from any directory. The desktop app is never launched by this command.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const html = '盒型工作台.html';
const modes = ['--docs', '--geometry', '--panel', '--package', '--full'];
const usage = 'node scripts/check.cjs [--docs | --geometry | --panel | --package | --full]';

function coverage() {
  for (const name of ['engine','paper','catalog','materials','assembly','contour',
    'drafting','surfaces','fold','plates','rigs']) require('../panel/'+name);
  const B = globalThis.Box31;
  const core = B.families.flatMap(f=>f.styles).length;
  const read = file => {
    const source = path.join(root,'panel',file);
    return fs.existsSync(source) ? JSON.parse(fs.readFileSync(source,'utf8')) : undefined;
  };
  const sheets = read('refs.json'), pack = read('rigs.json');
  if (sheets !== undefined && (!Array.isArray(sheets) || !sheets.length))
    throw Error('refs.json 存在但没有可用的刀模列表');
  if (pack !== undefined &&
      (!pack || typeof pack !== 'object' || Array.isArray(pack) || !Object.keys(pack).length))
    throw Error('rigs.json 存在但没有可用的动作数据');
  if (pack && !sheets) throw Error('rigs.json 缺少配套的 refs.json');
  const styles = sheets ? B.installPlates(sheets.map(B.referenceSheet),pack || {}).flatMap(f=>f.styles) : [];
  const rigs = styles.filter(s=>s.spec.rig).length;
  if (pack && rigs !== Object.keys(pack).length) throw Error('动作数据与实际加载的刀模不匹配');
  return { core, plates:styles.length, rigs };
}

function plan(mode, counts) {
  const all = !mode || mode==='--full';
  const jobs = [['docs','scripts/check-docs.cjs']];
  const skips = [];
  if (mode==='--docs') return {jobs,skips};
  const { core, plates, rigs } = counts;
  if (core < 85) throw Error('内置刀模少于 85 款');
  if (mode==='--full' && (plates < 144 || rigs < 121))
    throw Error('完整验收至少需要 144 款扩展刀模和 121 份匹配的动作数据。请核对 refs.json 和 rigs.json');
  if (!plates) skips.push('无 refs.json，跳过扩展刀模相关用例');
  if (!rigs) skips.push('无 rigs.json，跳过扩展折叠动作与接触检查');
  const test = (name,...args) => jobs.push([name,'tests/'+name+'.cjs',...args]);
  if (all) test('engineering');
  if (all || mode==='--geometry') {
    // smoke and verify write the same report. Keep the detailed result last.
    for (const name of ['smoke','outline','verify','locking','motion','contact','catalog','materials','drafting','layers'])
      test(name);
    if (plates) test('formed');
    if (rigs) {
      test('rigs');
      test('rig-contact');
    }
  }
  if (all || mode==='--panel') {
    jobs.push(['build','scripts/package.py']);
    for (const name of ['library','browser','interaction','products','projects','appearance','updates']) test(name,html);
  }
  if (all || mode==='--panel' || mode==='--package')
    jobs.push(['package','scripts/package.py','--check']);
  if (all || mode==='--package')
    jobs.push(['installer','scripts/build-installer.py','--check']);
  return {jobs,skips};
}

function run(args) {
  const [mode] = args;
  if (args.length===1 && mode==='--help') return console.log(usage);
  if (args.length>1 || (mode && !modes.includes(mode))) throw Error(usage);
  const counts = mode==='--docs' ? null : coverage();
  if (counts) console.log('刀模覆盖范围  内置 %d · 扩展 %d · 匹配动作 %d',counts.core,counts.plates,counts.rigs);
  const {jobs,skips} = plan(mode,counts);
  for (const item of skips) console.log('[跳过] '+item);
  let passed = 0;
  for (const [name,script,...params] of jobs) {
    const python = script.endsWith('.py');
    const cmd = python ? 'python' : process.execPath;
    const start = Date.now();
    console.log('\n[%d/%d] %s %s',passed+1,jobs.length,python?'python':'node',[script,...params].join(' '));
    const result = spawnSync(cmd,[script,...params],{
      cwd:root, stdio:'inherit', windowsHide:true,
      env:python ? {...process.env,PYTHONUTF8:'1'} : process.env
    });
    if (result.status!==0 || result.error)
      throw Error(name+' 失败，'+(result.error?.message || result.signal || '退出码 '+result.status)+
        '。已通过 '+passed+' 项，未执行 '+(jobs.length-passed-1)+' 项');
    passed++;
    console.log('[通过] %s  %s 秒',name,((Date.now()-start)/1000).toFixed(1));
  }
  console.log('\n%s  通过 %d 项，跳过 %d 类。',mode || '可用范围',passed,skips.length);
  if (skips.length) console.log('仅覆盖当前数据，不能作为完整验收。');
}

if (require.main===module) {
  try { run(process.argv.slice(2)); }
  catch (error) { console.error('[失败]',error.message); process.exitCode=1; }
  finally { console.log('[未执行] Illustrator 实机验收，见 LEDGER.md。'); }
}
module.exports = { plan };
