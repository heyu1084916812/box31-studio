"""Exercise the real build and verification commands on a disposable miniature panel."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import warnings
import zipfile


def run(*args, expected=None, script='package.py'):
    result = subprocess.run([sys.executable, 'scripts/' + script, *args], cwd=root,
                            capture_output=True, encoding='utf8')
    if expected is None:
        assert result.returncode == 0, result.stderr
    elif not result.returncode or expected not in result.stderr:
        raise AssertionError(f'Expected failure {expected!r}, got {result.stderr}')


def installer(*args, expected=None):
    run(*args, expected=expected, script='build-installer.py')


with tempfile.TemporaryDirectory(prefix='盒型 安装检查 ') as directory:
    root = Path(directory)
    panel = root / 'panel'
    for folder in (root / 'scripts', panel / 'host', panel / 'CSXS'):
        folder.mkdir(parents=True)
    for script in ['package.py', 'build-installer.py']:
        shutil.copyfile(Path(__file__).resolve().parents[1] / 'scripts' / script, root / 'scripts' / script)
    (root / '使用说明.md').write_text('# 盒型工作台 1.0.0 · 使用说明', encoding='utf8')
    (root / '安装到Illustrator.cmd').touch()
    manifest = panel / 'CSXS/manifest.xml'
    xml = ('<ExtensionManifest ExtensionBundleId="local.box31.studio" ExtensionBundleVersion="1.0.0">'
           '<ExtensionList><Extension Id="local.box31.studio.panel" Version="1.0.0"/></ExtensionList>'
           '<ExecutionEnvironment><HostList><Host Name="ILST" Version="[28.0,99.9]"/></HostList></ExecutionEnvironment>'
           '<DispatchInfoList><Extension Id="local.box31.studio.panel"><DispatchInfo><Resources>'
           '<MainPath>./index.html</MainPath><ScriptPath>./host/box.jsx</ScriptPath>'
           '</Resources></DispatchInfo></Extension></DispatchInfoList></ExtensionManifest>')
    manifest.write_text(xml, encoding='utf8')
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
        source = [(s[6:], z.read(s)) for s in z.namelist() if s.startswith('panel/')]
    installer('--check')
    assert not (root / 'dist').exists()
    assert not (root / 'scripts/__pycache__').exists()
    for orig, changed, error in [
        ('local.box31.studio"', 'another.bundle"', 'Unexpected CEP bundle ID'),
        ('local.box31.studio.panel', 'other.panel', 'Unexpected CEP panel ID'),
        ('./host/box.jsx', '../host/box.jsx', 'Invalid CEP ScriptPath'),
        ('ILST', 'OTHER', 'Missing Illustrator host range'),
    ]:
        manifest.write_text(xml.replace(orig, changed), encoding='utf8')
        run()
        installer('--check', expected=error)
    manifest.write_text(xml, encoding='utf8')
    run()
    # No signing executable or certificate is supplied in this temporary project.
    # A complete-looking archive must not be reported as cryptographically verified.
    fixture = root / '模拟 包.zxp'
    signed = source + [('mimetype', b'application/vnd.adobe.air-ucf-package+zip'),
                       ('META-INF/signatures.xml', b'<mock/>')]
    for entries, error in [
        (signed, 'Adobe'),
        (signed[:-1], 'missing ZXP members'),
        (signed + [('sample.ai', b'art')], 'Unexpected'),
        (signed + [('../escape.js', b'file')], 'Unexpected'),
        (signed + [signed[0]], 'Duplicate ZXP member'),
        ([(s, b'bad' if s == 'app.js' else data) for s, data in signed], 'ZXP content differs: app.js'),
    ]:
        with warnings.catch_warnings(), zipfile.ZipFile(fixture, 'w') as z:
            warnings.filterwarnings('ignore', message='Duplicate name:')
            for name, data in entries:
                z.writestr(name, data)
        installer('--verify-zxp', fixture.name, expected=error)
    assert not (root / 'escape.js').exists() and not (root / 'dist').exists()
    print('CEP identity, entry points, component allowlist and unsigned ZXP rejection OK')
    with zipfile.ZipFile(bundle, 'a') as z:
        z.writestr('extra.txt', 'unexpected')
    before = bundle.read_bytes()
    run('--check', expected='unexpected ZIP entries')
    installer('--check', expected='unexpected ZIP entries')
    assert before == bundle.read_bytes()
    run()
    (panel / 'host/box.jsx').write_text('changed', encoding='utf8')
    run('--check', expected='ZIP content differs')
    installer('--test-zxp', expected='ZIP content differs')
    (panel / 'app.js').write_text('void 1', encoding='utf8')
    run('--check', expected='Stale standalone HTML')
    (root / '使用说明.md').write_text('# 盒型工作台 2.0.0 · 使用说明', encoding='utf8')
    run('--check', expected='Manual version differs')
    print('ZIP allowlist, read-only verification, content and version mismatch checks OK')
