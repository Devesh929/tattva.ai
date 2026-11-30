import importlib.util, json, tempfile, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('knowledge',Path(__file__).with_name('service.py')); service=importlib.util.module_from_spec(spec);spec.loader.exec_module(service)
class KnowledgeTest(unittest.TestCase):
 def test_ingest_search_draft_and_idempotency(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);base=root/'data'/'catalog';base.mkdir(parents=True)
   (base/'catalog.json').write_text(json.dumps({'catalog':[{'id':'pump','title':'Pump motor','summary':'Water pump'}]}),encoding='utf-8')
   (base/'annotations.jsonl').write_text(json.dumps({'id':'a1','dataset_id':'pump','value':'Loose capacitor wire','start_s':2,'end_s':3})+'\n',encoding='utf-8')
   (base/'transcript-cues.jsonl').write_text(json.dumps({'id':'t1','dataset_id':'pump','text':'Check wire'})+'\n',encoding='utf-8')
   with service.connect(':memory:') as db:
    self.assertEqual(service.ingest_catalog(db,root),3);service.ingest_catalog(db,root)
    self.assertEqual(db.execute('SELECT count(*) FROM evidence').fetchone()[0],3)
    self.assertEqual(service.search(db,'capacitor')[0]['id'],'annotation:a1')
    self.assertEqual(service.draft(db,'capacitor')['claims'][0]['verification'],'not_verified')
    self.assertEqual(service.search(db,'capacitor',dataset='other'),[])
 def test_import_index(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp)
   for name,data in [('manifest.json',{'status':'complete','config':{'source_sha256':'abc'}}),('frames.json',[{'description':'pump','timestamp_s':3}]),('transcript.json',[{'text':'wire','start_s':2,'end_s':4}])]: (p/name).write_text(json.dumps(data),encoding='utf-8')
   with service.connect(':memory:') as db:
    self.assertEqual(service.ingest_index(db,p,'pump'),2)
    self.assertEqual(service.search(db,'wire')[0]['start_s'],2)
if __name__=='__main__': unittest.main()
