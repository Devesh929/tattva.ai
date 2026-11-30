import contextlib, importlib.util, io, json, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('indexer',ROOT/'video_indexer'/'indexer.py'); indexer=importlib.util.module_from_spec(spec);spec.loader.exec_module(indexer)
spec2=importlib.util.spec_from_file_location('knowledge',ROOT/'services'/'knowledge'/'service.py'); knowledge=importlib.util.module_from_spec(spec2);spec2.loader.exec_module(knowledge)
class WorkflowTest(unittest.TestCase):
 def test_generated_index_becomes_searchable_draft_with_provenance(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);video=root/'clip.mp4';video.write_bytes(b'synthetic fixture');out=root/'output'
   args=type('Args',(),{'video':video,'output':out,'fps':.2,'every_frame':False,'batch_size':6,'audio_chunk_seconds':30,'no_audio':True,'model':'mock','max_frames':1000,'max_requests':250,'dry_run':False,'resume':False})()
   def fake_frames(video,args,tmp):
    f=tmp/'frame.jpg';f.write_bytes(b'synthetic jpeg');return [(f,3.0)]
   def fake_model(model,parts,schema):
    return {'frames':[{'timestamp_s':3,'description':'capacitor wire near motor','objects':['wire'],'actions':[],'visible_text':[],'uncertainties':[]}]},{}
   with patch.dict(os.environ,{'GEMINI_API_KEY':'mock'}),patch.object(indexer,'probe',return_value={'duration_s':5,'fps':25,'has_audio':False}),patch.object(indexer,'parse_frames',side_effect=fake_frames),patch.object(indexer,'gemini',side_effect=fake_model),contextlib.redirect_stdout(io.StringIO()): indexer.index(args)
   manifest=json.loads((out/'manifest.json').read_text(encoding='utf-8'))
   with knowledge.connect(':memory:') as db:
    self.assertEqual(knowledge.ingest_index(db,out,'pump'),1)
    result=knowledge.draft(db,'capacitor','pump');self.assertEqual(len(result['claims']),1)
    self.assertIn(manifest['config']['source_sha256'],result['claims'][0]['evidence_id'])
    self.assertEqual(result['claims'][0]['verification'],'not_verified')
if __name__=='__main__':unittest.main()
