import tempfile, unittest, uuid
from pathlib import Path
from cloud_render_worker import validate, run

class WorkerTest(unittest.TestCase):
    def job(self):
        return dict(version=1,id=str(uuid.uuid4()),provider="local",kind="reconstruct",dataset="pilot",minutes=10,budgetEUR=0,profile="ultra")
    def test_budget(self):
        j=self.job();j["budgetEUR"]=1
        with self.assertRaises(ValueError): validate(j)
    def test_provider(self):
        j=self.job();j["provider"]="modal"
        with self.assertRaises(ValueError): validate(j)
    def test_path(self):
        j=self.job();j["dataset"]="../bad"
        with self.assertRaises(ValueError): validate(j)
    def test_plan(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); inp=root/"in"; source=inp/"pilot";source.mkdir(parents=True)
            (source/"transforms.json").write_text("{}")
            out=root/"out"
            result=run(self.job(),inp,out,True)
            self.assertEqual(result["status"],"planned")
            self.assertEqual(result["commands"][0][0],"ns-train")
            self.assertFalse(out.exists())

if __name__=="__main__": unittest.main()
