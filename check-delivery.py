from pathlib import Path
import ifcopenshell as ifc, ifcopenshell.validate as validate
from bcf.v3.bcfxml import BcfXml
import base64, json, urllib.request, numpy as np, pye57, laspy, xml.etree.ElementTree as ET

p=Path(__file__).parent/'output'/'playwright'
def api(**q):
    req=urllib.request.Request('http://127.0.0.1:48727/api/bim',json.dumps(q).encode(),{'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=60) as f: r=json.load(f)
    except urllib.error.HTTPError as e:raise AssertionError(e.read().decode()) from e
    assert r['ok']
    return r
m=ifc.open(p/'Eje.ifc')
assert m.schema_identifier=='IFC4X3_ADD2' and len(m.by_type('IfcAlignment'))==1
assert len(m.by_type('IfcAlignmentHorizontalSegment'))>=3
logger=validate.json_logger()
validate.validate(m,logger)
assert not logger.statements, str(logger.statements[:2])[:400]
guid=m.by_type('IfcWall')[0].GlobalId
print(m.schema_identifier,len(m.by_type('IfcWall')),'muros. IfcAlignment sin errores de esquema')
bcf=api(op='bcf',name='QA',author='GABI',issues=[dict(title='Revisar muro',point=[3,1,1],guids=[guid],assignee='Arquitectura')])
(p/'QA.bcf').write_bytes(base64.b64decode(bcf['archive']))
with BcfXml.load(p/'QA.bcf') as bundle:
    topic=list(bundle.topics.values())[0]
    assert topic.topic.title=='Revisar muro' and len(topic.viewpoints)==1
    assert guid in str(next(iter(topic.viewpoints.values())).visualization_info)
print('BCF 3.0 con punto de vista y GUID')
assert len(list(ET.parse(p/'Alzado.svg').getroot().iter()))>4
step=(p/'Muro.step').read_text('latin1')
assert 'MANIFOLD_SOLID_BREP' in step and 'END-ISO-10303-21' in step
bc3=(p/'Presupuesto.bc3').read_text('latin1').splitlines()
assert bc3[0].startswith('~V|GABI|FIEBDC-3') and any('|123.45|' in r for r in bc3)
concepts={l[1]:float(l[4]) for r in bc3 if (l:=r.split('|'))[0]=='~C'}
for r in bc3:
    if r.startswith('~M'):
        l=r.split('|')
        assert l[1].split('\\')[-1] in concepts
print('STEP, SVG y estructura de conceptos BC3')
for ext in ('las','laz','e57'):
    target=p/('QA.'+ext)
    xyz=np.random.default_rng(42).uniform(0,20,(4951,3))+[405000,4490000,624]
    if ext=='e57':
        with pye57.E57(str(target),mode='w') as f:
            f.write_scan_raw({'cartesian'+k:np.ascontiguousarray(xyz[:,i]) for i,k in enumerate('XYZ')})
    else:
        hdr=laspy.LasHeader(point_format=3,version='1.2')
        hdr.offsets=np.floor(xyz.min(axis=0));hdr.scales=np.ones(3)*.0001
        data=laspy.LasData(hdr)
        data.x,data.y,data.z=xyz.T
        data.red=np.full(len(xyz),65535);data.write(target)
    result=api(op='scan',ext=ext,data=base64.b64encode(target.read_bytes()).decode(),limit=1500)
    assert result['total']==len(xyz) and len(result['points'])==1500
    assert abs(result['origin'][0]-405010)<.2 and abs(result['origin'][2]-624)<.2
    if ext!='e57':assert result['points'][0][3]==255
    print(ext,result['total'],'puntos, origen y muestreo correctos')
matches=api(op='rag',query='Cerchas Truss Designer')['matches']
assert 'truss' in matches[0]['source'].lower() and int(matches[0]['page'])>0
print('RAG local',matches[0]['topic'])
