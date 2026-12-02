"""Illustrative raised sidewalks on explicitly tagged OSM roads."""
import math
from road_seam import road_strip,center_interval,interval

def metric(value,default,lo,hi):
    try:
        v=float(value)
        if math.isfinite(v) and lo<=v<=hi:return v,False
    except (ValueError,TypeError):pass
    return default,True

def sidewalks(a,b,width,tags,step,xmax,zmax,h):
    if tags.get("highway") not in ("residential","living_street","unclassified","tertiary","secondary","primary"):
        return [],[],0,0
    if str(tags.get("layer","0"))!="0" or tags.get("junction") not in (None,"no"):
        return [],[],0,0
    dx,dz=b[0]-a[0],b[1]-a[1]
    length=math.hypot(dx,dz)
    if length<12:return [],[],0,0
    tops=[];curbs=[];sides=estimated=0
    for side,sign in [("left",-1),("right",1)]:
        general=tags.get("sidewalk")
        presence=tags.get("sidewalk:"+side,tags.get("sidewalk:both"))
        if presence is None:presence="yes" if general in ("both",side) else "no"
        if presence!="yes":continue
        sw,unknown=metric(tags.get("sidewalk:"+side+":width",tags.get("sidewalk:both:width",tags.get("sidewalk:width"))),1.5,.6,4.)
        curb,unknown_curb=metric(tags.get("sidewalk:"+side+":kerb:height",tags.get("kerb:height")),.12,.02,.25)
        nx,nz=-dz/length*sign,dx/length*sign
        def pos(t,offset):
            return a[0]+dx/length*t+nx*offset,a[1]+dz/length*t+nz*offset
        start,end=3.,length-3.
        top=road_strip(pos(start,width/2+sw/2),pos(end,width/2+sw/2),sw,step,xmax,zmax,lambda x,z:h(x,z)+curb)
        if not top:continue
        tops.extend(top);sides+=1;estimated+=int(unknown or unknown_curb)
        segments=max(1,math.ceil(round(end-start,6)/max(.5,step/2)))
        a0,b0=pos(start,width/2),pos(end,width/2)
        limits=interval(a0,b0,xmax,zmax)
        if limits is None:continue
        first=max(0,math.floor(limits[0]*segments))
        last=min(segments,math.ceil(limits[1]*segments))
        if last-first>20000:raise ValueError("kerb budget")
        for k in range(first,last):
            c0=pos(start+(end-start)*k/segments,width/2)
            c1=pos(start+(end-start)*(k+1)/segments,width/2)
            clipped=center_interval(c0,c1,xmax,zmax)
            if clipped is None:continue
            u,v=clipped
            A=(u[0],h(*u)+.06,u[1]);B=(v[0],h(*v)+.06,v[1])
            C=(u[0],A[1]+curb,u[1]);D=(v[0],B[1]+curb,v[1])
            curbs.extend([(A,B,C),(B,D,C)] if sign==1 else [(A,C,B),(B,C,D)])
    return tops,curbs,sides,estimated
