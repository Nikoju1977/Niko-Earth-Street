"""Clip full-width road strips at exact metric sector boundaries."""
import math

def clip_polygon(poly,xmax,zmax):
    for axis,bound,sign in [(0,0,1),(0,xmax,-1),(1,0,1),(1,zmax,-1)]:
        out=[]
        if not poly:break
        for a,b in zip(poly[-1:]+poly[:-1],poly):
            da=(a[axis]-bound)*sign;db=(b[axis]-bound)*sign
            if (da>=0)!=(db>=0):
                t=da/(da-db)
                p=[a[k]+(b[k]-a[k])*t for k in range(2)]
                p[axis]=bound;out.append(tuple(p))
            if db>=0:out.append(b)
        poly=out
    return [(min(xmax,max(0,x)),min(zmax,max(0,z))) for x,z in poly]

def interval(a,b,xmax,zmax,margin=0):
    lo,hi=0.,1.
    for p,v,upper in [(a[0],b[0]-a[0],xmax),(a[1],b[1]-a[1],zmax)]:
        if abs(v)<1e-12:
            if not -margin<=p<=upper+margin:return None
        else:
            t0,t1=sorted(((-margin-p)/v,(upper+margin-p)/v))
            lo=max(lo,t0);hi=min(hi,t1)
    return (lo,hi) if lo<hi else None

def road_strip(a,b,width,step,xmax,zmax,height):
    dx,dz=b[0]-a[0],b[1]-a[1]
    length=math.hypot(dx,dz)
    if length<.01:return []
    ox,oz=-dz/length*width/2,dx/length*width/2
    limits=interval(a,b,xmax,zmax,width)
    if limits is None:return []
    lo,hi=limits
    # Subdivide original, uncut segment so neighbors share the same stations.
    steps=max(1,math.ceil(round(length,6)/max(.5,step/2)))
    first=max(0,math.floor(lo*steps));last=min(steps,math.ceil(hi*steps))
    if last-first>20000:raise ValueError("road interval budget")
    def edge(t,side):return a[0]+dx*t+side*ox,a[1]+dz*t+side*oz
    result=[]
    for k in range(first,last):
        poly=clip_polygon([edge(k/steps,-1),edge(k/steps,1),edge((k+1)/steps,1),edge((k+1)/steps,-1)],xmax,zmax)
        verts=[(x,height(x,z)+.06,z) for x,z in poly]
        for j in range(1,len(verts)-1):
            p,q,r=verts[0],verts[j],verts[j+1]
            normal=(q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2])
            if abs(normal)>1e-9:result.append((p,q,r) if normal>0 else (p,r,q))
    return result

def center_interval(a,b,xmax,zmax):
    limits=interval(a,b,xmax,zmax)
    if limits is None:return None
    return tuple((min(xmax,max(0,a[0]+t*(b[0]-a[0]))),min(zmax,max(0,a[1]+t*(b[1]-a[1])))) for t in limits)
