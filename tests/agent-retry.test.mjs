import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
for(const [i,mode] of ['valid','schema_rejected','malformed','truncated','unknown_ids','always_bad'].entries())test('mock Sarvam: '+mode,async()=>{
 const port=37660+i,base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['--import','./tests/mock-sarvam.mjs','server.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',SARVAM_API_KEY:'mock-not-a-real-key',APP_MODE:'auto',MOCK_SCENARIO:mode},stdio:'ignore'});
 try {
 let ready=false;for(let k=0;k<40;k++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready);
 const r=await fetch(base+'/api/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'wire disconnected',language:'hi-IN',checkpoint:'C04'})});const j=await r.json();
 if(mode==='always_bad'){assert.equal(r.status,502);assert.match(j.error,/after retry/);return;}
 assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.provider,'sarvam');assert.equal(j.claims[0].value,'Disconnected wire');
 if(mode==='unknown_ids'){assert.equal(j.claims[0].comparison,'new_unverified');assert.deepEqual(j.claims[0].evidence_ids,[]);}else assert.equal(j.claims[0].comparison,'consistent_with_source');
 const c=await(await fetch(base+'/api/capabilities')).json();assert.equal(c.callsRemaining,['schema_rejected','malformed','truncated'].includes(mode)?148:149);
 }finally{child.kill();}
});
