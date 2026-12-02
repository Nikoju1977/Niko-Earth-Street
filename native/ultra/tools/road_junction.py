"""Conservative surface classes and fills at explicitly shared, at-grade OSM nodes."""
import math
from road_seam import clip_polygon

def surface_group(tags):
    surface=tags.get("surface")
    if surface in ("concrete","concrete:plates","concrete:lanes"):return "RoadConcrete"
    if surface in ("paving_stones","sett","cobblestone","unhewn_cobblestone"):return "RoadPaving"
    if surface in ("gravel","fine_gravel","compacted","pebblestone"):return "RoadGravel"
    if surface in ("dirt","earth","ground","sand","mud","grass"):return "RoadEarth"
    return "Roads"

def hull(points):
    pts=sorted(set(points))
    if len(pts)<3:return []
    def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    def chain(seq):
        out=[]
        for p in seq:
            while len(out)>=2 and cross(out[-2],out[-1],p)<=1e-9:out.pop()
            out.append(p)
        return out
    return chain(pts)[:-1]+chain(reversed(pts))[:-1]

def join(arms,xmax,zmax,height):
    # All arms must refer to the same explicit node and surface.
    if len(arms)<2 or len(arms)>32 or len({a[3] for a in arms})!=1:return []
    center=arms[0][0]
    if any(math.dist(center,a[0])>.001 for a in arms):return []
    points=[]
    for p,q,width,_ in arms:
        dx,dz=q[0]-p[0],q[1]-p[1]
        length=math.hypot(dx,dz)
        if length<.01:continue
        ox,oz=-dz/length*width/2,dx/length*width/2
        points.extend([(p[0]+ox,p[1]+oz),(p[0]-ox,p[1]-oz)])
    poly=clip_polygon(hull(points),xmax,zmax)
    verts=[(x,height(x,z)+.06,z) for x,z in poly]
    result=[]
    for i in range(1,len(verts)-1):
        a,b,c=verts[0],verts[i],verts[i+1]
        normal=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
        if abs(normal)>1e-9:result.append((a,b,c) if normal>0 else (a,c,b))
    return result
