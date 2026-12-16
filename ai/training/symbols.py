"""Geometric consistency checks on learned symbols, without document coordinates."""
import numpy as np
import cv2 as cv

def stairs(mask,rect):
    x,y,u,v=rect
    best=None
    for flip in [False,True]:
        img=mask.T if flip else mask
        a,b,c,d=(y,x,v,u) if flip else (x,y,u,v)
        w,h=c-a,d-b
        ext=max(w,h)
        x0,y0=max(0,a-ext),max(0,b-2*ext)
        roi=img[y0:d+ext*2,x0:c+ext]
        if min(roi.shape)<8:continue
        L=max(14,int(ext*.47))
        opened=cv.morphologyEx(cv.morphologyEx(roi,cv.MORPH_CLOSE,np.ones((4,1),np.uint8)),cv.MORPH_OPEN,np.ones((L,1),np.uint8))
        _,_,stats,_=cv.connectedComponentsWithStats(opened)
        marks=sorted((int(px+pw/2)+x0,int(py)+y0,int(py+ph)+y0) for px,py,pw,ph,n in stats[1:] if pw<max(4,w*.16) and py+y0<=d and py+ph+y0>=b)
        for i in range(len(marks)-3):
            run=marks[i:i+2]
            pitch=run[1][0]-run[0][0]
            if pitch<5:continue
            for m in marks[i+2:]:
                if abs(m[0]-run[-1][0]-pitch)>max(2,pitch*.2):break
                run.append(m)
            if len(run)<5 or run[0][0]>c or run[-1][0]<a:continue
            low=int(np.median([m[1] for m in run]));high=int(np.median([m[2] for m in run]))
            if high-low<pitch*3:continue
            start=run[0][0];end=run[-1][0]
            # Extend a half-flight if a parallel flight shares the same pitches.
            rows=img[max(0,low-(high-low)-pitch):min(len(img),high+(high-low)+pitch)]
            z0=max(0,low-(high-low)-pitch)
            sums=sum(np.max(rows[:,m[0]-1:m[0]+2],axis=1).astype(float) for m in run)
            sustained=cv.morphologyEx((sums>len(run)*.61).astype(np.uint8)[:,None],cv.MORPH_OPEN,np.ones((max(5,int(pitch*.65)),1),np.uint8))
            ids=np.flatnonzero(sustained)+z0
            if len(ids)>0:
                low=int(min(low,ids[0]));high=int(max(high,ids[-1]))
            if high-low>pitch*15:continue
            result=[start,low,end,high]
            if flip:result=[low,start,high,end]
            if best is None or best[0]<len(run):best=(len(run),result,flip)
    if best:return dict(steps=best[0],treads=best[1],vertical=best[2])

def door(dist,rect):
    x,y,u,v=rect
    D=min(u-x,v-y)
    if D<20 or D>min(dist.shape)*.19:return
    angles=np.linspace(.09,np.pi/2-.09,17)
    cos=np.cos(angles);sin=np.sin(angles);t=np.linspace(.12,.9,11)
    r=np.arange(max(16,int(D*.72)),int(D*1.9)+1,2)
    dx=np.arange(-int(D*.7),int(D*.7)+1,max(2,D//13))
    rad,ox,oy=np.meshgrid(r,dx,dx)
    rad=rad.ravel();ox=ox.ravel();oy=oy.ravel()
    best=.73;data=None
    def support(x,y):
        xs=np.rint(x).astype(int).clip(0,dist.shape[1]-1)
        ys=np.rint(y).astype(int).clip(0,dist.shape[0]-1)
        return np.maximum(0,1-dist[ys,xs]/3.4).mean(axis=-1)
    for sx,sy in [(1,1),(1,-1),(-1,1),(-1,-1)]:
        hx=(u+x)/2+ox-sx*rad*.5;hy=(v+y)/2+oy-sy*rad*.5
        a,b,R=hx[:,None],hy[:,None],rad[:,None]
        arc=support(a+sx*R*cos,b+sy*R*sin)
        ids=np.where(arc>.65)[0]
        if not len(ids):continue
        a,b,R=a[ids],b[ids],R[ids]
        xline=support(a+sx*R*t,b);yline=support(a,b+sy*R*t)
        score=.76*arc[ids]+.24*np.maximum(xline,yline)-.14*np.minimum(xline,yline)
        j=score.argmax()
        if score[j]<best:continue
        best=float(score[j]);i=ids[j]
        horizontal=yline[j]>xline[j]
        anchor=[int(round(hx[i])),int(round(hy[i]))]
        end=[int(round(hx[i]+sx*rad[i]*horizontal)),int(round(hy[i]+sy*rad[i]*(not horizontal)))]
        data=dict(swingScore=round(best,3),hinge=anchor,closed=end,sign=sy if horizontal else sx)
    return data

def verify(image,info):
    rgb=image.astype(np.int16)
    mask=((np.max(rgb,axis=2)-np.min(rgb,axis=2)<53)&(np.mean(rgb,axis=2)<182)).astype(np.uint8)
    dist=cv.distanceTransform(1-mask,cv.DIST_L2,3)
    for item in info[:150]:
        label=item['label']
        if label not in ('stair','door'):continue
        result=(stairs(mask,item['rect']) if label=='stair' else door(dist,item['rect']))
        if result:item.update(result)

