import contextlib, io, json, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import indexer

class IndexerTests(unittest.TestCase):
    def test_audio_alignment_and_invalid_timestamps(self):
        result=indexer.validate_audio({'segments':[{'start_s':1.2,'end_s':2.5,'text':'hello','language':'en','uncertainty':''}]},30,10)
        self.assertEqual((result[0]['start_s'],result[0]['end_s']),(31.2,32.5))
        with self.assertRaises(indexer.IndexError_): indexer.validate_audio({'segments':[{'start_s':-1,'end_s':2,'text':'x','language':'en','uncertainty':''}]},0,10)
    def test_frame_validation_uses_real_timestamps(self):
        row={'timestamp_s':999,'description':'fan','objects':['fan'],'actions':[],'visible_text':[],'uncertainties':[]}
        self.assertEqual(indexer.validate_vision({'frames':[row]},[(None,4.25)])[0]['timestamp_s'],4.25)
        with self.assertRaises(indexer.IndexError_): indexer.validate_vision({'frames':[]},[(None,1)])
    def test_search_and_temporal_linking(self):
        with tempfile.TemporaryDirectory() as td:
            out=Path(td); frames=[{'timestamp_s':4.0,'description':'red motor','objects':['fan'],'actions':[],'visible_text':[]}]; trans=[{'start_s':3.0,'end_s':5.0,'text':'the fan','language':'en'}]
            indexer.database(out,frames,trans)
            self.assertEqual(frames[0]['nearby_transcript_ids'],['t000000'])
            args=type('Args',(),{'output':out,'query':'motor','limit':10})()
            with contextlib.redirect_stdout(io.StringIO()) as output: indexer.search(args)
            self.assertEqual(json.loads(output.getvalue())[0]['id'],'f000000')
    def test_real_ffmpeg_extraction_if_installed(self):
        if not indexer.shutil.which('ffmpeg') or not indexer.shutil.which('ffprobe'): self.skipTest('FFmpeg and ffprobe not installed')
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); video=root/'clip.mp4'
            indexer.run([indexer.executable('ffmpeg'),'-v','error','-f','lavfi','-i','color=c=red:s=64x64:r=5:d=2','-c:v','mpeg4','-y',str(video)])
            args=type('Args',(),{'every_frame':True,'fps':.2,'max_frames':20})()
            frames=indexer.parse_frames(video,args,root)
            self.assertEqual(len(frames),10);self.assertAlmostEqual(frames[5][1],1.0,places=2)
            self.assertFalse(indexer.probe(video)['has_audio'])
    def test_complete_pipeline_with_fake_gemini(self):
        if not indexer.shutil.which('ffmpeg') or not indexer.shutil.which('ffprobe'): self.skipTest('FFmpeg and ffprobe not installed')
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); video=root/'sample.mp4'; out=root/'output'
            indexer.run([indexer.executable('ffmpeg'),'-v','error','-f','lavfi','-i','color=c=red:s=64x64:r=5:d=2','-f','lavfi','-i','sine=frequency=440:duration=2','-shortest','-c:v','mpeg4','-c:a','aac','-y',str(video)])
            args=type('Args',(),{'video':video,'output':out,'fps':1.0,'every_frame':False,'batch_size':2,'audio_chunk_seconds':5,'no_audio':False,'model':'mock-model','max_frames':20,'max_requests':10,'dry_run':False,'resume':False})()
            def fake(model,parts,schema):
                if schema is indexer.VISION_SCHEMA:
                    count=sum(1 for part in parts if 'inlineData' in part)
                    return {'frames':[{'timestamp_s':0,'description':'red frame','objects':[],'actions':[],'visible_text':[],'uncertainties':[]} for _ in range(count)]},{}
                return {'segments':[{'start_s':0,'end_s':1,'text':'test audio','language':'en','uncertainty':'synthetic'}]},{}
            with patch.dict(os.environ,{'GEMINI_API_KEY':'test-only'}),patch.object(indexer,'gemini',side_effect=fake) as model,contextlib.redirect_stdout(io.StringIO()):
                indexer.index(args); self.assertEqual(model.call_count,2)
                args.resume=True; indexer.index(args); self.assertEqual(model.call_count,2)
            self.assertEqual(json.loads((out/'manifest.json').read_text(encoding='utf-8'))['status'],'complete')
            self.assertTrue((out/'knowledge.sqlite3').is_file())
if __name__=='__main__': unittest.main()
