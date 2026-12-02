"""Conservative illustrative center markings for explicitly marked two-lane roads.
The actual line pattern, color and legal meaning are not inferred from OSM.
"""
import math
from road_seam import road_strip,interval

def center_marks(a,b,width,tags,step,xmax,zmax,height):
    if (str(tags.get("lane_markings","")).lower()!="yes"
        or str(tags.get("lanes",""))!="2"
        or str(tags.get("oneway","")).lower() not in ("no","false","0","")
        or tags.get("junction") not in (None,"no")
        or tags.get("highway") not in ("primary","secondary","tertiary","unclassified","residential")
        or tags.get("surface") in ("gravel","dirt","earth","ground","sand","unpaved","grass")
        or width<4.5):
        return []
    dx,dz=b[0]-a[0],b[1]-a[1]
    length=math.hypot(dx,dz)
    if length<14:return []
    span=interval(a,b,xmax,zmax,1.)
    if span is None:return []
    # Keep 5m at each original segment end free of marks. Stable dash phase
    # across tiles because original endpoints are preserved.
    first=max(0,math.floor((max(5.,span[0]*length)-5.)/6.))
    last=math.ceil((min(length-5.,span[1]*length)-5.)/6.)
    if last-first>2000:raise ValueError("marking budget")
    result=[]
    def point(distance):return a[0]+dx/length*distance,a[1]+dz/length*distance
    for i in range(first,last+1):
        p=5.+i*6.;q=min(p+2.5,length-5.)
        if q-p<.25:continue
        result.extend(road_strip(point(p),point(q),.12,step,xmax,zmax,lambda x,z:height(x,z)+.025))
    return result
