"""Classify cropped CAD marks independently from coloured line connectivity."""
import random, math, json, hashlib
import cv2 as cv
import torch
from torch import nn
import numpy as np
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'weights'
labels=['other','inspection','grate','outlet']
def net():
    return nn.Sequential(nn.Conv2d(1,8,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(8,16,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Flatten(),nn.Linear(16*6*6,36),nn.ReLU(),nn.Linear(36,4))
def examples(n,seed):
    r=random.Random(seed);ri=r.randint
    marks=[]
    for i in range(n):
        k=i%4
        m=np.zeros((56,56),np.uint8)
        a,b,c,d=ri(2,8),ri(2,8),ri(47,54),ri(47,54)
        w=ri(1,4)
        def line(p,q,width=w):cv.line(m,p,q,ri(175,255),width,cv.LINE_AA)
        def box(t=0):cv.rectangle(m,(a+t,b+t),(c-t,d-t),ri(145,255),w,cv.LINE_AA)
        if k in [1,2,3]:box()
        if k==1:
            t=ri(0,4)
            for x1,x2 in [(a+t,c-t),(c-t,a+t)]:
                if r.random()<.54:line((x1,b+t),(x2,d-t))
                else:
                    for f in [0,.37,.83]:
                        p=lambda z:(round(x1+z*(x2-x1)),round(b+t+z*(d-b-2*t)))
                        line(p(f),p(f+.16),ri(1,4))
            if r.random()<.55:line((0,28),(55,28),ri(7,14))
            if ri(0,1):box(3)
        if k==2:
            if ri(0,1):box(5)
            pitch=ri(2,11)
            for x in range(a+pitch,c,pitch):line((x,b),(x,d),ri(1,3))
            if r.random()<.65:
                for y in [b,d]:line((a,y),(c,y),ri(4,17))
                if ri(0,1):cv.rectangle(m,(0,ri(18,26)),(55,ri(30,40)),0,-1)
            if ri(0,1):line((a,28),(c,28),ri(2,8))
        if k==3:
            box(ri(4,10))
            if ri(0,1):line((a+6,b+6),(c-6,d-6))
            if ri(0,1):cv.circle(m,(28,28),ri(2,9),220,w)
        if k==0:
            s=ri(0,6)
            if s==0:line((0,14),(55,14))
            if s==1:cv.circle(m,(28,28),ri(17,26),240,w)
            if s==2:cv.putText(m,str(ri(1,999)),(0,35),0,.8,230,w)
            if s==3:cv.rectangle(m,(a,b),(c,d),255,-1)
            if s==6:line((0,28),(55,28),ri(18,50))
            if s==4:
                for u in range(0,56,ri(4,12)):line((u,0),(u,55))
            for _ in range(ri(0,3)):line((ri(0,55),0),(ri(0,55),55))
        for _ in range(ri(0,2)):
            q=ri(17,37);line((q,ri(18,38)),(ri(0,55),r.choice([0,55])),ri(2,10))
        if r.random()<.54:line((0,ri(23,33)),(55,ri(23,33)),ri(2,12))
        if k!=2:m=np.rot90(m,ri(0,3))
        if ri(0,1):m=cv.threshold(m,ri(50,150),255,cv.THRESH_BINARY)[1]
        if r.random()<.28:m=cv.resize(m,(ri(14,32),ri(10,36)),interpolation=cv.INTER_AREA)
        m=cv.resize(m,(24,24),interpolation=cv.INTER_AREA)
        if r.random()<.4:m=cv.GaussianBlur(m,(3,3),.65)
        marks.append(m)
    return torch.from_numpy(np.stack(marks)[:,None]).float()/255,torch.arange(n)%4
def train():
    torch.set_num_threads(3);torch.manual_seed(301)
    x,y=examples(14400,83922);tx,ty=examples(1600,361128)
    m=net();opt=torch.optim.AdamW(m.parameters(),lr=.002)
    for epoch in range(10):
        for j in torch.randperm(len(x)).split(128):
            loss=nn.functional.cross_entropy(m(x[j]),y[j])
            opt.zero_grad();loss.backward();opt.step()
    torch.save(m.state_dict(),out/'drain.pt')
    with torch.no_grad():
        pred=m(tx).argmax(1)
        cm=torch.bincount(ty*4+pred,minlength=16).reshape(4,4)
        report=dict(training=len(y),test=len(ty),trainingSeed=83922,testSeed=361128,accuracy=float((ty==pred).float().mean()),classes=labels,confusion=cm.tolist(),sha256=hashlib.sha256((out/'drain.pt').read_bytes()).hexdigest())
        (out/'drain-test.json').write_text(json.dumps(report,indent=2))
        print(report)
if __name__=='__main__':train()

def recognize(img,regions):
    if not (out/'drain.pt').exists():return []
    m=net()
    m.load_state_dict(torch.load(out/'drain.pt',map_location='cpu',weights_only=True))
    m.eval()
    h,w=img.shape[:2];u=min(h,w)
    proposals=[]
    def propose(mask,box,scope):
        x,y,X,Y=box
        if not (0<=x<X<=w and 0<=y<Y<=h):return
        W,H=X-x,Y-y
        pad=max(1,int(W*.06));r=max(1,int(H*.06))
        roi=mask[max(0,y-r):min(h,Y+r),max(0,x-pad):min(w,X+pad)]
        if H>W*1.6:roi=roi.T
        chip=cv.resize(roi,(24,24),interpolation=cv.INTER_AREA)
        proposals.append((chip,box,scope))
    b,g,r=cv.split(img.astype(np.int16))
    black=((np.maximum.reduce([r,g,b])-np.minimum.reduce([r,g,b])<52)&(r+g+b<550)).astype(np.uint8)*255
    for v in regions:
        if v['label']=='fixture' and v['votes']>=2 and v['score']>.56:
            propose(black,v['rect'],'fixture')
    chroma=[('red',(r>145)&(r-g>68)&(r-b>55)),('yellow',(r>175)&(g>165)&(np.minimum(r,g)-b>67)),('blue',(b>95)&(b-np.maximum(r,g)>38))]
    for color,ink in chroma:
        mask=ink.astype(np.uint8)*255
        for vertical in [True,False]:
            c=mask if vertical else mask.T
            L=max(10,int(u*.015))
            lines=cv.morphologyEx(cv.morphologyEx(c,cv.MORPH_CLOSE,np.ones((4,1),np.uint8)),cv.MORPH_OPEN,np.ones((L,1),np.uint8))
            _,_,stats,_=cv.connectedComponentsWithStats(lines)
            for x,y,t,l,n in cv.connectedComponentsWithStats(cv.morphologyEx(lines,cv.MORPH_CLOSE,np.ones((1,max(4,int(u*.008))),np.uint8)))[2][1:]:
                roi=mask[y:y+l,x:x+t] if vertical else mask[x:x+t,y:y+l]
                if l>u*.05 and .04<t/l<.28 and t>u*.01 and .31<np.mean(roi)/255<.94:
                    box=[x,y,x+t,y+l] if vertical else [y,x,y+l,x+t]
                    propose(mask,list(map(int,box)),color)
            marks=sorted((int(x+t/2),int(y),int(y+l),int(t)) for x,y,t,l,n in stats[1:] if t<.24*l)
            for i,(x,y,Y,t) in enumerate(marks):
                for X,b0,b1,s in marks[i+1:]:
                    width=X-x;length=min(Y,b1)-max(y,b0)
                    if width>u*.11:break
                    if width<max(5,t+s) or length<.74*max(Y-y,b1-b0):continue
                    if not (.67<width/length<1.46 or .04<width/length<.26):continue
                    box=[x,max(y,b0),X,min(Y,b1)]
                    if not vertical:box=[box[1],box[0],box[3],box[2]]
                    propose(mask,box,color)
            # Tight marks with irregular internal marks and interrupted parallel sides.
            kernel=cv.getStructuringElement(cv.MORPH_RECT,(3,max(3,int(u*.006))))
            for x,y,t,l,n in cv.connectedComponentsWithStats(cv.morphologyEx(c,cv.MORPH_CLOSE,kernel))[2][1:]:
                if l>u*.045 and .045<t/l<.28 and n/(t*l)>.35:
                    box=[x,y,x+t,y+l] if vertical else [y,x,y+l,x+t]
                    propose(mask,list(map(int,box)),color)
    if not proposals:return []
    with torch.inference_mode():
        inp=torch.from_numpy(np.stack([v[0] for v in proposals])[:,None]).float()/255
        scores=m(inp).softmax(1).numpy()
    found=[]
    for (_,box,source),row in zip(proposals,scores):
        k=int(row.argmax())
        found.append(dict(label=labels[k],score=round(float(row[k]),3),rect=box,color=source))
    return sorted(found,key=lambda r:-r['score'])

