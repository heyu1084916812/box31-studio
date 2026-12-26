"""Compile and exercise the single-file WPF installer in a disposable directory."""
from pathlib import Path
import hashlib
import base64
import json
import os
import shutil
import subprocess
import zipfile

from package import root, require

# Pin one repository for both the release signature and the compiled downloader.
UPDATE_REPOSITORY = 'heyu1084916812/box31-studio'


def compile_setup(work, signed, offline, version, expiry, verify, notes=None):
    folder = root / 'installer/windows'
    fx = Path(os.environ['WINDIR']) / 'Microsoft.NET/Framework64/v4.0.30319'
    csc = fx / 'csc.exe'
    require(csc.is_file(), 'Windows .NET Framework x64 compiler not found')

    def run(*args):
        subprocess.run(args, cwd=work, check=True, timeout=180)

    def compile_cs(*args):
        run(csc, '/nologo', '/utf8output', '/codepage:65001', '/optimize+', '/platform:x64', *args)

    for name in ('Setup.cs', 'Deployment.cs', 'Updates.cs', 'Setup.manifest', 'Setup.xaml', 'Icon.cs', 'update.pub'):
        shutil.copyfile(folder / name, work / name)
    with zipfile.ZipFile(work / 'payload.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in signed.items():
            z.writestr('panel/' + name, data)
        z.writestr('offline/盒型工作台.html', offline)
    payload = (work / 'payload.zip').read_bytes()
    digest = hashlib.sha256(payload).hexdigest()
    pub = (work / 'update.pub').read_text(encoding='ascii').strip()
    require(len(base64.b64decode(pub, validate=True)) == 404, 'Unexpected release public key')
    assets = {}
    if notes is not None:
        manifest = dict(product='local.box31.studio/1', repository=UPDATE_REPOSITORY,
                        version=version, expiry=expiry, sha256=digest, size=len(payload), notes=notes)
        (work / 'release.json').write_text(json.dumps(manifest,ensure_ascii=False), encoding='utf8')
        shutil.copyfile(root / 'scripts/sign-update.cs', work / 'SignUpdate.cs')
        compile_cs('SignUpdate.cs')
        run(work / 'SignUpdate.exe')
        assets = {'Box31.zip': payload, 'Box31.update': (work / 'Box31.update').read_bytes()}
    (work / 'Build.cs').write_text(f'''using System.Reflection;
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: AssemblyVersion("{version}.0")]
[assembly: AssemblyFileVersion("{version}.0")]
[assembly: AssemblyProduct("盒型工作台")]
[assembly: AssemblyTitle("盒型工作台安装程序")]
namespace Box31Setup {{
    internal static class Build {{
        public const string Version = "{version}", Expiry = "{expiry}", Hash = "{digest}";
        public const string Repository = "{UPDATE_REPOSITORY}";
        public const string PublicKey = "{pub}";
    }}
}}
''', encoding='utf8')
    compile_cs('/r:System.Drawing.dll', 'Icon.cs')
    run(work / 'Icon.exe')
    refs = ['/r:' + str(fx / 'WPF' / name) for name in
            ('PresentationCore.dll', 'PresentationFramework.dll', 'WindowsBase.dll')]
    refs += ['/r:System.Xaml.dll', '/r:System.Xml.Linq.dll', '/r:System.IO.Compression.dll', '/r:Microsoft.CSharp.dll']
    refs += ['/r:System.Web.Extensions.dll']
    compile_cs(*refs, '/target:winexe', '/out:Setup.exe', '/win32icon:Box31.ico', '/win32manifest:Setup.manifest',
               '/resource:Setup.xaml,Setup.xaml', '/resource:payload.zip,payload.zip',
               'Build.cs', 'Deployment.cs', 'Updates.cs', 'Setup.cs')
    shutil.copyfile(root / 'tests/windows-setup.cs', work / 'Test.cs')
    shutil.copyfile(root / 'tests/windows-updates.cs', work / 'TestUpdates.cs')
    compile_cs(*refs, '/target:exe', '/r:Setup.exe', 'Test.cs', 'TestUpdates.cs')
    run(work / 'Test.exe')
    install = Path('verify/Adobe/CEP/extensions/local.box31.studio')
    verify(work, '-verify', str(install))
    require((work / '测试 用户/本地2/Programs/Box31/盒型工作台.html').read_bytes() == offline,
            'Installed standalone HTML differs from verified ZIP')
    candidate = work / f'盒型工作台-{version}-Setup.exe'
    (work / 'Setup.exe').rename(candidate)
    run(candidate, '--check')
    results = root / 'tests/results/installer'
    results.mkdir(parents=True, exist_ok=True)
    for screenshot in work.glob('*.png'):
        shutil.copyfile(screenshot, results / screenshot.name)
    return candidate.read_bytes(), assets
