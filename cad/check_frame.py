"""Independent static verification only. Needs openseespy in a separate Python 3.12 environment."""
import json,sys,math
from openseespy import opensees as op

def cross(a,b):
    return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def unit(a):
    return [v/math.hypot(*a) for v in a]
def dot(a,b):
    return sum(x*y for x,y in zip(a,b))
def solve(frame):
    op.wipe()
    op.model('basic','-ndm',3,'-ndf',6)
    xyz={n['id']:n['xyz'] for n in frame['nodes']}
    for n in frame['nodes']:
        op.node(n['id'],*n['xyz'])
        if 'fixed' in n:
            op.fix(n['id'],*[int(v) for v in n['fixed']])
    axes={}
    for m in frame['members']:
        x=unit([b-a for a,b in zip(xyz[m['a']],xyz[m['b']])])
        up=m.get('up',[1.,0.,0.] if abs(x[2])>.999999 else [0.,0.,1.])
        y=unit(cross(up,x))
        axes[m['id']]=[x,y,cross(x,y)]
        op.geomTransf('Linear',m['id'],*up)
        op.element('elasticBeamColumn',m['id'],m['a'],m['b'],m['A'],m['E'],m['G'],m['J'],m['Iy'],m['Iz'],m['id'])
    op.timeSeries('Linear',1)
    op.pattern('Plain',1,1)
    for l in frame['loads']:
        f=frame['factors'].get(l.get('case'),1.)
        w=[v*f for v in l['vector']]
        if 'node' in l: op.load(l['node'],*w)
        else:
            assert 'end' not in l
            i=l['member']
            x,y,z=axes[i]
            op.eleLoad('-ele',i,'-type','-beamUniform',dot(y,w),dot(z,w),dot(x,w))
    op.constraints('Plain')
    op.numberer('RCM')
    op.system('BandGeneral')
    op.integrator('LoadControl',1.)
    op.algorithm('Linear')
    op.analysis('Static')
    assert op.analyze(1)==0
    op.reactions()
    return {'version':op.version(),'nodes':[dict(u=op.nodeDisp(n),reaction=op.nodeReaction(n)) for n in xyz],
            'members':[op.eleResponse(m['id'],'localForce') for m in frame['members']]}
json.dump([solve(f) for f in json.load(sys.stdin)],sys.stdout)
