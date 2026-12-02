"""Deterministic architectural approximations, never surveyed windows or doors."""
import math

KINDS={"house","detached","semidetached_house","terrace","apartments","residential","office","hotel","commercial"}
def details(poly,ground,eave,tags):
    if tags.get("building") not in KINDS:return {},0,0
    base=max(ground(*p) for p in poly)
    height=eave-base
    if height<2.6:return {},0,0
    try:
        floors=int(float(tags.get("building:levels")))
        if not 1<=floors<=40:raise ValueError()
    except (ValueError,TypeError,OverflowError):
        floors=max(1,min(40,int(height/3.0+.2)))
    floor_h=height/floors
    if not 2.2<=floor_h<=5.0:return {},0,0
    area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))
    if abs(area)<1e-6:return {},0,0
    sign=1 if area>0 else -1
    groups={"FacadeFrames":[],"FacadeGlazing":[],"FacadeDoors":[]}
    windows=doors=0
    longest=max(range(len(poly)),key=lambda i:math.dist(poly[i],poly[(i+1)%len(poly)]))
    for k,(a,b) in enumerate(zip(poly,poly[1:]+poly[:1])):
        dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz)
        if L<2.5:continue
        ux,uz=dx/L,dz/L
        nx,nz=sign*uz,-sign*ux
        def quad(group,lo,hi,bottom,top,offset):
            def pos(t,y):return (a[0]+ux*t+nx*offset,y,a[1]+uz*t+nz*offset)
            A,B,C,D=pos(lo,bottom),pos(hi,bottom),pos(lo,top),pos(hi,top)
            groups[group].extend([(A,B,C),(B,D,C)] if sign>0 else [(A,C,B),(B,C,D)])
        bays=max(1,min(32,int(L/2.5)))
        for floor in range(floors):
            for bay in range(bays):
                if windows>=512:break
                center=(bay+.5)*L/bays
                y=base+floor*floor_h
                if k==longest and floor==0 and bay==bays//2 and tags.get("building") in {"house","detached","terrace","semidetached_house","residential","apartments"}:
                    quad("FacadeFrames",center-.55,center+.55,y+.04,y+2.18,.025)
                    quad("FacadeDoors",center-.46,center+.46,y+.06,y+2.08,.04)
                    doors+=1;continue
                half=min(.68,L/bays*.32)
                bottom=y+floor_h*.30;top=y+floor_h*.76
                quad("FacadeFrames",center-half,center+half,bottom,top,.025)
                quad("FacadeGlazing",center-half+.09,center+half-.09,bottom+.09,top-.09,.04)
                windows+=1
    return groups,windows,doors
