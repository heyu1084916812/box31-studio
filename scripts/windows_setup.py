"""Compile and exercise the single-file WPF installer in a disposable directory."""
from pathlib import Path
import hashlib
import os
import shutil
import subprocess
import zipfile

from package import root, require


def compile_setup(work, signed, offline, version, expiry, verify):
    folder = root / 'installer/windows'
    fx = Path(os.environ['WINDIR']) / 'Microsoft.NET/Framework64/v4.0.30319'
    csc = fx / 'csc.exe'
    require(csc.is_file(), 'Windows .NET Framework x64 compiler not found')

    def run(*args):
        subprocess.run(args, cwd=work, check=True, timeout=180)

    def compile_cs(*args):
        run(csc, '/nologo', '/utf8output', '/codepage:65001', '/optimize+', '/platform:x64', *args)

    for name in ('Setup.cs', 'Deployment.cs', 'Setup.manifest', 'Setup.xaml', 'Icon.cs'):
        shutil.copyfile(folder / name, work / name)
    with zipfile.ZipFile(work / 'payload.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in signed.items():
            z.writestr('panel/' + name, data)
        z.writestr('offline/盒型工作台.html', offline)
    digest = hashlib.sha256((work / 'payload.zip').read_bytes()).hexdigest()
    (work / 'Build.cs').write_text(f'''using System.Reflection;
[assembly: AssemblyVersion("{version}.0")]
[assembly: AssemblyFileVersion("{version}.0")]
[assembly: AssemblyProduct("盒型工作台")]
[assembly: AssemblyTitle("盒型工作台安装程序")]
namespace Box31Setup {{
    internal static class Build {{
        public const string Version = "{version}", Expiry = "{expiry}", Hash = "{digest}";
    }}
}}
''', encoding='utf8')
    compile_cs('/r:System.Drawing.dll', 'Icon.cs')
    run(work / 'Icon.exe')
    refs = ['/r:' + str(fx / 'WPF' / name) for name in
            ('PresentationCore.dll', 'PresentationFramework.dll', 'WindowsBase.dll')]
    refs += ['/r:System.Xaml.dll', '/r:System.Xml.Linq.dll', '/r:System.IO.Compression.dll', '/r:Microsoft.CSharp.dll']
    compile_cs(*refs, '/target:winexe', '/out:Setup.exe', '/win32icon:Box31.ico', '/win32manifest:Setup.manifest',
               '/resource:Setup.xaml,Setup.xaml', '/resource:payload.zip,payload.zip',
               'Build.cs', 'Deployment.cs', 'Setup.cs')
    shutil.copyfile(root / 'tests/windows-setup.cs', work / 'Test.cs')
    compile_cs(*refs, '/target:exe', '/r:Setup.exe', 'Test.cs')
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
    return candidate.read_bytes()
