from pathlib import Path
import hashlib, base64, re,zipfile
root=Path(__file__).resolve().parents[1];panel=root/'panel';single=root/'盒型工作台.html'
html=(panel/'index.html').read_text(encoding='utf8');hashes=[]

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
    import json
    raw = refs.read_text(encoding='utf8')
    assert isinstance(json.loads(raw), list) and '<' not in raw
    html = html.replace('id="referenceData"></script>', 'id="referenceData">'+raw+'</script>')
rigs = panel/'rigs.json'
if refs.is_file() and rigs.is_file():
    raw=rigs.read_text(encoding='utf8')
    assert isinstance(json.loads(raw),dict) and '<' not in raw
    html=html.replace('id="rigData"></script>', 'id="rigData">'+raw+'</script>')
single.write_text(html,encoding='utf8',newline='\n')
with zipfile.ZipFile(root/'盒型工作台_Illustrator扩展与本地版.zip','w',zipfile.ZIP_DEFLATED) as z:
    for p in [single,root/'使用说明.md',root/'安装到Illustrator.cmd',*panel.rglob('*')]:
        if p.is_file() and not p.name.lower().endswith('.box31.json'):z.write(p,p.relative_to(root))
with zipfile.ZipFile(root/'盒型工作台_Illustrator扩展与本地版.zip') as z:
    assert not z.testzip()
    assert z.read('panel/CSXS/manifest.xml') == (panel/'CSXS/manifest.xml').read_bytes()
    assert z.read(single.name) == single.read_bytes()
    print('Panel ZIP:',len(z.namelist()),'files',hashlib.sha256(Path(z.filename).read_bytes()).hexdigest())
