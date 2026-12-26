"""Exercise the real build and verification commands on a disposable miniature panel."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile


def run(*args, expected=None):
    result = subprocess.run([sys.executable, 'scripts/package.py', *args], cwd=root,
                            capture_output=True, encoding='utf8')
    if expected is None:
        result.check_returncode()
    elif not result.returncode or expected not in result.stderr:
        raise AssertionError(f'Expected failure {expected!r}, got {result.stderr}')


with tempfile.TemporaryDirectory(prefix='box31-check-') as directory:
    root = Path(directory)
    panel = root / 'panel'
    for folder in (root / 'scripts', panel / 'host', panel / 'CSXS'):
        folder.mkdir(parents=True)
    shutil.copyfile(Path(__file__).resolve().parents[1] / 'scripts/package.py', root / 'scripts/package.py')
    (root / '使用说明.md').write_text('# 盒型工作台 1.0.0 · 使用说明', encoding='utf8')
    (root / '安装到Illustrator.cmd').touch()
    (panel / 'CSXS/manifest.xml').write_text(
        '<ExtensionManifest ExtensionBundleVersion="1.0.0"><ExtensionList>'
        '<Extension Version="1.0.0"/></ExtensionList></ExtensionManifest>', encoding='utf8')
    (panel / 'index.html').write_text(
        '<title>盒型工作台 · 1.0.0</title><span>工作台 1.0.0</span>'
        '<meta content="default-src \'self\';"><script src="app.js"></script>'
        '<script id="referenceData"></script><script id="rigData"></script>', encoding='utf8')
    (panel / 'app.js').write_text('void 0', encoding='utf8')
    (panel / 'host/box.jsx').touch()
    for name in ('sample.box31.json', 'sample.ai', 'scratch.png', 'temp.log', 'copy.jsx'):
        (panel / name).touch()
    run()
    run('--check')
    bundle = next(root.glob('*.zip'))
    with zipfile.ZipFile(bundle) as z:
        assert len(z.namelist()) == 7 and not any(s.startswith('panel/sample') for s in z.namelist())
    with zipfile.ZipFile(bundle, 'a') as z:
        z.writestr('extra.txt', 'unexpected')
    before = bundle.read_bytes()
    run('--check', expected='unexpected ZIP entries')
    assert before == bundle.read_bytes()
    run()
    (panel / 'host/box.jsx').write_text('changed', encoding='utf8')
    run('--check', expected='ZIP content differs')
    (panel / 'app.js').write_text('void 1', encoding='utf8')
    run('--check', expected='Stale standalone HTML')
    (root / '使用说明.md').write_text('# 盒型工作台 2.0.0 · 使用说明', encoding='utf8')
    run('--check', expected='Manual version differs')
    print('ZIP allowlist, read-only verification, content and version mismatch checks OK')
