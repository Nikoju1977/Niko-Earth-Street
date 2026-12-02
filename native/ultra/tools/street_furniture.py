"""Bounded mapped street furniture: location from OSM, appearance approximate."""
import math
MAX_OBJECTS=128

def kind(tags):
    return {"street_lamp":"lamp","traffic_signals":"signal"}.get(tags.get("highway"))

def mapped_furniture(data,fwd,half,step,rows,base):
    n=len(rows)
    def ground(x,z):
        u,v=x/step,z/step;i,j=min(int(u),n-2),min(int(v),n-2)
        a,b=u-i,v-j
        p,q,r,s=rows[j][i],rows[j][i+1],rows[j+1][i],rows[j+1][i+1]
        return (p+(q-p)*a+(r-p)*b if a+b<=1 else s+(r-s)*(1-a)+(q-s)*(1-b))-base
    objects=[];seen=set();invalid=0
    for node in sorted(data.get("elements",[]),key=lambda n:str(n.get("id",""))):
        tags=node.get("tags",{});typ=kind(tags)
        if node.get("type")!="node" or not typ:continue
        try:
            identifier=int(node["id"])
            if identifier in seen:continue
            seen.add(identifier)
            x,y=fwd.transform(float(node["lon"]),float(node["lat"]))
            if not all(map(math.isfinite,(x,y))):raise ValueError("nonfinite")
            if not (-half<=x<half and -half<y<=half):continue
            x,z=x+half,half-y
            try:
                height=float(str(tags.get("height","")).strip().removesuffix(" m"))
                if not 2<=height<=15:raise ValueError("height")
                estimated=False
            except (ValueError,TypeError):
                height=6. if typ=="lamp" else 3.5;estimated=True
            objects.append(dict(osm_id=identifier,kind=typ,x=x,y=ground(x,z),z=z,height_m=height,estimated_height=estimated))
        except (ValueError,TypeError,KeyError,OverflowError):invalid+=1
    return dict(version=1,objects=objects[:MAX_OBJECTS],mapped_count=len(objects),omitted_budget=max(0,len(objects)-MAX_OBJECTS),invalid=invalid)
