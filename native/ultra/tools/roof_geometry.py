"""Conservative roof geometry for rectangular mapped footprints."""
import math

def gabled_roof(poly, top, rise, orientation="along"):
    if len(poly)!=4 or not 0<rise<20 or orientation not in ("along","across"):
        return None
    vectors=[(b[0]-a[0],b[1]-a[1]) for a,b in zip(poly,poly[1:]+poly[:1])]
    lengths=[math.hypot(*v) for v in vectors]
    if min(lengths)<.5:return None
    if any(abs(sum(a*b for a,b in zip(vectors[i],vectors[(i+1)%4])))/(lengths[i]*lengths[(i+1)%4])>.015 for i in range(4)):
        return None
    if abs(lengths[0]-lengths[2])>.03*max(lengths) or abs(lengths[1]-lengths[3])>.03*max(lengths):
        return None
    # a-b and d-c are eaves parallel to the ridge.
    start=0 if (lengths[0]>=lengths[1])==(orientation=="along") else 1
    a,b,c,d=[poly[(start+i)%4] for i in range(4)]
    def at(p,h):return (p[0],h,p[1])
    A,B,C,D=[at(p,top-rise) for p in (a,b,c,d)]
    R=at(((a[0]+d[0])/2,(a[1]+d[1])/2),top)
    S=at(((b[0]+c[0])/2,(b[1]+c[1])/2),top)
    def up(tri):
        a,b,c=tri
        ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
        return tri if ny>0 else (a,c,b)
    return dict(eave=top-rise, roof=[up(t) for t in [(A,B,R),(B,S,R),(D,R,C),(C,R,S)]],
                gables=[(A,R,D),(B,C,S)])
