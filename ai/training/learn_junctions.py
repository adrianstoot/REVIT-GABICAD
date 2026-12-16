"""Train a radial classifier for local pipe topology, without drawings or text prompts."""
from pathlib import Path
import cv2 as cv
import torch
from torch import nn
import numpy as np
import random, math, hashlib, json
root=Path(__file__).resolve().parents[2]
labels=['end','straight','elbow','branch','cross','symbol']
# Pixel sampling shared with src/ai-routing.js. Grid is relative to the plotted stroke, never to pipe DN.
grid=np.array([[[[math.cos(a)*r-math.sin(a)*s,math.sin(a)*r+math.cos(a)*s] for s in (-.22,0,.22)] for r in (1.55,2.4,3.4,4.6)] for a in np.arange(8)*math.pi/4])
def dataset(seed,n):
    rng=random.Random(seed)
    buf=np.zeros((n,32),dtype=np.float32);y=np.arange(n)%len(labels)
    for i,k in enumerate(y):
        im=np.zeros((112,112),np.uint8)
        size=rng.randint(3,9)
        c=np.array([56,56])
        origin=c+np.rint(np.array([rng.uniform(-.25,.25),rng.uniform(-.25,.25)])*size).astype(int)
        base=rng.randint(0,7)
        arms=[[0],[0,4],[0,rng.choice([1,2,3,5,6,7])],[0,4,rng.choice([1,2,3,5,6,7])],[0,4,2,6],[]][k]
        for j in arms:
            a=(base+j)*math.pi/4+rng.uniform(-.032,.032)
            p=origin+np.rint(np.array([math.cos(a),math.sin(a)])*size*rng.uniform(3.1,14)).astype(int)
            cv.line(im,origin,p,255,max(1,round(size*rng.uniform(.68,1.22))))
        if k==5:
            r=int(size*rng.uniform(1,4))
            if rng.random()<.5:cv.rectangle(im,origin-r,origin+r,255,max(1,size//2))
            else:cv.circle(im,origin,r,255,rng.choice([-1,1,2]))
        if rng.random()<.26:
            a=rng.uniform(0,math.pi)
            offset=np.array([-math.sin(a),math.cos(a)])*rng.uniform(-3,3)*size
            vec=np.array([math.cos(a),math.sin(a)])*60
            cv.line(im,np.rint(c+offset-vec).astype(int),np.rint(c+offset+vec).astype(int),rng.choice([0,0,255]),max(1,size//2))
        points=np.rint(c+grid*size*rng.uniform(.82,1.16)).astype(int)
        buf[i]=(im[points[:,:,:,1],points[:,:,:,0]]/255).mean(2).ravel()
    return torch.from_numpy(buf),torch.from_numpy(y).long()

if __name__=='__main__':
    torch.manual_seed(7337);torch.set_num_threads(3)
    x,y=dataset(77128,24000);a,b=dataset(71941,2400)
    net=nn.Sequential(nn.Linear(32,48),nn.ReLU(),nn.Linear(48,24),nn.ReLU(),nn.Linear(24,len(labels)))
    opt=torch.optim.AdamW(net.parameters(),lr=.004)
    for epoch in range(24):
        for j in torch.randperm(len(x)).split(256):
            loss=nn.functional.cross_entropy(net(x[j]),y[j])
            opt.zero_grad();loss.backward();opt.step()
    layers=[{'weights':m.weight.detach().numpy().astype(float).round(6).tolist(),'bias':m.bias.detach().numpy().astype(float).round(6).tolist()} for m in net if isinstance(m,nn.Linear)]
    out='// Generated locally by ai/training/learn_junctions.py\nexport const routingNet='+json.dumps(dict(labels=labels,layers=layers),separators=(',',':'))+'\n'
    model=root/'src/ai-routing-weights.js'
    model.write_bytes(out.encode())
    with torch.no_grad():
        pred=net(a).argmax(1)
        cm=torch.bincount(b*len(labels)+pred,minlength=len(labels)**2).reshape(len(labels),-1)
        report=dict(training=len(y),test=len(b),trainingSeed=77128,testSeed=71941,accuracy=float((pred==b).float().mean()),classes=labels,confusion=cm.tolist(),sha256=hashlib.sha256(model.read_bytes()).hexdigest())
        (root/'ai/weights/junction-test.json').write_text(json.dumps(report,indent=2))
        print(report)
