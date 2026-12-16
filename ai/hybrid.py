"""Local-only hybrid index. SQLite FTS5, cosine retrieval and reciprocal rank fusion."""
import json,re,sqlite3,hashlib,time,os,sys,unicodedata,http.client
from pathlib import Path
import numpy as np
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'local-index'
INDEX=FOLDER/'hybrid.sqlite'
MODEL='nomic-embed-text'
def api(path,payload=None):
    con=http.client.HTTPConnection('127.0.0.1',11434,timeout=90)
    try:
        con.request('GET' if payload is None else 'POST','/api/'+path,None if payload is None else json.dumps(payload),{'Content-Type':'application/json'})
        r=con.getresponse()
        if r.status!=200:raise RuntimeError('Ollama no tiene disponible el modelo de vectores local.')
        return json.load(r)
    finally:con.close()
def digest():
    return next(t['digest'] for t in api('tags')['models'] if t['name'].split(':')[0]==MODEL and ':' in t['name'] and t['name'].endswith(':latest'))
def embed(texts):
    res=api('embed',dict(model=MODEL,input=texts,truncate=False,keep_alive='15m'))
    m=np.asarray(res['embeddings'],dtype='f')
    if m.ndim!=2 or len(m)!=len(texts) or not np.isfinite(m).all():raise ValueError('Respuesta vectorial incompleta')
    return m/np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-8)
def sources():
    import ifcopenshell,ifctester
    from pypdf import PdfReader
    import xml.etree.ElementTree as ET
    def chunks(scope,name,page,raw):
        t=' '.join(raw.split())
        for i in range(0,len(t),880):
            body=t[i:i+1000]
            if body and (not i or len(body)>120):yield (scope,name,str(page),body)
    docs=[*ROOT.parent.glob('*.pdf'),*(ROOT.parent/'Nueva carpeta').glob('01-AU*Revit*.pdf'),*(ROOT/'manuales').glob('*.pdf')]
    for file in sorted(set(docs)):
        for j,page in enumerate(PdfReader(file).pages):
            yield from chunks('manual',file.name,j+1,page.extract_text() or '')
    for name in ['README.md','MANUALES.md','ALCANCE-0.7.md']:
        if (ROOT/name).exists():yield from chunks('manual',name,'guía',(ROOT/name).read_text('utf8'))
    for folder in ['company-kb','dictionaries']:
        base=ROOT/'ai'/folder
        for path in sorted(base.rglob('*')):
            if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(base.resolve()):continue
            if any(s.startswith('.') for s in path.relative_to(base).parts):continue
            name=path.relative_to(ROOT).as_posix()
            scope='empresa' if folder=='company-kb' else path.stem
            suffix=path.suffix.lower()
            if suffix=='.pdf':
                for i,p in enumerate(PdfReader(path).pages):yield from chunks(scope,name,i+1,p.extract_text() or '')
            elif suffix=='.bc3':
                for record in path.read_bytes().decode('cp1252','replace').split('~'):
                    if record.startswith('C|'):yield from chunks('BC3',name,record.split('|')[1],record)
            elif suffix in ('.md','.txt','.csv','.json','.ids','.xml'):
                for j,part in enumerate(re.split(r'\n## ',path.read_text('utf-8-sig',errors='replace'))):
                    yield from chunks(scope,name,j+1,part)
    for path in sorted((ROOT/'src').rglob('*.js')):
        if path.name.endswith('-weights.js') or 'bench' in path.name:continue
        txt=path.read_text('utf-8-sig')
        label=path.relative_to(ROOT).as_posix()
        buf=[];start=1
        for j,line in enumerate(txt.splitlines(),1):
            if buf and (sum(map(len,buf))+len(line)>950 or re.match(r'^export (async )?function',line)):
                yield from chunks('código',label,'L'+str(start),'\n'.join(buf))
                buf=[];start=j
            buf.append(line)
            if path.name=='ai-pro-skills.js' and "code:'" in line and "chapter:'" in line:
                yield from chunks('CYPE',label,'L'+str(j),'Coste interno orientativo GABI, sin verificar con un banco externo. '+' '.join(buf[-3:]))
        if buf:yield from chunks('código',label,'L'+str(start),'\n'.join(buf))
    base=Path(ifcopenshell.__file__).parent/'util'/'schema'
    for path in sorted(base.glob('ifc4x3_*.json')):
        for name,obj in json.loads(path.read_text('utf8')).items():
            fields=list(obj.get('attributes',{}))+list(obj.get('properties',{}))
            yield from chunks('IFC4.3',path.name,name,name+' '+obj.get('description','')[:440]+' '+' '.join(fields))
    schema=ET.parse(Path(ifctester.__file__).parent/'ids.xsd')
    for el in schema.getroot():
        if el.get('name'):
            yield from chunks('IDS','ids.xsd',el.get('name'),'IDS 1.0 '+el.get('name')+' '+' '.join(str(item.get('name') or item.get('ref') or item.get('value') or '') for item in el.iter())+' '+' '.join(el.itertext()))
def build():
    FOLDER.mkdir(exist_ok=True)
    tag=digest()
    cache=sqlite3.connect(FOLDER/'embedding-cache.sqlite',timeout=40)
    cache.execute('CREATE TABLE IF NOT EXISTS embeddings(k TEXT PRIMARY KEY, vec BLOB)')
    rows=list(dict.fromkeys(sources()))
    if not rows:raise RuntimeError('Faltan fuentes.')
    total=len(rows)
    print('Fragmentos',total,Counter(r[0] for r in rows),flush=True,file=sys.stderr)
    tmp=FOLDER/('build-'+str(os.getpid())+'.sqlite')
    if tmp.exists():tmp.unlink()
    try:
        db=sqlite3.connect(tmp)
        db.execute('CREATE VIRTUAL TABLE pages USING fts5(scope UNINDEXED,title,page,body, tokenize="unicode61 remove_diacritics 2")')
        db.execute('CREATE TABLE vectors(id INTEGER PRIMARY KEY, vec BLOB)')
        db.execute('CREATE TABLE info(data TEXT)')
        for k in range(0,total,24):
            batch=rows[k:k+24]
            texts=['search_document: '+' '.join(r) for r in batch]
            keys=[hashlib.sha256((tag+t).encode()).hexdigest() for t in texts]
            found=dict(cache.execute('SELECT k,vec FROM embeddings WHERE k IN ('+','.join('?'*len(keys))+')',keys))
            need=[i for i,key in enumerate(keys) if key not in found]
            if need:
                for i,v in zip(need,embed([texts[i] for i in need])):found[keys[i]]=v.tobytes()
                cache.executemany('INSERT OR IGNORE INTO embeddings VALUES(?,?)',[(keys[i],found[keys[i]]) for i in need])
                cache.commit()
            db.executemany('INSERT INTO pages VALUES(?,?,?,?)',batch)
            db.executemany('INSERT INTO vectors VALUES(?,?)',[(k+i+1,found[key]) for i,key in enumerate(keys)])
            if k%240==0:print(k,total,file=sys.stderr,flush=True)
        meta=dict(model=MODEL,digest=tag,count=total,sources=dict(Counter(r[0] for r in rows)),generated=time.time())
        db.execute('INSERT INTO info VALUES(?)',(json.dumps(meta),))
        db.commit()
        db.close()
        os.replace(tmp,INDEX)
        cache.execute('CREATE TEMP TABLE live (k TEXT PRIMARY KEY)')
        cache.executemany('INSERT OR IGNORE INTO live VALUES (?)',[(hashlib.sha256((tag+'search_document: '+' '.join(r)).encode()).hexdigest(),) for r in rows])
        cache.execute('DELETE FROM embeddings WHERE k NOT IN (SELECT k FROM live)')
        cache.commit()
        return meta
    finally:
        cache.close()
        db.close()
        if tmp.exists():tmp.unlink()
if __name__=='__main__':print(json.dumps(build()))


def retrieve(query,limit=4):
    limit=max(1,min(10,int(limit)))
    query=' '.join(str(query).split())[:900]
    if not query:return []
    words=re.findall(r'[\w]{2,}',unicodedata.normalize('NFKC',query.lower()))
    stop=set('de en el la los las un una unos que para por del donde quiero cual como cómo con puedo buscar busca sobre'.split())
    terms=list(dict.fromkeys(t for t in words if t not in stop))[:32]
    if not terms:return []
    import contextlib
    with contextlib.closing(sqlite3.connect(INDEX.as_uri()+'?mode=ro',uri=True)) as db:
        meta=json.loads(db.execute('SELECT data FROM info').fetchone()[0])
        expr=' OR '.join('"'+k+'"'+('*' if len(k)>5 else '') for k in terms)
        hits=db.execute('SELECT rowid FROM pages WHERE pages MATCH ? ORDER BY bm25(pages,0,3,7,1),rowid LIMIT 100',(expr,)).fetchall()
        ranks={}
        for i,(id_,) in enumerate(hits,1):ranks[id_]={'bm25':i}
        try:
            if meta['digest']!=digest():raise ValueError('Modelo distinto del índice')
            q=embed(['search_query: '+query])[0]
            m=np.frombuffer(b''.join(v for (v,) in db.execute('SELECT vec FROM vectors ORDER BY id')),dtype='f').reshape(meta['count'],-1)
            scores=np.einsum('ij,j->i',m,q)
            for i,j in enumerate(np.argsort(-scores)[:100],1):
                ranks.setdefault(int(j+1),{})['cosine']=i
        except (OSError,ValueError,RuntimeError,http.client.HTTPException,StopIteration):
            pass
        for s in terms:
            if len(s)<5:continue
            for (id_,) in db.execute('SELECT rowid FROM pages WHERE page=? COLLATE NOCASE LIMIT 5',(s,)):
                ranks.setdefault(id_,{})['entity']=1
        out=[];seen=set()
        def rrf(k):return sum(1/(60+n) for n in ranks[k].values())
        for row in sorted(ranks,key=rrf,reverse=True):
            group,name,loc,body=db.execute('SELECT scope,title,page,body FROM pages WHERE rowid=?',(row,)).fetchone()
            if (name,loc) in seen:continue
            seen.add((name,loc))
            out.append(dict(topic=name+(' · pág. ' if name.lower().endswith('.pdf') else ' · ')+loc,
                            source=name,page=loc,scope=group,content=body,score=round(rrf(row),7),rank=ranks[row]))
            if len(out)==limit:break
        return out

