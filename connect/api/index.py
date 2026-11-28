"""Private, temporary virtual-world rooms. No physical GPS data."""
import os, re, secrets, hashlib, logging
from contextlib import contextmanager
from starlette.responses import JSONResponse
log=logging.getLogger('niko.connect')
from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

app=FastAPI(title="NIKO Connect",docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(CORSMiddleware,allow_origins=["https://nikoju1977.github.io","http://127.0.0.1:8080"],allow_methods=["GET","POST"],allow_headers=["Content-Type","Authorization"],allow_credentials=False)
@app.middleware("http")
async def bounds(request:Request,call_next):
    from starlette.responses import JSONResponse
    if request.method=="POST":
        origin=request.headers.get("origin")
        if origin and origin not in ("https://nikoju1977.github.io","http://127.0.0.1:8080"):
            return JSONResponse({"detail":"Origin denied"},403)
        if not request.headers.get("content-length","").isdigit() or int(request.headers["content-length"])>(65536 if request.url.path in ("/api/home/create","/api/home/update") else 4096):
            return JSONResponse({"detail":"Request too large"},413)
    response=await call_next(request)
    response.headers["Cache-Control"]="no-store"
    response.headers["X-Content-Type-Options"]="nosniff"
    return response

def db_error_kind(exc):
    msg=str(exc).lower()
    for name,words in [("pool_options",("unsupported startup parameter","unsupported startup","startup parameter")),("authentication",("password authentication failed","authentication failed","sasl","channel binding")),("timeout",("timeout","timed out")),("network",("could not translate host","connection refused","network is unreachable","name or service not known")),("ssl",("ssl","certificate","tls")),("capacity",("quota","too many connections","compute time"))]:
        if any(w in msg for w in words): return name
    return "database_error"

@contextmanager
def db():
    url=os.getenv("DATABASE_URL")
    if not url: raise HTTPException(503,"Serveur social non configuré")
    try:
        # Neon uses PgBouncer transaction pooling. Avoid startup options and named prepared statements.
        with psycopg.connect(url,connect_timeout=8,row_factory=dict_row,prepare_threshold=None) as conn:
            conn.execute("SET LOCAL statement_timeout = '6s'")
            yield conn
    except psycopg.Error as exc:
        kind=db_error_kind(exc)
        log.error("NIKO database failure type=%s class=%s sqlstate=%s",kind,type(exc).__name__,exc.sqlstate)
        raise HTTPException(503,"Service social temporairement indisponible") from None

@app.exception_handler(psycopg.Error)
async def pg_failure(request:Request,exc:psycopg.Error):
    log.error("NIKO database error type=%s class=%s sqlstate=%s",db_error_kind(exc),type(exc).__name__,exc.sqlstate)
    return JSONResponse({"detail":"Service social temporairement indisponible"},503,headers={"Cache-Control":"no-store"})

@app.get("/api/ping")
def ping():
    return {"ok":True,"version":"connect-1.1"}


def digest(token): return hashlib.sha256(token.encode()).hexdigest()
def clean(s,n):
    s=s.strip()
    if not s or len(s)>n or any(ord(c)<32 or ord(c)==127 for c in s): raise HTTPException(400,"Texte invalide")
    return s
class Strict(BaseModel):
    model_config=ConfigDict(extra="forbid")
class Join(Strict):
    nick:str=Field(min_length=1,max_length=24)
    room:str|None=Field(default=None,max_length=32)
class Presence(Strict):
    lat:float=Field(ge=-85,le=85,allow_inf_nan=False)
    lon:float=Field(ge=-180,le=180,allow_inf_nan=False)
    heading:float=Field(ge=0,le=360,allow_inf_nan=False)
    mode:str=Field(pattern="^(walk|car|fly)$")
class Chat(Strict):
    body:str=Field(min_length=1,max_length=300)
class Target(Strict):
    member:str=Field(pattern="^[a-f0-9]{24}$")
def auth(c,authorization,lock=False):
    if not authorization or not re.fullmatch(r"Bearer [A-Za-z0-9_-]{43}",authorization): raise HTTPException(401,"Session invalide")
    row=c.execute("SELECT m.*, r.expires_at FROM members m JOIN rooms r ON r.id=m.room WHERE m.token_hash=%s AND m.last_seen>now()-interval '90 seconds' AND r.expires_at>now()"+(" FOR UPDATE OF m" if lock else ""), (digest(authorization[7:]),)).fetchone()
    if not row: raise HTTPException(401,"Session expirée")
    return row
@app.get("/api/health")
def health():
    with db() as c: c.execute("SELECT 1")
    return {"ok":True,"version":"connect-1.1"}
@app.post("/api/join")
def join(j:Join):
    nick=clean(j.nick,24)
    room=j.room.strip() if j.room else None
    if room and not re.fullmatch("[a-f0-9]{32}",room): raise HTTPException(400,"Invitation invalide")
    token=secrets.token_urlsafe(32);uid=secrets.token_hex(12)
    with db() as c:
        # Serialize joins and bound global storage; remove expired rooms only.
        c.execute("SELECT pg_advisory_xact_lock(879152)")
        c.execute("DELETE FROM rooms WHERE expires_at<=now()")
        if room:
            r=c.execute("SELECT id FROM rooms WHERE id=%s AND expires_at>now() FOR UPDATE",(room,)).fetchone()
            if not r: raise HTTPException(404,"Salon expiré ou introuvable")
            c.execute("DELETE FROM members WHERE room=%s AND last_seen<now()-interval '90 seconds'",(room,))
            if c.execute("SELECT count(*) AS n FROM members WHERE room=%s",(room,)).fetchone()["n"]>=8: raise HTTPException(409,"Salon complet")
        else:
            if c.execute("SELECT count(*) AS n FROM rooms").fetchone()["n"]>=50: raise HTTPException(429,"Capacité gratuite atteinte")
            room=secrets.token_hex(16);c.execute("INSERT INTO rooms(id) VALUES (%s)",(room,))
        c.execute("INSERT INTO members(id,room,token_hash,nick,owner) VALUES (%s,%s,%s,%s,%s)",(uid,room,digest(token),nick,j.room is None))
    return {"id":uid,"room":room,"token":token,"owner":j.room is None}

@app.post("/api/sync")
def sync(p:Presence,authorization:str|None=Header(default=None)):
    with db() as c:
        m=auth(c,authorization,True)
        # One update per second, including server-side token-based rate limits.
        if c.execute("SELECT now()-%s < interval '1 second' AS fast",(m["last_seen"],)).fetchone()["fast"]:
            raise HTTPException(429,"Synchronisation trop fréquente")
        c.execute("UPDATE members SET last_seen=now(),lat=%s,lon=%s,heading=%s,mode=%s WHERE id=%s",(round(p.lat,5),round(p.lon,5),p.heading,p.mode,m["id"]))
        people=c.execute("SELECT id,nick,lat,lon,heading,mode FROM members WHERE room=%s AND id<>%s AND last_seen>now()-interval '90 seconds' AND lat IS NOT NULL AND NOT(id=ANY(%s)) AND NOT(%s=ANY(blocked)) ORDER BY id LIMIT 7",(m["room"],m["id"],m["blocked"],m["id"])).fetchall()
        messages=c.execute("SELECT id,sender,nick,body FROM messages WHERE room=%s AND NOT(sender=ANY(%s)) AND created_at>now()-interval '2 hours' ORDER BY id DESC LIMIT 50",(m["room"],m["blocked"])).fetchall()
    return {"players":people,"messages":list(reversed(messages))}

@app.post("/api/chat")
def chat(j:Chat,authorization:str|None=Header(default=None)):
    body=clean(j.body,300)
    with db() as c:
        m=auth(c,authorization,True)
        if m["last_chat"] and c.execute("SELECT now()-%s < interval '2 seconds' AS fast",(m["last_chat"],)).fetchone()["fast"]: raise HTTPException(429,"Patiente avant de renvoyer")
        c.execute("SELECT id FROM rooms WHERE id=%s FOR UPDATE",(m["room"],))
        c.execute("INSERT INTO messages(room,sender,nick,body) VALUES(%s,%s,%s,%s)",(m["room"],m["id"],m["nick"],body))
        c.execute("UPDATE members SET last_chat=now() WHERE id=%s",(m["id"],))
        c.execute("DELETE FROM messages WHERE room=%s AND id NOT IN (SELECT id FROM messages WHERE room=%s ORDER BY id DESC LIMIT 50)",(m["room"],m["room"]))
    return {"ok":True}
@app.post("/api/block")
def block(j:Target,authorization:str|None=Header(default=None)):
    with db() as c:
        m=auth(c,authorization,True)
        if j.member==m["id"] or not c.execute("SELECT id FROM members WHERE id=%s AND room=%s",(j.member,m["room"])).fetchone(): raise HTTPException(404,"Joueur introuvable")
        if len(m["blocked"])>=32: raise HTTPException(409,"Limite de blocage")
        if j.member not in m["blocked"]: c.execute("UPDATE members SET blocked=array_append(blocked,%s) WHERE id=%s",(j.member,m["id"]))
    return {"ok":True}
@app.post("/api/leave")
def leave(authorization:str|None=Header(default=None)):
    with db() as c:
        m=auth(c,authorization,True)
        c.execute("DELETE FROM members WHERE id=%s",(m["id"],))
    return {"ok":True}
@app.post("/api/close")
def close(authorization:str|None=Header(default=None)):
    with db() as c:
        m=auth(c,authorization,True)
        if not m["owner"]: raise HTTPException(403,"Hôte uniquement")
        c.execute("DELETE FROM rooms WHERE id=%s",(m["room"],))
    return {"ok":True}

# Private, owner-managed virtual interiors. No address, GPS, public listing, or raw photographs.
class HomeModel(Strict):
    width:float=Field(ge=2,le=30,allow_inf_nan=False)
    depth:float=Field(ge=2,le=30,allow_inf_nan=False)
    height:float=Field(ge=2.2,le=6,allow_inf_nan=False)
    points:list[tuple[float,float,float]]=Field(default_factory=list,max_length=1500)

def checked_home(j:HomeModel):
    import math
    for x,y,z in j.points:
        if not all(math.isfinite(v) for v in (x,y,z)) or abs(x)>j.width/2+.5 or abs(z)>j.depth/2+.5 or y<-.2 or y>j.height+.5:
            raise HTTPException(422,"Nuage hors des dimensions déclarées")
    return {"width":j.width,"depth":j.depth,"height":j.height,"points":[[round(v,3) for v in p] for p in j.points]}

def home_key(authorization):
    if not authorization or not re.fullmatch(r"Bearer [A-Za-z0-9_-]{43}",authorization):
        raise HTTPException(401,"Code invalide ou expiré")
    return digest(authorization[7:])

def home_owner(c,key,lock=False):
    row=c.execute("SELECT id,model FROM private_homes WHERE owner_hash=%s AND expires_at>now()"+(" FOR UPDATE" if lock else ""),(key,)).fetchone()
    if not row: raise HTTPException(403,"Accès administrateur requis")
    return row

@app.get("/api/home/status")
def home_status():
    with db() as c: c.execute("SELECT 1 FROM private_homes LIMIT 1")
    return {"ok":True,"version":"home-1"}

@app.post("/api/home/create")
def home_create(j:HomeModel,authorization:str|None=Header(default=None)):
    model=checked_home(j);owner=secrets.token_urlsafe(32);guest=secrets.token_urlsafe(32)
    with db() as c:
        # A current social session is required for creation; no account or physical address inferred.
        auth(c,authorization,True)
        c.execute("SELECT pg_advisory_xact_lock(879153)")
        c.execute("DELETE FROM private_homes WHERE expires_at<=now()")
        if c.execute("SELECT count(*) AS n FROM private_homes").fetchone()["n"]>=100: raise HTTPException(429,"Capacité privée atteinte")
        c.execute("INSERT INTO private_homes(id,owner_hash,guest_hash,model) VALUES(%s,%s,%s,%s)",(secrets.token_hex(16),digest(owner),digest(guest),Jsonb(model)))
    return {"ownerCode":owner,"guestCode":guest,"model":model}

@app.post("/api/home/open")
def home_open(authorization:str|None=Header(default=None)):
    key=home_key(authorization)
    with db() as c:
        row=c.execute("SELECT model,owner_hash=%s AS owner FROM private_homes WHERE expires_at>now() AND (owner_hash=%s OR (guest_hash=%s AND guest_expires_at>now()))",(key,key,key)).fetchone()
        if not row: raise HTTPException(401,"Code invalide ou expiré")
    return {"model":row["model"],"owner":row["owner"]}

@app.post("/api/home/update")
def home_update(j:HomeModel,authorization:str|None=Header(default=None)):
    key=home_key(authorization);model=checked_home(j)
    with db() as c:
        row=home_owner(c,key,True)
        c.execute("UPDATE private_homes SET model=%s,expires_at=now()+interval '30 days' WHERE id=%s",(Jsonb(model),row["id"]))
    return {"ok":True}

@app.post("/api/home/rotate")
def home_rotate(authorization:str|None=Header(default=None)):
    key=home_key(authorization);guest=secrets.token_urlsafe(32)
    with db() as c:
        row=home_owner(c,key,True)
        c.execute("UPDATE private_homes SET guest_hash=%s,guest_expires_at=now()+interval '24 hours' WHERE id=%s",(digest(guest),row["id"]))
    return {"guestCode":guest}

@app.post("/api/home/delete")
def home_delete(authorization:str|None=Header(default=None)):
    key=home_key(authorization)
    with db() as c:
        row=home_owner(c,key,True)
        c.execute("DELETE FROM private_homes WHERE id=%s",(row["id"],))
    return {"ok":True}
