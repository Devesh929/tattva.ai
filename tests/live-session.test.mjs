import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {EventEmitter,once} from 'node:events';
import {WebSocket} from 'ws';
import {attachLive} from '../live-session.mjs';

class MockSpeech extends EventEmitter{
  constructor(url,options){super();assert.match(url,/speech-to-text-realtime/);assert.equal(options.headers['api-subscription-key'],'test-key');this.readyState=WebSocket.OPEN;this.bufferedAmount=0;queueMicrotask(()=>this.emit('open'));}
  send(data){const packet=JSON.parse(data);assert.equal(packet.event,'audio_input');queueMicrotask(()=>this.emit('message',Buffer.from(JSON.stringify({event:'transcript.final',text:'This is a pump',language:'en-IN'}))));}
  terminate(){this.readyState=WebSocket.CLOSED;}
}
async function setup(options={}){
 const server=http.createServer((req,res)=>res.end('ok'));let prompt;
 const sarvam=async(endpoint,body)=>{const data=JSON.parse(body);if(endpoint.includes('chat')){prompt=JSON.parse(data.messages.at(-1).content);return {choices:[{message:{content:'What did you check?'}}]}}return {audios:[Buffer.from('audio').toString('base64')]};};
 const fetchVision=async()=>Response.json({candidates:[{content:{parts:[{text:'A blue pump is visible.'}]}}]});
 const ws=attachLive(server,{env:{SARVAM_API_KEY:'test-key',GEMINI_API_KEY:'test-key'},live:true,models:{llm:'mock',tts:'mock'},pipeline:{query:async()=>[{id:'e1',text:'pump evidence',source:'catalog'}]},providerWebSocket:MockSpeech,fetchVision,...options,sarvam});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
 return {server,ws,port,getPrompt:()=>prompt};
}
function waitFor(client,type){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{client.off('message',onMessage);reject(Error('Timed out waiting for '+type));},4000);function onMessage(raw){const data=JSON.parse(raw.toString());if(data.type===type){clearTimeout(timer);client.off('message',onMessage);resolve(data);}}client.on('message',onMessage);});}
test('live session combines streaming transcript, frame and retrieved evidence',async()=>{
 const app=await setup();const client=new WebSocket(`ws://127.0.0.1:${app.port}/api/live/session`,{origin:`http://127.0.0.1:${app.port}`});
 try{await once(client,'open');const listening=waitFor(client,'status');client.send(JSON.stringify({type:'start',consent:true}));assert.equal((await listening).state,'listening');client.send(JSON.stringify({type:'frame',data:'/9j/AAAA'}));const visual=waitFor(client,'visual'),answer=waitFor(client,'assistant'),audio=waitFor(client,'audio');client.send(Buffer.alloc(3200));assert.match((await visual).description,/blue pump/);assert.equal((await answer).text,'What did you check?');assert.equal((await audio).mime,'audio/wav');assert.equal(app.getPrompt().spoken_transcript,'This is a pump');assert.match(app.getPrompt().visual_observation.description,/blue pump/);assert.equal(app.getPrompt().retrieved_evidence[0].id,'e1');}
 finally{client.terminate();app.ws.close();await new Promise(r=>app.server.close(r));}
});
test('live session requires consent before connecting to providers',async()=>{
 const app=await setup();const client=new WebSocket(`ws://127.0.0.1:${app.port}/api/live/session`,{origin:`http://127.0.0.1:${app.port}`});
 try{await once(client,'open');const error=waitFor(client,'error');client.send(JSON.stringify({type:'start'}));assert.match((await error).message,/Consent/);}
 finally{client.terminate();app.ws.close();await new Promise(r=>app.server.close(r));}
});
test('live session rejects a foreign origin',async()=>{
 const app=await setup();const client=new WebSocket(`ws://127.0.0.1:${app.port}/api/live/session`,{origin:'https://example.org'});
 try{const [error]=await once(client,'error');assert.ok(error);}
 finally{client.terminate();app.ws.close();await new Promise(r=>app.server.close(r));}
});
test('live session reports missing provider keys',async()=>{
 const app=await setup({env:{},live:false});const client=new WebSocket(`ws://127.0.0.1:${app.port}/api/live/session`,{origin:`http://127.0.0.1:${app.port}`});
 try{await once(client,'open');const error=waitFor(client,'error');client.send(JSON.stringify({type:'start',consent:true}));assert.match((await error).message,/SARVAM_API_KEY and GEMINI_API_KEY/);}
 finally{client.terminate();app.ws.close();await new Promise(r=>app.server.close(r));}
});
