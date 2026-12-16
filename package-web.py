from pathlib import Path
import zipfile, hashlib, json
root = Path(__file__).parent
directories = ['src','examples','dist','metadata','verificacion','recuperados']
files = [p for p in root.iterdir() if p.is_file() and p.suffix in {'.md','.html','.mjs','.cjs','.json','.py'}]
for name in directories:
    files += [file for file in (root / name).rglob('*') if file.is_file() and 'bin' not in file.parts and 'obj' not in file.parts]
def sha(data):
    return hashlib.sha256(data).hexdigest()
dest = root / 'GABI-Web-0.6.zip'
with zipfile.ZipFile(dest, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for file in sorted(files):
        z.write(file, file.relative_to(root))
with zipfile.ZipFile(dest) as z:
    assert z.testzip() is None
    for file in files:
        assert sha(z.read(file.relative_to(root).as_posix())) == sha(file.read_bytes())
    for name in ['GABI.html','dist/index.html','src/app.js','recuperados/GABI-recuperado.html','README.md','metadata/qa-web.json','verificacion/compare-216.png']:
        assert z.getinfo(name).file_size > 0
    assert b'id="gabiLocalProjects"' not in z.read('dist/index.html')
    assert b'id="gabiLocalProjects"' in z.read('recuperados/GABI-recuperado.html')
    assert not json.loads(z.read('metadata/qa-web.json'))['failures']
print(len(files), dest.name, dest.stat().st_size, sha(dest.read_bytes()))
