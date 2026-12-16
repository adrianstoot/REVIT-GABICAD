"""Índice local de fuentes, página y fragmento. FTS5 + LSA sin servicios externos."""
import json,re,sqlite3,unicodedata,math
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
folder=root/'local-index'
stop=set('para como cual cuales donde busca quiero sobre proyecto dime hacer desde guia tengo ayuda puede usar esta este esto con del los las una unos por sin mas ese entre son se que manual puedo el la en'.split())
def terms(s):
    s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()
    return [t for t in re.findall('[a-z0-9]{2,}',s) if t not in stop]

def build():
    from pypdf import PdfReader
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.decomposition import TruncatedSVD
    import sys
    folder.mkdir(exist_ok=True)
    records=[]
    def add(name,page,raw):
        txt=' '.join(raw.split())
        for i in range(0,len(txt),535):
            body=txt[i:i+655]
            if len(body)>35:records.append((name,str(page),body))
    sources=[*root.parent.glob('*.pdf'),*(root.parent/'Nueva carpeta').glob('01-AU*Revit*.pdf'),*(root/'manuales').glob('*.pdf')]
    for file in sorted(set(sources)):
        for i,page in enumerate(PdfReader(file).pages):
            add(file.name,i+1,page.extract_text() or '')
    for name in ('README.md','MANUALES.md','ALCANCE-0.7.md'):
        if (root/name).is_file():
            for i,chunk in enumerate(re.split(r'\n## ',(root/name).read_text('utf-8'))):
                add(name,i+1,chunk)
    if len(records)<3:raise ValueError('Faltan fuentes.')
    data=[' '.join(terms(r[-1])) for r in records]
    v=TfidfVectorizer(token_pattern=r'\b\w+\b',max_features=18000)
    x=v.fit_transform(data)
    lsa=TruncatedSVD(n_components=min(96,x.shape[0]-1,x.shape[1]-1),random_state=17)
    m=lsa.fit_transform(x)
    m/=np.maximum(1e-8,np.linalg.norm(m,axis=1,keepdims=True))
    with sqlite3.connect(folder/'fuentes.sqlite') as db:
        db.execute('DROP TABLE IF EXISTS pages')
        db.execute('CREATE VIRTUAL TABLE pages USING fts5(title UNINDEXED, page UNINDEXED, body UNINDEXED, tokens)')
        db.executemany('INSERT INTO pages VALUES(?,?,?,?)',[(*r,t) for r,t in zip(records,data)])
        db.commit()
    np.savez_compressed(folder/'vectors.npz',vocab=v.get_feature_names_out().astype(str),idf=v.idf_,proj=lsa.components_.astype('f'),matrix=m.astype('f'))
    print(len(records),'fragmentos',len(sources),'PDF')

def search(query,limit=3):
    q=terms(query[:750])[:32]
    if not q:return []
    limit=max(1,min(6,limit))
    with sqlite3.connect((folder/'fuentes.sqlite').as_uri()+'?mode=ro',uri=True) as db:
        hits=db.execute('SELECT rowid, title,page,body,bm25(pages) FROM pages WHERE pages MATCH ? ORDER BY 5 LIMIT 60',(' OR '.join('"'+x+'"'+('*' if len(x)>=5 else '') for x in q),)).fetchall()
        if not hits:return []
        with np.load(folder/'vectors.npz',allow_pickle=False) as vec:
            ix={w:i for i,w in enumerate(vec['vocab'])}
            ids=[ix[t] for t in q if t in ix]
            p=vec['proj'][:,ids]@vec['idf'][ids]
            score=vec['matrix']@p/max(1e-9,np.linalg.norm(p))
        best=max(1e-9,-hits[0][4])
        rank=lambda row:-.65*row[4]/best+.35*score[row[0]-1]
        chosen=[]
        for r in sorted(hits,key=rank,reverse=True):
            if any(row['source']==r[1] and row['page']==r[2] for row in chosen):continue
            if rank(r)<.14:continue
            chosen.append(dict(source=r[1],page=r[2],topic=r[1]+(' · pág. ' if r[1].endswith('pdf') else ' · apartado ')+r[2],content=r[3],score=round(float(rank(r)),4)))
            if len(chosen)>=limit:break
        return chosen
if __name__=='__main__':build()
