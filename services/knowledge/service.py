"""Local knowledge service: source-aware ingestion, retrieval and draft schemas.
Uses SQLite FTS5 for a runnable development baseline; not a production multi-tenant store.
"""
import argparse, hashlib, json, sqlite3, sys, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT=Path(__file__).resolve().parents[2]

def connect(path):
    db=sqlite3.connect(path)
    db.row_factory=sqlite3.Row
    db.executescript('''CREATE TABLE IF NOT EXISTS evidence (id TEXT PRIMARY KEY, dataset_id TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, source TEXT NOT NULL, start_s REAL, end_s REAL, payload TEXT NOT NULL);
    CREATE VIRTUAL TABLE IF NOT EXISTS evidence_fts USING fts5(id UNINDEXED, text, tokenize='unicode61');''')
    return db

def put(db, ident, dataset, kind, text, source, start, end, payload):
    if not text or not str(text).strip(): return
    ident=str(ident)
    db.execute('INSERT OR REPLACE INTO evidence VALUES (?,?,?,?,?,?,?,?)',(ident,dataset,kind,str(text),source,start,end,json.dumps(payload,ensure_ascii=False)))
    db.execute('DELETE FROM evidence_fts WHERE id=?',(ident,))
    db.execute('INSERT INTO evidence_fts VALUES (?,?)',(ident,str(text)))

def ingest_catalog(db, root):
    base=Path(root)/'data'/'catalog'
    catalog=json.loads((base/'catalog.json').read_text(encoding='utf-8-sig'))
    count=0
    with db:
        for d in catalog['catalog']:
            put(db,'dataset:'+d['id'],d['id'],'dataset',d.get('title','')+' '+d.get('summary','')+' '+' '.join(d.get('tags',[])), 'supplied_catalog',None,None,d);count+=1
        for filename,kind in [('annotations.jsonl','annotation'),('transcript-cues.jsonl','transcript')]:
            with (base/filename).open(encoding='utf-8-sig') as f:
                for line in f:
                    if not line.strip():continue
                    row=json.loads(line); text=row.get('value') or row.get('text') or row.get('text_raw') or row.get('transcript') or ''
                    if not isinstance(text,str): text=json.dumps(text,ensure_ascii=False)
                    if text.strip():
                        put(db,kind+':'+str(row['id']),str(row.get('dataset_id') or str(row['id']).split('-T')[0]),kind,text,filename,row.get('start_s',row.get('time_s')),row.get('end_s'),row);count+=1
    return count

def ingest_index(db, folder, dataset):
    folder=Path(folder);manifest=json.loads((folder/'manifest.json').read_text(encoding='utf-8-sig'));count=0
    if manifest.get('status') != 'complete': raise ValueError('Only completed index outputs can be imported.')
    source_hash=manifest.get('source_sha256') or manifest.get('config',{}).get('source_sha256') or manifest.get('video_sha256') or hashlib.sha256(json.dumps(manifest,sort_keys=True).encode()).hexdigest()
    with db:
        for filename,kind in [('frames.json','frame'),('transcript.json','transcript')]:
            for i,row in enumerate(json.loads((folder/filename).read_text(encoding='utf-8-sig'))):
                text=row.get('description') or row.get('text') or ''
                ident=f'index:{dataset}:{source_hash}:{kind}:{i}'
                put(db,ident,dataset,kind,text,f'index:{source_hash}',row.get('timestamp_s',row.get('start_s')),row.get('end_s'),row);count+=1
    return count

def search(db, query, limit=20, dataset=None):
    tokens=[x for x in query.split() if x.strip()][:12]
    if not tokens:return []
    expression=' OR '.join('"'+x.replace('"','""')+'"' for x in tokens)
    sql='SELECT e.* FROM evidence_fts f JOIN evidence e ON e.id=f.id WHERE evidence_fts MATCH ?'
    args=[expression]
    if dataset:sql+=' AND e.dataset_id=?';args.append(dataset)
    sql+=' ORDER BY bm25(evidence_fts) LIMIT ?';args.append(min(max(int(limit),1),100))
    return [{**dict(r),'payload':json.loads(r['payload'])} for r in db.execute(sql,args)]

def draft(db,query,dataset=None):
    evidence=search(db,query,10,dataset)
    return {'id':str(uuid.uuid4()),'schema_version':'1.0','status':'unreviewed_draft','query':query,'dataset_id':dataset,'claims':[{'text':e['text'],'evidence_id':e['id'],'provenance':e['source'],'start_s':e['start_s'],'end_s':e['end_s'],'verification':'not_verified'} for e in evidence], 'notice':'Extractive candidate schema; no LLM inference or independent verification has been performed.'}

def serve(db_path,port):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            u=urlsplit(self.path);p=parse_qs(u.query);query=p.get('q',[''])[0][:500];dataset=p.get('dataset',[None])[0]
            if u.path not in ('/health','/search','/draft'):self.send_error(404);return
            with connect(db_path) as db:
                result={'status':'ok'} if u.path=='/health' else search(db,query,dataset=dataset) if u.path=='/search' else draft(db,query,dataset)
            data=json.dumps(result,ensure_ascii=False).encode();self.send_response(200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler);print(f'Knowledge API: http://127.0.0.1:{port}',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()

def main():
    p=argparse.ArgumentParser();p.add_argument('--db',default='knowledge.sqlite3'); sub=p.add_subparsers(dest='command',required=True)
    sub.add_parser('init')
    c=sub.add_parser('import-catalog');c.add_argument('--root',default=str(ROOT/'private-reference'/'enterprise'))
    i=sub.add_parser('import-index');i.add_argument('folder');i.add_argument('--dataset',required=True)
    for name in ('search','draft'):
        s=sub.add_parser(name);s.add_argument('query');s.add_argument('--dataset')
    s=sub.add_parser('serve');s.add_argument('--port',type=int,default=8765)
    a=p.parse_args()
    if a.command=='serve':serve(a.db,a.port);return
    with connect(a.db) as db:
        if a.command=='init':result={'initialized':True}
        elif a.command=='import-catalog':result={'imported':ingest_catalog(db,a.root)}
        elif a.command=='import-index':result={'imported':ingest_index(db,a.folder,a.dataset)}
        elif a.command=='search':result=search(db,a.query,dataset=a.dataset)
        else:result=draft(db,a.query,a.dataset)
    print(json.dumps(result,ensure_ascii=True,indent=2))
if __name__=='__main__':main()
