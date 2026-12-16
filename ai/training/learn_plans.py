"""Train an image-only floor-plan component segmenter from independent labelled CAD specimens."""
import json, random, math, sys, time, hashlib
from pathlib import Path
import cv2 as cv
import numpy as np
import torch
from torch import nn
import torch.nn.functional as F

ROOT=Path(__file__).resolve().parents[1]
LABELS=['background','wall','stair','lift','door','fixture','network']
def specimen(seed,side=224):
    # Image and truth are rendered from the same primitives, never read from a real project.
    r=random.Random(seed)
    ri=r.randint
    sheet=np.full((side,side,3),ri(242,255),np.uint8)
    truth=np.zeros((side,side),np.uint8)
    ink=ri(10,95)
    col=(ink,ink,ink)
    def line(p,q,th=1,c=col):
        cv.line(sheet,p,q,c,th,cv.LINE_AA)
    def tag(p,q,th,c):
        cv.line(truth,p,q,c,th)
    def rect(p,q,th=1,c=col):
        cv.rectangle(sheet,p,q,c,th,cv.LINE_AA)
    def zone(p,q,t):
        cv.rectangle(truth,p,q,t,-1)
    def wall(p,q,t):
        if p==q:return
        dst=np.subtract(q,p)
        norm=np.linalg.norm(dst)
        n=np.array([-dst[1],dst[0]])*t/(2*norm)
        poly=np.round([p+n,q+n,q-n,p-n]).astype(np.int32)
        val=r.choice([250,245,251,255,255,255,235,220,175,55])
        cv.fillConvexPoly(sheet,poly,(val,)*3)
        cv.polylines(sheet,[poly],True,col,1,cv.LINE_AA)
        cv.fillConvexPoly(truth,poly,1)
    def turn(p,c,rot):
        x,y=p
        return [(x,y),(-y,x),(-x,-y),(y,-x)][rot][0]+c[0],[(x,y),(-y,x),(-x,-y),(y,-x)][rot][1]+c[1]
    def symbol(k,c,rot):
        size=ri(24,56)
        def xy(x,y):return turn((round(x*size),round(y*size)),c,rot)
        def edge(a,b,t=1):line(xy(*a),xy(*b),t)
        if k==2:
            end=r.choice([.12,.25,.35])
            zone(xy(-.5,-.4),xy(.5,.4),2)
            rect(xy(-.5,-.4),xy(.5,.4))
            steps=ri(5,11)
            for i in range(steps+1):
                x=-.5+(.5+end)*i/steps
                edge((x,-.4),(x,.4))
            edge((-.5,-.02),(end,-.02));edge((-.5,.02),(end,.02))
            for a,b in [((-.48,-.2),(.37,-.2)),((.37,-.2),(.37,.2)),((.37,.2),(-.48,.2)),((-.48,.2),(-.36,.1)),((-.48,.2),(-.36,.3))]:
                edge(a,b)
        if k==3:
            zone(xy(-.5,-.5),xy(.5,.5),3)
            for d in [.5,.425,.32,.28]:rect(xy(-d,-d),xy(d,d))
            edge((-.25,.35),(.25,.35),2)
            if r.random()>.65:edge((-.28,-.28),(.28,.28));edge((-.28,.28),(.28,-.28))
        if k==4:
            length=ri(17,39);w=ri(3,7)
            def xy(x,y):return turn((round(x*length),round(y*length)),c,rot)
            wall(xy(-.85,0),xy(0,0),w);wall(xy(1,0),xy(1.7,0),w)
            zone(xy(0,0),xy(1,1),4)
            edge((0,0),(0,1),2)
            for j in range(16):
                a=j*math.pi/32;b=(j+1)*math.pi/32
                edge((math.cos(a),math.sin(a)),(math.cos(b),math.sin(b)))
        if k==5:
            size=ri(14,32);zone(xy(-.36,-.48),xy(.36,.48),5)
            if r.random()<.54:
                for t in (0,.08):rect(xy(-.35+t,-.45+t),xy(.35-t,.45-t))
                edge((-.26,-.37),(.26,.37))
            else:
                rect(xy(-.34,-.48),xy(.34,-.24))
                for scale in (.3,.2):
                    cv.ellipse(sheet,c,(round(size*scale),round(size*scale*.77)),rot*90+90,0,360,col,1,cv.LINE_AA)
    # Dimension strings, site boundaries, title blocks, dashed axes and leaders are distractors.
    for j in range(ri(1,6)):
        p=(ri(0,side),ri(0,side));q=(ri(0,side),p[1]) if ri(0,1) else (p[0],ri(0,side))
        line(p,q)
        line((p[0]-3,p[1]-3),(p[0]+3,p[1]+3))
    for j in range(ri(2,7)):
        mark=r.choice(['P-02','LOCAL','PLANTA','DN','N.P.T.',str(round(r.uniform(.1,22),2))])
        cv.putText(sheet,mark,(ri(-25,side-10),ri(8,side)),cv.FONT_HERSHEY_SIMPLEX,r.uniform(.22,.45),(100,100,100),1,cv.LINE_AA)
    for j in range(ri(0,4)):
        x=ri(0,side);y=ri(0,side)
        if ri(0,1):cv.circle(sheet,(x,y),ri(4,17),col,1,cv.LINE_AA)
        else:
            for a in range(0,side,15):line((a,y),(a+7,y),1,(100,100,100))
    x0,y0=ri(-32,53),ri(-32,53);x1,y1=side-ri(-32,56),side-ri(-32,56)
    t=ri(3,12)
    dx=ri(30,84) if r.random()<.48 else 0
    boundary=[(x0,y0),(x1,y0),(x1,y1),(x0+dx,y1),(x0,y1-dx),(x0,y0)]
    for p,q in zip(boundary,boundary[1:]):wall(p,q,t)
    x,y=ri(62,160),ri(62,160)
    if r.random()>.15:wall((x,y0),(x,y1),ri(3,9))
    wall((x0,y),(r.choice([x,x1]),y),ri(3,9))
    if r.random()<.3:wall((x,y),(x1,y1),ri(3,11))
    for j in range(ri(1,5)):
        k=ri(2,5);cx=ri(15,side-15);cy=ri(15,side-15)
        symbol(k,(cx,cy),ri(0,3))
    for j in range(ri(0,4)):
        color=r.choice([(10,15,243),(0,242,242),(216,55,12),(30,155,25)])
        x,y=ri(10,side-15),ri(12,side-15);w=ri(2,7)
        a,b=((0,y),(side,y)) if ri(0,1) else ((x,0),(x,side))
        for p,q in [(a,b),((x,y),(x+50,y-50))]:
            line(p,q,w,color);tag(p,q,w,6)
    if r.random()>.3:
        sheet=cv.imdecode(cv.imencode('.jpg',sheet,[cv.IMWRITE_JPEG_QUALITY,ri(50,96)])[1],1)
    return sheet,truth

def block(a,b):
    return nn.Sequential(nn.Conv2d(a,b,3,padding=1,bias=False),nn.BatchNorm2d(b),nn.ReLU(),
                         nn.Conv2d(b,b,3,padding=1,bias=False),nn.BatchNorm2d(b),nn.ReLU())
class Reader(nn.Module):
    def __init__(self):
        super().__init__()
        self.e1=block(3,12);self.e2=block(12,20);self.e3=block(20,32);self.e4=block(32,48)
        self.d3=block(80,32);self.d2=block(52,20);self.d1=block(32,16)
        self.out=nn.Conv2d(16,len(LABELS),1)
    def forward(self,x):
        pool=lambda a:F.max_pool2d(a,2)
        cat=lambda a,b:torch.cat([a,F.interpolate(b,scale_factor=2,mode='nearest')],dim=1)
        a=self.e1(x);b=self.e2(pool(a));c=self.e3(pool(b));e=self.e4(pool(c))
        return self.out(self.d1(cat(a,self.d2(cat(b,self.d3(cat(c,e)))))))
def train():
    device='cuda' if torch.cuda.is_available() else 'cpu'
    torch.manual_seed(5523);torch.set_num_threads(4)
    torch.backends.cudnn.benchmark=True
    print(device,torch.cuda.get_device_name() if device=='cuda' else 'cpu',flush=True)
    net=Reader().to(device)
    dr=ROOT/'weights';dr.mkdir(exist_ok=True)
    count=int(sys.argv[1]) if len(sys.argv)>1 else 3200
    epochs=int(sys.argv[2]) if len(sys.argv)>2 else 6
    bs=16
    opt=torch.optim.AdamW(net.parameters(),lr=.002)
    lr=torch.optim.lr_scheduler.OneCycleLR(opt,max_lr=.003,epochs=epochs,steps_per_epoch=count//bs,pct_start=.1)
    loss=nn.CrossEntropyLoss(weight=torch.tensor([.26,1.,2.,3.,3.,4.,.7],device=device))
    rng=np.random.default_rng(411)
    traincases=[specimen(i) for i in range(count)]
    valid=[specimen(800000+i) for i in range(160)]
    print('Independent procedural samples',count,len(valid),flush=True)
    def load(batch):
        x,y=map(np.stack,zip(*batch))
        return 1-torch.from_numpy(x).to(device).permute(0,3,1,2).float()/255,torch.from_numpy(y).to(device).long()
    def metrics():
        net.eval()
        cm=np.zeros((7,7),dtype=np.int64)
        with torch.no_grad():
            for i in range(0,len(valid),bs):
                x,y=load(valid[i:i+bs]);z=net(x).argmax(1)
                cm+=np.bincount((7*y+z).flatten().cpu().numpy(),minlength=49).reshape(7,7)
        return dict(zip(LABELS,(np.diag(cm)/(cm.sum(0)+cm.sum(1)-np.diag(cm)+1e-8)).round(5).tolist()))
    report=dict(train=count,validation=len(valid),firstSeed=0,validationSeed=800000,device=device,initialIoU=metrics(),epochs=[])
    best=0
    for epoch in range(epochs):
        start=time.time();net.train();order=rng.permutation(count)
        for i in range(0,count,bs):
            x,y=load([traincases[j] for j in order[i:i+bs]])
            opt.zero_grad(set_to_none=True)
            out=net(x)
            val=loss(out,y);val.backward();opt.step();lr.step()
            if i%800==0:print(epoch,i,round(val.item(),4),flush=True)
        iou=metrics();epochStats=dict(epoch=epoch+1,IoU=iou,seconds=round(time.time()-start,1))
        report['epochs'].append(epochStats);print(epochStats,flush=True)
        score=np.mean(list(iou.values())[1:])
        if score>best:
            best=score;report['best']=epoch+1
            torch.save(net.state_dict(),dr/'floorplan.pt')
            report['sha256']=hashlib.sha256((dr/'floorplan.pt').read_bytes()).hexdigest()
        (dr/'floorplan-training.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':train()

