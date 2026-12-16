"""Local BIM processors. Input and output are one UTF-8 JSON object each."""
from pathlib import Path
import tempfile, json, sys, base64, math, contextlib

def audit(q,folder):
    import ifcopenshell as ifc
    import ifcopenshell.util.element as element
    from ifctester import ids
    from defusedxml.ElementTree import fromstring
    xml=q['ids'].encode('utf-8')
    fromstring(xml,forbid_dtd=True,forbid_entities=True,forbid_external=True)
    file=folder/'reglas.ids'
    file.write_bytes(xml)
    rules=ids.open(str(file),validate=True)
    model=ifc.file.from_string(q['ifc'])
    if model.schema_identifier not in ('IFC4','IFC4X3_ADD2','IFC2X3'):
        raise ValueError('Esquema IFC sin soporte IDS')
    rules.validate(model,should_filter_version=True)
    reports=[]
    for spec in rules.specifications:
        compatible=model.schema_identifier in spec.ifcVersion
        fails=[]
        for req in spec.requirements:
            for failure in req.failures:
                obj=failure['element']
                ps=getattr(req,'propertySet',None)
                key=getattr(req,'baseName',None)
                wanted=getattr(req,'value',None)
                fixable=(type(req).__name__=='Property' and type(ps)==str and type(key)==str
                         and type(wanted)==str and req.cardinality=='required'
                         and req.dataType in (None,'IFCLABEL','IFCTEXT','IFCIDENTIFIER'))
                fails.append(dict(guid=obj.GlobalId,entity=obj.is_a(),name=obj.Name,step=obj.id(),
                      reason=str(failure['reason']),facet=type(req).__name__,pset=ps if type(ps)==str else '',
                      key=key if type(key)==str else '',expected=wanted if fixable else None,dataType=getattr(req,'dataType',None)))
        reports.append(dict(name=spec.name,applicable=len(spec.applicable_entities),
                passed=bool(spec.status) if compatible else None,compatible=compatible,failures=fails))
    return dict(schema=model.schema_identifier,specifications=reports,
                passed=bool(reports) and all(t['passed'] is True for t in reports))

def civil_axis(model,align,line):
    import ifcopenshell.util.unit as unit
    import ifcopenshell.util.alignment as util
    name=str(line['name'])
    angle=unit.calculate_unit_scale(model,"PLANEANGLEUNIT")
    metres=unit.calculate_unit_scale(model)
    if not name.strip() or len(name)>90 or not 1<=len(line['plan'])<=600 or not 1<=len(line['profile'])<=600:
        raise ValueError('Nombre o número de tramos no válido.')
    axis=align.create(model,name,include_vertical=True)
    horizontal=align.get_horizontal_layout(axis)
    vertical=align.get_vertical_layout(axis)
    distance=0.
    for r in line['plan']:
        x,y,a,r0,r1,L=[float(r[k]) for k in ('x','y','a','r0','r1','L')]
        if not all(map(math.isfinite,(x,y,a,r0,r1,L))) or L<.001 or abs(distance-r['s'])>1e-6 or r0*r1<0:
            raise ValueError('Tramo horizontal no válido.')
        kind=('CIRCULARARC' if r0 else 'LINE') if r0==r1 else 'CLOTHOID'
        p=model.createIfcCartesianPoint((x/metres,y/metres))
        dp=model.createIfcAlignmentHorizontalSegment(StartPoint=p,StartDirection=a/angle,
            StartRadiusOfCurvature=r0/metres,EndRadiusOfCurvature=r1/metres,
            SegmentLength=L/metres,PredefinedType=kind)
        align.create_layout_segment(model,horizontal,dp)
        distance+=L
    along=0.
    for v in line['profile']:
        g,h,z,L=[float(v[k]) for k in ('g','h','z','L')]
        if not all(map(math.isfinite,(g,h,z,L))) or L<.001 or abs(v['s']-along)>1e-6:
            raise ValueError('Tramo vertical no válido.')
        dp=model.createIfcAlignmentVerticalSegment(StartDistAlong=along/metres,
            HorizontalLength=L/metres,StartHeight=z/metres,StartGradient=g,EndGradient=h,
            RadiusOfCurvature=None if g==h else L/(h-g)/metres,
            PredefinedType='CONSTANTGRADIENT' if g==h else 'PARABOLICARC')
        align.create_layout_segment(model,vertical,dp)
        along+=L
    if abs(distance-along)>1e-6:
        raise ValueError('La longitud horizontal no coincide con la rasante.')
    station=float(line.get('station',0))/metres
    if not math.isfinite(station):
        raise ValueError('Origen de PK no válido.')
    align.add_stationing_referent(model,name+' '+util.station_as_string(model,station),axis,0.,station)
    return axis

def alignment(q,folder):
    import ifcopenshell as ifc
    import ifcopenshell.api.alignment as align
    import ifcopenshell.api.context,ifcopenshell.api.aggregate
    model=ifc.file.from_string(q['ifc'])
    if model.schema_identifier!='IFC4X3_ADD2':
        raise ValueError('Los ejes requieren IFC4X3_ADD2.')
    site=model.by_type('IfcSite')[0]
    for line in q['lines']:
        if 'plan' in line:
            axis=civil_axis(model,align,line)
            ifcopenshell.api.aggregate.assign_object(model,products=[axis],relating_object=site)
            continue
        pts=line['points']
        if not (2<=len(pts)<=10000 and all(len(p)==2 and all(math.isfinite(x) for x in p) for p in pts)):
            raise ValueError('Trazado no válido.')
        if any(math.dist(a,b)<0.001 for a,b in zip(pts,pts[1:])):
            raise ValueError('Puntos del eje coincidentes.')
        radii=line.get('radii',[0.]*(len(pts)-2))
        if len(radii)!=len(pts)-2 or not all(math.isfinite(r) and r>=0 for r in radii):
            raise ValueError('Se requiere un radio no negativo por vértice interior.')
        axis=align.create_by_pi_method(model,line['name'],pts,radii,start_station=float(line.get('station',0)))
        ifcopenshell.api.aggregate.assign_object(model,products=[axis],relating_object=site)
        if not axis.Representation:
            align.create_representation(model,alignment=axis)
    return dict(ifc=model.to_string(),axes=len(model.by_type('IfcAlignment')))

def bcf(q,folder):
    from bcf.v3.bcfxml import BcfXml
    import numpy as np
    import uuid,zipfile
    bundle=BcfXml.create_new(project_name=q['name'])
    for row in q['issues']:
        topic=bundle.add_topic(str(row['title']),str(row.get('description') or ''),q['author'],'Issue',row.get('status') or 'Open')
        t=topic.topic
        if row.get('bcfGuid'):
            guid=str(uuid.UUID(row['bcfGuid']))
            old=t.guid
            t.guid=guid
            bundle.topics[guid]=bundle.topics.pop(old)
        t.assigned_to=row.get('assignee') or None
        t.priority=row.get('priority') or None
        if row.get('guids'):
            topic.add_viewpoint_from_point_and_guids(np.array(row['point'],dtype=float),*row['guids'])
    target=folder/'coordinacion.bcf'
    bundle.save(target)
    return {'archive':base64.b64encode(target.read_bytes()).decode('ascii')}

def scan(q,folder):
    import numpy as np
    ext=q['ext'].lower()
    if ext not in ['las','laz','e57']:raise ValueError('Formato desconocido.')
    f=folder/('cloud.'+ext)
    f.write_bytes(base64.b64decode(q['data'],validate=True))
    maximum=min(250000,max(int(q.get('limit',50000)),1000))
    def arrays():
        if ext=='e57':
            import pye57
            with pye57.E57(str(f)) as cloud:
                for i in range(cloud.scan_count):
                    p=cloud.read_scan(i,colors=True,ignore_missing_fields=True,transform=True)
                    yield np.column_stack([p['cartesian'+k] for k in 'XYZ']),np.column_stack([p['color'+k] for k in ('Red','Green','Blue')]) if 'colorRed' in p else None
        else:
            import laspy
            with laspy.open(f) as cloud:
                for p in cloud.chunk_iterator(200000):
                    yield np.column_stack([p.x,p.y,p.z]), np.column_stack([p.red,p.green,p.blue]) if hasattr(p,'red') else None
    samples=priorities=None
    n=0
    lo=np.full(3,np.inf);hi=-lo
    rng=np.random.default_rng(42)
    for xyz,rgb in arrays():
        valid=np.isfinite(xyz).all(axis=1)
        a=xyz[valid]
        if not a.size:continue
        lo=np.minimum(lo,a.min(axis=0));hi=np.maximum(hi,a.max(axis=0))
        n+=len(a)
        if rgb is not None:
            c=rgb[valid]
            if c.max()>255:c=c/257
            a=np.column_stack([a,c])
        scores=rng.random(len(a))
        if samples is not None:
            if samples.shape[1]!=a.shape[1]:samples=samples[:,:3];a=a[:,:3]
            a=np.vstack([samples,a]);scores=np.concatenate([priorities,scores])
        idx=np.argpartition(scores,min(maximum,len(a))-1)[:maximum]
        samples=a[idx];priorities=scores[idx]
    if n==0:raise ValueError('Nube de puntos vacía.')
    ctr=(lo+hi)/2;ctr[2]=lo[2]
    samples[:,:3]-=ctr
    samples[:,[1,2]]=samples[:,[2,1]];samples[:,2]*=-1
    return dict(total=n,origin=ctr.tolist(),span=(hi-lo).tolist(),points=samples.round(5).tolist())

def rag(q,t):
    sys.path.insert(0,str(Path(__file__).parent/'ai'))
    from hybrid import build, INDEX, retrieve
    if q.get('action')=='reindex':
        return {'index':build()}
    if INDEX.exists():
        return {'matches':retrieve(q['query'],int(q.get('limit',3)))}
    from rag_local import search
    return {'matches':search(q['query'],int(q.get('limit',3))),'legacy':True}

if __name__=='__main__':
    q=json.load(sys.stdin)
    try:
        with tempfile.TemporaryDirectory() as t,contextlib.redirect_stdout(sys.stderr):
            reply={'ids':audit,'alignment':alignment,'bcf':bcf,'scan':scan,'rag':rag}[q['op']](q,Path(t))
        print(json.dumps({'ok':True,**reply},allow_nan=False,ensure_ascii=True))
    except Exception as e:
        print(json.dumps({'ok':False,'error':str(e)[:800]}))

