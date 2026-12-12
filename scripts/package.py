from pathlib import Path
import hashlib, base64, re,zipfile
root=Path(__file__).resolve().parents[1];panel=root/'panel';single=root/'盒型工作台.html'
html=(panel/'index.html').read_text(encoding='utf8');hashes=[]
def replace(m):
    s=(panel/m[1]).read_text(encoding='utf8');assert '</script' not in s
    hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(s.encode('utf8')).digest()).decode()+"'")
    return '<script>'+s+'</script>'
html=re.sub(r'<script src="([\w.-]+)"></script>',replace,html)
assert len(hashes)==8
html=html.replace('default-src \'self\';',"default-src 'none'; script-src "+' '.join(hashes)+';')
html=re.sub(r'<link rel="stylesheet" href="style.css"\s*/?>',lambda m:'<style>'+(panel/'style.css').read_text(encoding='utf8')+'</style>',html);assert '<style>' in html
single.write_text(html,encoding='utf8',newline='\n')
with zipfile.ZipFile(root/'盒型工作台_Illustrator扩展与本地版.zip','w',zipfile.ZIP_DEFLATED) as z:
    for p in [single,root/'使用说明.md',root/'安装到Illustrator.cmd',*panel.rglob('*')]:
        if p.is_file():z.write(p,p.relative_to(root))
with zipfile.ZipFile(root/'极速包装盒V3.1_逆向分析与可读代码.zip','w',zipfile.ZIP_DEFLATED) as z:
    for n in ['逆向分析.md','recovered/AI极速包装盒V3.1_中文研读.js','recovered/box31.jsx','recovered/box31.utf8.js','recovered/parameters.json','recovered/geometry-check.json','rea/summary.json','rea/functions.json','rea/full.json']:
        z.write(root/'analysis'/n,n)
for p in root.glob('*.zip'):
    with zipfile.ZipFile(p) as z:assert not z.testzip();print(p.name,len(z.namelist()),p.stat().st_size)
