"""Mapped individual trees only. No invented forest coverage."""
import math

MAX_TREES=128

def mapped_trees(data,fwd,half,step,rows,base):
    n=len(rows)
    def ground(x,z):
        u,v=x/step,z/step
        i,j=min(int(u),n-2),min(int(v),n-2)
        a,b=u-i,v-j
        p,q,r,s=rows[j][i],rows[j][i+1],rows[j+1][i],rows[j+1][i+1]
        return (p+(q-p)*a+(r-p)*b if a+b<=1 else s+(r-s)*(1-a)+(q-s)*(1-b))-base
    trees=[];seen=set();invalid=0
    for node in sorted(data.get("elements",[]),key=lambda n:str(n.get("id",""))):
        tags=node.get("tags",{})
        if node.get("type")!="node" or tags.get("natural")!="tree":continue
        try:
            identifier=int(node["id"])
            if identifier in seen:continue
            seen.add(identifier)
            x,y=fwd.transform(float(node["lon"]),float(node["lat"]))
            if not (math.isfinite(x) and math.isfinite(y)):raise ValueError("nonfinite")
            # Half-open ownership avoids duplicated trees on pack boundaries.
            if not (-half<=x<half and -half<y<=half):continue
            leaf=tags.get("leaf_type","")
            model="conifer" if leaf=="needleleaved" else "broadleaf"
            known=leaf in ("needleleaved","broadleaved")
            try:
                height=float(str(tags.get("height","")).strip().removesuffix(" m"))
                if not 1<=height<=60:raise ValueError("height")
                estimated=False
            except (ValueError,TypeError):
                height=10.0;estimated=True
            x,z=x+half,half-y
            trees.append(dict(osm_id=identifier,x=x,y=ground(x,z),z=z,model=model,height_m=height,
                              estimated_height=estimated,estimated_model=not known))
        except (ValueError,TypeError,KeyError,OverflowError):
            invalid+=1
    return dict(version=1,trees=trees[:MAX_TREES],mapped_count=len(trees),omitted_budget=max(0,len(trees)-MAX_TREES),invalid=invalid)
