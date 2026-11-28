import os,time,unittest
from pathlib import Path
import psycopg
from fastapi.testclient import TestClient
from api.index import app
class ConnectTest(unittest.TestCase):
    def test_room_sync_chat_block_close(self):
        with psycopg.connect(os.environ["DATABASE_URL"]) as c:
            c.execute(Path("schema.sql").read_text())
        a,b,other=TestClient(app),TestClient(app),TestClient(app)
        def post(client,path,body,session=None,code=200):
            r=client.post("/api/"+path,json=body,headers={"Authorization":"Bearer "+session["token"]} if session else {})
            self.assertEqual(r.status_code,code,r.text)
            return r.json()
        self.assertTrue(a.get("/api/health").json()["ok"])
        self.assertEqual(a.get("/api/ping").json()["version"],"connect-1.1")
        sa=post(a,"join",{"nick":"Alice","room":None})
        sb=post(b,"join",{"nick":"Bob","room":sa["room"]})
        sc=post(other,"join",{"nick":"Charlie","room":None})
        self.assertNotEqual(sa["token"],sb["token"])
        self.assertNotEqual(sa["room"],sc["room"])
        p={"lat":47.5595,"lon":-1.4018,"heading":90,"mode":"walk"}
        time.sleep(1.1)
        post(a,"sync",p,sa)
        r=post(b,"sync",{**p,"mode":"car"},sb)
        self.assertEqual([x["nick"] for x in r["players"]],["Alice"])
        self.assertNotIn("token",r["players"][0])
        self.assertEqual(post(other,"sync",p,sc)["players"],[])
        post(a,"chat",{"body":"Bonjour Bob"},sa)
        post(a,"chat",{"body":"Spam"},sa,429)
        time.sleep(1.1)
        self.assertEqual(post(b,"sync",p,sb)["messages"][0]["body"],"Bonjour Bob")
        self.assertEqual(post(other,"sync",p,sc)["messages"],[])
        post(b,"block",{"member":sa["id"]},sb)
        time.sleep(1.1)
        r=post(b,"sync",p,sb)
        self.assertEqual(r["players"],[])
        self.assertEqual(r["messages"],[])
        post(b,"sync",{**p,"lat":99},sb,422)
        post(b,"close",{},sb,403)
        post(a,"close",{},sa)
        post(b,"sync",p,sb,401)
        post(other,"close",{},sc)
    def test_private_home_authorization(self):
        with psycopg.connect(os.environ["DATABASE_URL"]) as c:
            c.execute(Path("schema.sql").read_text())
        a,b=TestClient(app),TestClient(app)
        def post(client,path,body,token=None,code=200):
            r=client.post("/api/"+path,json=body,headers={"Authorization":"Bearer "+token} if token else {})
            self.assertEqual(r.status_code,code,r.text)
            return r.json()
        room=post(a,"join",{"nick":"Owner","room":None})
        model={"width":5,"depth":6,"height":2.7,"points":[[0,0,0],[1,1,1]]}
        post(a,"home/create",model,None,401)
        home=post(a,"home/create",model,room["token"])
        owner,guest=home["ownerCode"],home["guestCode"]
        self.assertNotEqual(owner,guest)
        self.assertTrue(post(a,"home/open",{},owner)["owner"])
        self.assertEqual(post(b,"home/open",{},guest),{"model":model,"owner":False})
        post(b,"home/open",{},"x"*43,401)
        post(b,"home/update",model,guest,403)
        post(b,"home/rotate",{},guest,403)
        post(b,"home/delete",{},guest,403)
        post(a,"home/update",{**model,"points":[[100,0,0]]},owner,422)
        model["width"]=7
        post(a,"home/update",model,owner)
        self.assertEqual(post(b,"home/open",{},guest)["model"]["width"],7)
        new=post(a,"home/rotate",{},owner)["guestCode"]
        post(b,"home/open",{},guest,401)
        self.assertEqual(post(b,"home/open",{},new)["model"],model)
        post(a,"home/delete",{},owner)
        post(b,"home/open",{},new,401)
        post(a,"close",{},room["token"])
if __name__=="__main__":unittest.main()
