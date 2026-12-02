"""Bounded illustrative traffic on explicitly directed, single-lane mapped roads."""
import math
from road_seam import center_interval
MAX_ROUTES=24

def traffic_routes(data,half,step,rows,base):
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
        if str(p.get("oneway")) not in ("yes","1","true","-1") or str(p.get("lanes"))!="1":continue
        if any(p.get(k) not in (None,"no",False) for k in ("bridge","tunnel")) or str(p.get("layer","0"))!="0" or p.get("junction") not in (None,"no"):continue
        if p.get("access") in ("no","private","destination","customers") or p.get("motor_vehicle") in ("no","private"):continue
        try:
            width=float(p.get("width",3.5))
            if not math.isfinite(width) or not 3<=width<=8:continue
            coords=[(float(x)+half,half-float(y)) for x,y in g["coordinates"]]
            if str(p["oneway"])=="-1":coords.reverse()
            for a,b in zip(coords,coords[1:]):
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
                seen.add(key)
                distance=length-16
                count=max(2,math.ceil(distance/5)+1)
                pts=[point((8+distance*i/(count-1))/length) for i in range(count)]
                if any(abs(q[1]-r[1])/max(.01,math.hypot(q[0]-r[0],q[2]-r[2]))>.15 for q,r in zip(pts,pts[1:])):continue
                speed=5.0
                try:
                    limit=float(p.get("maxspeed",18))
                    if math.isfinite(limit) and limit>0:speed=min(speed,limit/3.6)
                except (ValueError,TypeError):pass
                routes.append(dict(points=pts,speed_mps=speed))
                if len(routes)>=MAX_ROUTES:return dict(version=1,routes=routes)
        except (ValueError,TypeError,KeyError,OverflowError):continue
    return dict(version=1,routes=routes)
