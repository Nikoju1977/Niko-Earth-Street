"""Projected map geometry: EPSG:2154 coordinates, metres; no invented footprints."""
import math
from roof_geometry import gabled_roof
from facade_geometry import details
from road_seam import road_strip,center_interval
from road_markings import center_marks
from road_junction import surface_group,join
from sidewalk_geometry import sidewalks

def number(value, default):
    try:
        n=float(value)
        return n if math.isfinite(n) and n>0 else default
    except (ValueError,TypeError):
        return default

def build_features(data,nx,ny,d,east,north,rows,base,spawn_center=False):
    if data.get("type")!="FeatureCollection":
        raise ValueError("expected FeatureCollection")
    groups={"Roads":[], "BuildingWalls":[], "BuildingRoofs":[]}
    counts=dict(roads=0,buildings=0,estimated_heights=0,estimated_widths=0,skipped=0,gabled_roofs=0,estimated_roof_heights=0,unsupported_roof_shapes=0,estimated_windows=0,estimated_doors=0,facade_budget_omissions=0,road_spawn=None,illustrative_marking_segments=0,marking_budget_omissions=0,junction_fills=0,surface_counts={},unclassified_surface_segments=0,sidewalk_sides=0,estimated_sidewalk_dimensions=0,sidewalk_budget_omissions=0)
    junctions={}
    center=((nx-1)*d/2,(ny-1)*d/2)
    def spawn_rank(candidate):
        x,_,z=candidate["position"]
        return (math.dist((x,z),center),-candidate["segment_m"]) if spawn_center else (-candidate["segment_m"],)
    def local(q):
        x,z=float(q[0])-east,north-float(q[1])
        if not (0<=x<=(nx-1)*d and 0<=z<=(ny-1)*d):
            raise ValueError("outside grid")
        return x,z
    def h(x,z):
        if not (0<=x<=(nx-1)*d and 0<=z<=(ny-1)*d):
            raise ValueError("outside grid")
        u,v=x/d,z/d
        i,j=min(int(u),nx-2),min(int(v),ny-2)
        a,b=u-i,v-j
        # Same diagonal as DEM mesh, not bilinear interpolation.
        p,q,r,s=rows[j][i],rows[j][i+1],rows[j+1][i],rows[j+1][i+1]
        return (p+(q-p)*a+(r-p)*b if a+b<=1 else s+(r-s)*(1-a)+(q-s)*(1-b))-base
    def cross(a,b,c):
        return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    def roof_triangles(poly):
        # Ear clipping for simple polygons. Reject degeneracy rather than invent a roof.
        if len(poly)<3 or len(set(poly))!=len(poly): raise ValueError("invalid ring")
        if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))<0:
            poly=poly[::-1]
        idx=list(range(len(poly))); result=[]
        while len(idx)>3:
            for k,b in enumerate(idx):
                a,c=idx[k-1],idx[(k+1)%len(idx)]
                A,B,C=poly[a],poly[b],poly[c]
                if cross(A,B,C)<=1e-8: continue
                if any(min(cross(A,B,poly[t]),cross(B,C,poly[t]),cross(C,A,poly[t]))>=-1e-8 for t in idx if t not in (a,b,c)): continue
                result.append((A,C,B));idx.pop(k);break
            else: raise ValueError("non-simple/degenerate ring")
        a,b,c=(poly[t] for t in idx)
        if cross(a,b,c)<=1e-8: raise ValueError("degenerate roof")
        result.append((a,c,b))
        return result
    for f in data.get("features",[]):
        g=f.get("geometry") or {}; p=f.get("properties") or {}
        coords=g.get("coordinates",[])
        try:
            if g.get("type")=="LineString" and p.get("highway"):
                if p.get("bridge") not in (None,"no",False) or p.get("tunnel") not in (None,"no",False):
                    raise ValueError("grade-separated road")
                width=number(p.get("width"),None)
                estimated=width is None
                width=width if width is not None else (3.5 if p.get("highway") in ("service","track") else 6.0)
                if width>30: raise ValueError("unsupported width")
                points=[(float(q[0])-east,north-float(q[1])) for q in coords]; tris=[]
                if not all(math.isfinite(v) for pt in points for v in pt):raise ValueError("invalid road coordinates")
                spawn_candidates=[]; marks=[]; arms=[]; walks=[]; curbs=[]; walk_count=walk_estimated=0
                group=surface_group(p)
                node_ids=f.get("node_ids",[])
                layer=str(p.get("layer","0"))
                for k,(a,b) in enumerate(zip(points,points[1:])):
                    dx,dz=b[0]-a[0],b[1]-a[1]; length=math.hypot(dx,dz)
                    if length<.01: continue
                    inside=center_interval(a,b,(nx-1)*d,(ny-1)*d)
                    if inside is not None and width>=3.0:
                        A,B=inside
                        segment=math.dist(A,B)
                        if segment>=35:
                            t0=5/segment
                            x,z=A[0]+(B[0]-A[0])*t0,A[1]+(B[1]-A[1])*t0
                            ahead=min(30,segment-5)
                            bx=min((nx-1)*d,max(0,x+dx/length*ahead))
                            bz=min((ny-1)*d,max(0,z+dz/length*ahead))
                            slope=abs(h(bx,bz)-h(x,z))/ahead
                            if slope<=.15:
                                spawn_candidates.append(dict(position=[x,h(x,z)+.96,z],yaw=math.atan2(dx,dz),segment_m=segment,slope=slope))
                    strip=road_strip(a,b,width,d,(nx-1)*d,(ny-1)*d,h)
                    tris.extend(strip)
                    if strip and len(node_ids)==len(points) and layer=="0":
                        for nid,start,end in [(node_ids[k],a,b),(node_ids[k+1],b,a)]:
                            if isinstance(nid,int) and not isinstance(nid,bool):arms.append((nid,(start,end,width,group)))
                    marks.extend(center_marks(a,b,width,p,d,(nx-1)*d,(ny-1)*d,h))
                    walk,kerb,n,estimated_dims=sidewalks(a,b,width,p,d,(nx-1)*d,(ny-1)*d,h)
                    walks.extend(walk);curbs.extend(kerb)
                    walk_count+=n;walk_estimated+=estimated_dims
                if not tris: raise ValueError("empty road")
                groups.setdefault(group,[]).extend(tris);counts["roads"]+=1;counts["estimated_widths"]+=int(estimated)
                counts["surface_counts"][group]=counts["surface_counts"].get(group,0)+1
                if p.get("surface") not in ("asphalt","paved") and group=="Roads":counts["unclassified_surface_segments"]+=1
                for nid,arm in arms:junctions.setdefault(nid,[]).append(arm)
                if marks:
                    if len(groups.get("RoadMarkings",[]))+len(marks)<=20000:
                        groups.setdefault("RoadMarkings",[]).extend(marks)
                        counts["illustrative_marking_segments"]+=1
                    else:counts["marking_budget_omissions"]+=1
                if walks:
                    if len(groups.get("Sidewalks",[]))+len(groups.get("Kerbs",[]))+len(walks)+len(curbs)<=30000:
                        groups.setdefault("Sidewalks",[]).extend(walks)
                        groups.setdefault("Kerbs",[]).extend(curbs)
                        counts["sidewalk_sides"]+=walk_count
                        counts["estimated_sidewalk_dimensions"]+=walk_estimated
                    else:counts["sidewalk_budget_omissions"]+=1
                for candidate in spawn_candidates:
                    if counts["road_spawn"] is None or spawn_rank(candidate)<spawn_rank(counts["road_spawn"]):
                        counts["road_spawn"]=candidate
            elif g.get("type")=="Polygon" and p.get("building") not in (None,"no",False):
                if len(coords)!=1 or len(coords[0])<4 or coords[0][0]!=coords[0][-1]:
                    raise ValueError("holes or open ring unsupported")
                poly=[local(q) for q in coords[0][:-1]]
                if len(poly)>512: raise ValueError("large footprint")
                roof=roof_triangles(poly)
                height=number(p.get("height"),None);estimated=height is None
                height=height if height is not None else 3*number(p.get("building:levels"),2)
                if height>150: raise ValueError("unsupported height")
                top=max(h(*a) for a in poly)+height
                shape=p.get("roof:shape","flat")
                rise=number(p.get("roof:height"),None)
                # OSM height includes roof. Never exceed declared total height.
                estimated_rise=rise is None
                if rise is None:rise=min(2.5,height*.3)
                pitched=gabled_roof(poly,top,rise,p.get("roof:orientation","along")) if shape=="gabled" and rise<height-.5 else None
                if shape!="flat" and pitched is None:counts["unsupported_roof_shapes"]+=1
                eave=pitched["eave"] if pitched else top
                walls=[]
                for a,b in zip(poly,poly[1:]+poly[:1]):
                    A=(a[0],h(*a),a[1]); B=(b[0],h(*b),b[1])
                    C=(a[0],eave,a[1]); D=(b[0],eave,b[1])
                    walls.extend([(A,B,C),(B,D,C)])
                if pitched:
                    walls.extend(pitched["gables"])
                    groups["BuildingRoofs"].extend(pitched["roof"])
                    counts["gabled_roofs"]+=1
                    counts["estimated_roof_heights"]+=int(estimated_rise)
                else:
                    groups["BuildingRoofs"].extend(tuple((x,top,z) for x,z in tri) for tri in roof)
                groups["BuildingWalls"].extend(walls)
                facade,windows,doors=details(poly,h,eave,p)
                if counts["estimated_windows"]+windows<=12000:
                    for key,tris in facade.items():groups.setdefault(key,[]).extend(tris)
                    counts["estimated_windows"]+=windows;counts["estimated_doors"]+=doors
                else:counts["facade_budget_omissions"]+=1
                counts["buildings"]+=1;counts["estimated_heights"]+=int(estimated)
            else:
                counts["skipped"]+=1
        except (ValueError,TypeError,IndexError,OverflowError):
            counts["skipped"]+=1
    for arms in junctions.values():
        patch=join(arms,(nx-1)*d,(ny-1)*d,h)
        if patch:
            groups[arms[0][3]].extend(patch)
            counts["junction_fills"]+=1
    return groups,counts

def mesh_data(tris):
    positions=[];normals=[];uv=[]
    for a,b,c in tris:
        u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)]
        n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        norm=math.sqrt(sum(t*t for t in n))
        if norm<1e-8: continue
        for p in (a,b,c):
            positions.append(p);normals.append(tuple(t/norm for t in n));uv.append((p[0]/4,p[2]/4))
    return positions,normals,uv
