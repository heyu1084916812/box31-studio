"""Prepare and verify the Windows installer. Never install to the developer's profile."""
import argparse
import hashlib
import io
import ntpath
import os
from pathlib import Path, PureWindowsPath
import re
import secrets
import stat
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

sys.dont_write_bytecode = True  # --check must also work in a read-only checkout.
from package import require, root, verified_bundle


BUNDLE_ID = 'local.box31.studio'
PANEL_ID = BUNDLE_ID + '.panel'
SIGNER = root / 'tools/adobe-zxp-4.1.3/ZXPSignCmd.exe'
# Adobe-CEP/CEP-Resources, ZXPSignCMD/4.1.3/x64/ZXPSignCmd.exe
SIGNER_SHA256 = 'ffc2223167225ce61d024eb463fc5ad1a1be16133f99ef334a646f7311916c98'
SIGNATURE = 'META-INF/signatures.xml'
MIME = b'application/vnd.adobe.air-ucf-package+zip'


def panel_source():
    version, files, digest = verified_bundle()
    panel = {k[6:]: value for k, value in files.items() if k.startswith('panel/')}
    names = set()
    for name in panel:
        path = PureWindowsPath(name)
        reserved = ntpath.isreserved(name) if hasattr(ntpath, 'isreserved') else path.is_reserved()
        require(not path.anchor and path.as_posix() == name and '..' not in path.parts
                and ':' not in name and not reserved
                and all(not part.endswith((' ', '.')) for part in path.parts), f'Unsafe panel path: {name}')
        require(name.casefold() not in names, f'Duplicate Windows path: {name}')
        names.add(name.casefold())
    manifest = ET.fromstring(panel['CSXS/manifest.xml'])
    require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version)
            and manifest.get('ExtensionBundleVersion') == version, 'Invalid installer version')
    require(manifest.get('ExtensionBundleId') == BUNDLE_ID, 'Unexpected CEP bundle ID')
    entries = manifest.findall('ExtensionList/Extension')
    dispatch = manifest.findall('DispatchInfoList/Extension')
    require(len(entries) == len(dispatch) == 1 and
            entries[0].get('Id') == dispatch[0].get('Id') == PANEL_ID, 'Unexpected CEP panel ID')
    resources = dispatch[0].find('DispatchInfo/Resources')
    for key, filename in [('MainPath', 'index.html'), ('ScriptPath', 'host/box.jsx')]:
        require(resources is not None and resources.findtext(key) == './' + filename
                and filename in panel, f'Invalid CEP {key}')
    host = manifest.find("ExecutionEnvironment/HostList/Host[@Name='ILST']")
    require(host is not None and host.get('Version'), 'Missing Illustrator host range')
    print('CEP', version, 'ILST', host.get('Version'), len(panel), 'files, source ZIP SHA-256', digest)
    return version, panel, files['盒型工作台.html']


def read_signed(raw, panel):
    """Only allow canonical panel members plus Adobe's two signing files."""
    folders = {parent.as_posix() + '/' for name in [*panel, SIGNATURE]
               for parent in Path(name).parents if parent != Path('.')}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        names = set(z.namelist())
        require(len(entries) == len(names), 'Duplicate ZXP member')
        require(names - folders == set(panel) | {SIGNATURE, 'mimetype'}, 'Unexpected or missing ZXP members')
        files = {}
        for info in entries:
            name = info.filename
            require(info.orig_filename == name and not stat.S_ISLNK(info.external_attr >> 16),
                    f'Unsafe ZXP member: {name}')
            if info.is_dir():
                require(info.file_size == 0, 'Nonempty ZXP directory')
                continue
            if name == SIGNATURE:
                require(0 < info.file_size <= 2 * 1024 * 1024, 'Invalid signature length')
                files[name] = z.read(info)
            else:
                expected = MIME if name == 'mimetype' else panel[name]
                require(info.file_size == len(expected) and z.read(info) == expected, f'ZXP content differs: {name}')
                files[name] = expected
    return files


def stage(folder, files):
    folder.mkdir()
    for name, data in files.items():
        target = folder / name
        target.parent.mkdir(exist_ok=True, parents=True)
        with target.open('xb') as stream:
            stream.write(data)


def adobe(work, *args):
    # Keep credentials out of the console and exception messages.
    try:
        result = subprocess.run([SIGNER, *args], cwd=work, capture_output=True, timeout=90)
    except subprocess.TimeoutExpired:
        raise ValueError(f'ZXPSignCmd {args[0]} timed out') from None
    require(result.returncode == 0, f'ZXPSignCmd {args[0]} failed ({result.returncode})')
    if args[0] == '-verify':
        require(b'Signature verified successfully' in result.stdout + result.stderr,
                'ZXPSignCmd did not confirm the signature')
    return (result.stdout + result.stderr).decode('utf8', 'replace')


def sign_test(work, panel):
    # Use relative ASCII arguments for the native tool, even in a Chinese user profile.
    stage(work / 'source', panel)
    password = secrets.token_hex(24)
    adobe(work, '-selfSignedCert', 'CN', 'Local', 'Box31 Test', 'Box31 Local QA',
          password, 'test.p12', '-validityDays', '30')
    adobe(work, '-sign', 'source', 'panel.zxp', 'test.p12', password)
    return (work / 'panel.zxp').read_bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true', help='validate ZIP, CEP IDs and entry points only')
    mode.add_argument('--test-zxp', action='store_true', help='create a local test ZXP with a disposable key')
    mode.add_argument('--verify-zxp', type=Path, metavar='FILE', help='verify a ZXP against this build')
    mode.add_argument('--windows-setup', type=Path, metavar='ZXP', help='build and test a Windows installer')
    parser.add_argument('--release-notes', help='also sign local update assets, without publishing')
    args = parser.parse_args()
    if args.release_notes is not None:
        require(args.windows_setup and 0 < len(args.release_notes.strip()) <= 280, 'Use 1-280 characters with --windows-setup')
    version, panel, offline = panel_source()
    if args.check:
        return
    existing = args.verify_zxp or args.windows_setup
    if existing:
        raw = existing.read_bytes()
        signed = read_signed(raw, panel)
    require(os.name == 'nt', 'ZXP verification requires the Windows Adobe tool')
    require(SIGNER.is_file() and hashlib.sha256(SIGNER.read_bytes()).hexdigest() == SIGNER_SHA256,
            'Expected Adobe ZXPSignCmd 4.1.3 x64 in tools/adobe-zxp-4.1.3 (see docs/plans/installer.md)')
    with tempfile.TemporaryDirectory(prefix='Box31 ZXP ') as tmp:
        work = Path(tmp)
        if args.test_zxp:
            raw = sign_test(work, panel)
            signed = read_signed(raw, panel)
        else:
            (work / 'panel.zxp').write_bytes(raw)
        adobe(work, '-verify', 'panel.zxp')
        stage(work / BUNDLE_ID, signed)
        adobe(work, '-verify', BUNDLE_ID)
        if args.windows_setup:
            from windows_setup import compile_setup
            info = adobe(work, '-verify', 'panel.zxp', '-certInfo')
            validity = re.search(r'Signing Certificate: Valid \(from [0-9-]+ until ([0-9]{4}-[0-9]{2}-[0-9]{2})\)', info)
            require(validity, 'Could not verify certificate validity')
            exe, assets = compile_setup(work, signed, offline, version, validity.group(1), adobe, args.release_notes)
    digest = hashlib.sha256(raw).hexdigest()
    print('Adobe verified ZXP and temporary directory, SHA-256', digest)
    if args.test_zxp or args.windows_setup:
        destination = root / 'dist'
        require(destination.resolve() == destination, 'Output folder must not be a link')
        destination.mkdir(exist_ok=True)
        if args.windows_setup:
            output = destination / f'盒型工作台-{version}-Setup.exe'
            require(output.resolve() == output, 'Unexpected installer path')
            with tempfile.NamedTemporaryFile(dir=destination, delete=False) as stream:
                temp = Path(stream.name)
                stream.write(exe)
            try:
                os.replace(temp, output)
            finally:
                temp.unlink(missing_ok=True)
            print(output.name, 'SHA-256', hashlib.sha256(exe).hexdigest())
            if assets:
                release = destination / ('v' + version)
                require(release.resolve() == release, 'Unexpected release path')
                release.mkdir(exist_ok=True)
                for name, data in assets.items():
                    path = release / name
                    require(path.resolve() == path, 'Unexpected asset path')
                    with tempfile.NamedTemporaryFile(dir=release, delete=False) as stream:
                        temp = Path(stream.name)
                        stream.write(data)
                    try:
                        os.replace(temp, path)
                    finally:
                        temp.unlink(missing_ok=True)
                    print('Local only:', path.name, 'SHA-256', hashlib.sha256(data).hexdigest())
            return
        output = destination / f'Box31-{version}-test-{digest[:12]}.zxp'
        with output.open('xb') as stream:
            stream.write(raw)
        print('Local test only, 30-day self-signed certificate, no timestamp:', output.name)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, zipfile.BadZipFile, ET.ParseError) as error:
        sys.exit(str(error))
