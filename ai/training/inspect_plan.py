"""Local inference. Reads one unlabelled raster, returns pixel geometry only."""
import base64, json, sys, hashlib
import numpy as np
import cv2 as cv
import torch
from symbols import verify
from drain_symbols import recognize
from learn_plans import Reader, ROOT, LABELS

def contours(mask,border):
    k=cv.getStructuringElement(cv.MORPH_RECT,(border,border))
    binary=cv.morphologyEx(mask.astype(np.uint8),cv.MORPH_CLOSE,k)
    return cv.findContours(binary,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]

def candidates(p,sx,sy):
    # Test each detection at the scale of the symbols used in training.
    for i in [2,3,4,5]:
        prob=p[:,:,i]
        for c in contours(prob>.5,3):
            x,y,a,b=cv.boundingRect(c)
            if min(a,b)<(7 if i==5 else 12) or max(a,b)>min(a,b)*(2 if i==2 else 1.65):continue
            if cv.contourArea(c)<a*b*.41:continue
            if max(a,b)>{2:75,3:70,4:58,5:38}[i]:continue
            score=float(prob[y:y+b,x:x+a].mean())
            if score<.44:continue
            box=list(map(round,[x/sx,y/sy,(x+a)/sx,(y+b)/sy]))
            yield dict(label=LABELS[i],score=round(score,3),rect=box)

def overlap(box,other):
    x,y,a,b=box;u,v,c,d=other
    return max(0,min(a,c)-max(x,u))*max(0,min(b,d)-max(y,v))/max(1,min((a-x)*(b-y),(c-u)*(d-v)))

def detect(img):
    torch.set_num_threads(4)
    model=Reader()
    weights=ROOT/'weights/floorplan.pt'
    model.load_state_dict(torch.load(weights,weights_only=True,map_location='cpu'))
    model.eval()
    h,w=img.shape[:2]
    predictions=[]
    info=[]
    with torch.inference_mode():
        for scale in (.23,.3,.38,.48,.60,.77,1.0):
            tw,th=(max(8,int(round(n*scale/8))*8) for n in (w,h))
            t=cv.resize(img,(tw,th),interpolation=cv.INTER_AREA)
            x=1-torch.from_numpy(t).permute(2,0,1).float().unsqueeze(0)/255
            prob=torch.softmax(model(x),1).squeeze().permute(1,2,0).numpy()
            info.extend(candidates(prob,tw/w,th/h))
            if scale>=.38:
                predictions.append(cv.resize(prob[:,:,[1,6]],(w,h),interpolation=cv.INTER_LINEAR))
    avg=np.mean(predictions,axis=0)
    stride=3
    mask=cv.resize(avg[:,:,0],(w//stride,h//stride),interpolation=cv.INTER_AREA)
    groups=[]
    for item in sorted(info,key=lambda f:-f['score']):
        same=next((k for k in groups if item['label']==k['label'] and overlap(item['rect'],k['rect'])>.45),None)
        if same:
            same['votes']+=1
        else:
            groups.append(dict(**item,votes=1))
    verify(img,groups)
    return dict(width=w,height=h,marks=recognize(img,groups),regions=groups,networkPixels=int((avg[:,:,1]>.55).sum()),stride=stride,
                sha256=hashlib.sha256(weights.read_bytes()).hexdigest(),
                wall=base64.b64encode(np.uint8(mask*255).tobytes()).decode('ascii'))

if __name__=='__main__':
    if len(sys.argv)>1:
        image=cv.imread(sys.argv[1])
    else:
        data=base64.b64decode(sys.stdin.buffer.read(),validate=True)
        image=cv.imdecode(np.frombuffer(data,dtype=np.uint8),cv.IMREAD_COLOR)
    if image is None or min(image.shape[:2])<16 or max(image.shape)>2300:raise ValueError('Imagen no admitida')
    print(json.dumps(detect(image)))
