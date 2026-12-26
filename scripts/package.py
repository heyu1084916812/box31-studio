from pathlib import Path
import argparse
import base64
import hashlib
import io
import json
import re
import xml.etree.ElementTree as ET
import zipfile


def require(condition, message):
    if not condition:
        raise ValueError(message)


root = Path(__file__).resolve().parents[1]
panel = root / 'panel'
single = root / '盒型工作台.html'
bundle = root / '盒型工作台_Illustrator扩展与本地版.zip'


def source_files():
    manifest = ET.parse(panel / 'CSXS/manifest.xml').getroot()
    version = manifest.get('ExtensionBundleVersion')
    entry = manifest.find('ExtensionList/Extension')
    require(version and entry is not None and entry.get('Version') == version,
            'Extension versions disagree')
    manual = root / '使用说明.md'
    require(manual.read_text(encoding='utf8').splitlines()[0] == f'# 盒型工作台 {version} · 使用说明',
            'Manual version differs from manifest')
    html = (panel / 'index.html').read_text(encoding='utf8')
    require(f'<title>盒型工作台 · {version}</title>' in html and f'<span>工作台 {version}</span>' in html,
            'Panel version differs from manifest')
    hashes = []

    # index.html defines the loading order for both CEP and the offline build.
    # Only local assets below panel/ are allowed, once each.
    included = set()

    def inline_asset(match):
        name = match['js'] or match['css']
        path = (panel / name).resolve()
        if not path.is_relative_to(panel) or name in included:
            raise ValueError(f'Invalid or duplicate panel asset: {name}')
        included.add(name)
        source = path.read_text(encoding='utf8')
        if match['css']:
            if '</style' in source.lower():
                raise ValueError(f'Cannot inline {name}')
            return '<style>' + source + '</style>'
        if '</script' in source.lower():
            raise ValueError(f'Cannot inline {name}')
        digest = base64.b64encode(hashlib.sha256(source.encode('utf8')).digest()).decode()
        hashes.append(f"'sha256-{digest}'")
        return '<script>' + source + '</script>'

    html = re.sub(
        r'<script src="(?P<js>[\w./-]+\.js)"></script>|'
        r'<link rel="stylesheet" href="(?P<css>[\w./-]+\.css)"\s*/?>',
        inline_asset, html)
    assets = {p.relative_to(panel).as_posix() for p in panel.rglob('*') if p.suffix in {'.js', '.css'}}
    if included != assets or re.search(r'<script\s+[^>]*\bsrc=|<link\s+[^>]*stylesheet', html):
        raise ValueError(f'Check panel/index.html asset links: {assets ^ included}')
    html = html.replace("default-src 'self';", "default-src 'none'; script-src " + ' '.join(hashes) + ';')
    # Optional local plates remain outside source control and executable code.
    refs = panel/'refs.json'
    if refs.is_file():
        raw = refs.read_text(encoding='utf8')
        require(isinstance(json.loads(raw), list) and '<' not in raw, 'Invalid refs.json')
        html = html.replace('id="referenceData"></script>', 'id="referenceData">'+raw+'</script>')
    rigs = panel/'rigs.json'
    if refs.is_file() and rigs.is_file():
        raw=rigs.read_text(encoding='utf8')
        require(isinstance(json.loads(raw), dict) and '<' not in raw, 'Invalid rigs.json')
        html=html.replace('id="rigData"></script>', 'id="rigData">'+raw+'</script>')

    # Only ship referenced scripts and styles, the CEP entry points and the two
    # optional data files. A user may save artwork or projects under panel/.
    require(not rigs.exists() or refs.is_file(), 'rigs.json requires refs.json')
    members = [single, manual, root / '安装到Illustrator.cmd', panel / 'index.html',
               panel / 'CSXS/manifest.xml', panel / 'host/box.jsx']
    members.extend(panel / name for name in sorted(included))
    members.extend(p for p in (refs, rigs) if p.is_file())
    files = {p.relative_to(root).as_posix(): p for p in members}
    for name, p in files.items():
        require(p.resolve() == p and (p.is_file() or p == single), f'Invalid package input: {name}')
    require(bundle.resolve() == bundle, 'Package path must not be a link')
    return version, html, files


def verified_bundle(*, rebuild=False):
    """Return exactly the bytes verified here, without reopening the archive for signing."""
    version, html, files = source_files()
    if rebuild:
        single.write_text(html, encoding='utf8', newline='\n')
        with zipfile.ZipFile(bundle, 'w', zipfile.ZIP_DEFLATED) as z:
            for name, p in files.items():
                z.write(p, name)
    require(single.read_bytes() == html.encode('utf8'), 'Stale standalone HTML')
    raw = bundle.read_bytes()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names = z.namelist()
        require(len(names) == len(files) and set(names) == set(files), 'Missing, duplicate or unexpected ZIP entries')
        contents = {}
        for name, p in files.items():
            contents[name] = z.read(name)
            require(contents[name] == p.read_bytes(), f'ZIP content differs: {name}')
    return version, contents, hashlib.sha256(raw).hexdigest()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Build or verify the Box31 offline and CEP package')
    parser.add_argument('--check', action='store_true', help='verify existing files without writing')
    args = parser.parse_args()
    version, contents, digest = verified_bundle(rebuild=not args.check)
    print('Panel ZIP verified:', version, len(contents), 'files', digest)
