"""Independent synthetic test. Never loads feedback, user files or training samples."""
from learn_plans import ROOT, LABELS, Reader, specimen
import cv2 as cv
import torch
import numpy as np
import json, hashlib

def evaluate(model,seed,n,degraded=False):
    cm=np.zeros((len(LABELS),len(LABELS)),np.int64)
    with torch.inference_mode():
        for i in range(0,n,8):
            batch=[]
            for j in range(i,min(i+8,n)):
                sheet,truth=specimen(seed+j)
                if degraded:
                    rng=np.random.default_rng(seed+j)
                    t=cv.getRotationMatrix2D((112,112),rng.uniform(-5,5),rng.uniform(.8,1.3))
                    sheet=cv.warpAffine(sheet,t,(224,224),borderValue=(255,255,255))
                    truth=cv.warpAffine(truth,t,(224,224),flags=cv.INTER_NEAREST)
                    sheet=cv.GaussianBlur(sheet,(3,3),.55)
                    sheet=np.clip(sheet.astype(float)+rng.normal(0,6,sheet.shape),0,255).astype(np.uint8)
                    sheet=cv.imdecode(cv.imencode('.jpg',sheet,[cv.IMWRITE_JPEG_QUALITY,62])[1],1)
                batch.append((sheet,truth))
            x,y=map(np.stack,zip(*batch))
            z=model(1-torch.from_numpy(x).permute(0,3,1,2).float()/255).argmax(1).numpy()
            cm+=np.bincount((len(LABELS)*y+z).flatten(),minlength=cm.size).reshape(cm.shape)
    scores=np.diag(cm)/(cm.sum(0)+cm.sum(1)-np.diag(cm)+1e-8)
    return dict(firstSeed=seed,samples=n,IoU=dict(zip(LABELS,scores.round(4).tolist())),
                meanForegroundIoU=round(float(scores[1:].mean()),4),confusion=cm.tolist())

if __name__=='__main__':
    torch.set_num_threads(3)
    weights=ROOT/'weights/floorplan.pt'
    net=Reader()
    net.load_state_dict(torch.load(weights,map_location='cpu',weights_only=True))
    net.eval()
    report=dict(sha256=hashlib.sha256(weights.read_bytes()).hexdigest(),
                test=evaluate(net,1100000,200),degraded=evaluate(net,1200000,200,True))
    (ROOT/'weights/floorplan-test.json').write_text(json.dumps(report,indent=2))
    for k in ('test','degraded'):
        print(k,report[k]['IoU'],report[k]['meanForegroundIoU'])

