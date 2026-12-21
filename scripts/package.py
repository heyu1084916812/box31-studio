from pathlib import Path
import hashlib, base64, re,zipfile
root=Path(__file__).resolve().parents[1];panel=root/'panel';single=root/'盒型工作台.html'
html=(panel/'index.html').read_text(encoding='utf8');hashes=[]
def replace(m):
    s=(panel/m[1]).read_text(encoding='utf8');assert '</script' not in s
    hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(s.encode('utf8')).digest()).decode()+"'")
    return '<script>'+s+'</script>'
html=re.sub(r'<script src="([\w.-]+)"></script>',replace,html)
assert len(hashes)==17
html=html.replace('default-src \'self\';',"default-src 'none'; script-src "+' '.join(hashes)+';')
html=re.sub(r'<link rel="stylesheet" href="style.css"\s*/?>',lambda m:'<style>'+(panel/'style.css').read_text(encoding='utf8')+'</style>',html);assert '<style>' in html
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
        if p.is_file():z.write(p,p.relative_to(root))
with zipfile.ZipFile(root/'盒型工作台_Illustrator扩展与本地版.zip') as z:
    assert not z.testzip()
    assert z.read('panel/CSXS/manifest.xml') == (panel/'CSXS/manifest.xml').read_bytes()
    assert z.read(single.name) == single.read_bytes()
    print('Panel ZIP:',len(z.namelist()),'files',hashlib.sha256(Path(z.filename).read_bytes()).hexdigest())
