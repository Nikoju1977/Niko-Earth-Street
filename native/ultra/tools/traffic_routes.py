"""Bounded traffic with explicit driving side for two-way roads."""
import math
from road_seam import center_interval
MAX_ROUTES=24

def traffic_routes(data,half,step,rows,base,drive_side=None):
    if drive_side not in (None,"left","right"):raise ValueError("invalid driving side")
    size=half*2;n=len(rows)
    def height(x,z):
        u,v=x/step,z/step;i,j=min(int(u),n-2),min(int(v),n-2)
        a,b=u-i,v-j
        p,q,r,s=rows[j][i],rows[j][i+1],rows[j+1][i],rows[j+1][i+1]
        return (p+(q-p)*a+(r-p)*b if a+b<=1 else s+(r-s)*(1-a)+(q-s)*(1-b))-base
    routes=[];seen=set()
    for f in data.get("features",[]):
        p=f.get("properties",{});g=f.get("geometry",{})
        if g.get("type")!="LineString" or p.get("highway") not in ("residential","unclassified","tertiary","secondary","primary"):continue
        oneway=str(p.get("oneway"));lanes=str(p.get("lanes"))
        dual=oneway in ("no","0","false") and lanes=="2"
        side=p.get("driving_side",drive_side)
        if dual:
            if side not in ("left","right"):continue
            if str(p.get("lanes:forward","1"))!="1" or str(p.get("lanes:backward","1"))!="1" or str(p.get("lanes:both_ways","0"))!="0":continue
        elif oneway not in ("yes","1","true","-1") or lanes!="1":continue
        if any(p.get(k) not in (None,"no",False) for k in ("bridge","tunnel")) or str(p.get("layer","0"))!="0" or p.get("junction") not in (None,"no"):continue
        if p.get("access") in ("no","private","destination","customers") or p.get("motor_vehicle") in ("no","private"):continue
        try:
            width=float(p.get("width",6.0 if dual else 3.5))
            if not math.isfinite(width) or not (5.5 if dual else 3)<=width<=8:continue
            coords=[(float(x)+half,half-float(y)) for x,y in g["coordinates"]]
            if oneway=="-1":coords.reverse()
            for original_a,original_b in zip(coords,coords[1:]):
                if len(routes)+(2 if dual else 1)>MAX_ROUTES:return dict(version=1,routes=routes)
                candidates=[]
                directions=[(original_a,original_b),(original_b,original_a)] if dual else [(original_a,original_b)]
                for a,b in directions:
                    dx,dz=b[0]-a[0],b[1]-a[1]
                    length0=math.hypot(dx,dz)
                    if not math.isfinite(length0) or length0<.01:continue
                    if dual:
                        sign=1 if side=="right" else -1
                        ox,oz=-dz/length0*width/4*sign,dx/length0*width/4*sign
                        a=(a[0]+ox,a[1]+oz);b=(b[0]+ox,b[1]+oz)
                    if not all(map(math.isfinite,(*a,*b))):continue
                    clipped=center_interval(a,b,size,size)
                    if not clipped:continue
                    a0,b0=clipped;length=math.dist(a0,b0)
                    if length<36:continue
                    def point(t):
                        x=a0[0]+(b0[0]-a0[0])*t
                        z=a0[1]+(b0[1]-a0[1])*t
                        return [x,height(x,z)+.07,z]
                    key=tuple(round(v,3) for v in (*a0,*b0))
                    if key in seen:continue
                    distance=length-16
                    count=max(2,math.ceil(distance/5)+1)
                    pts=[point((8+distance*i/(count-1))/length) for i in range(count)]
                    if any(abs(q[1]-r[1])/max(.01,math.hypot(q[0]-r[0],q[2]-r[2]))>.15 for q,r in zip(pts,pts[1:])):continue
                    speed=5.0
                    try:
                        limit=float(p.get("maxspeed",18))
                        if math.isfinite(limit) and limit>0:speed=min(speed,limit/3.6)
                    except (ValueError,TypeError):pass
                    candidates.append((key,dict(points=pts,speed_mps=speed,drive_side=side if dual else None,estimated_lane_offset=dual)))
                if len(candidates)==(2 if dual else 1):
                    for key,route in candidates:
                        seen.add(key);routes.append(route)
        except (ValueError,TypeError,KeyError,OverflowError):continue
    return dict(version=1,routes=routes)
