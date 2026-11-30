import assert from 'node:assert/strict';
const realFetch=globalThis.fetch;
let n=0;
const good = {language:'hi-IN',spoken_response:'समझ गया।',claims:[{field:'electrical_finding',value:'Disconnected wire',certainty:'asserted',comparison:'consistent_with_source',evidence_ids:['s16_n'],knowledge_ids:['K01'],explanation:'Reported in narration.',safety_review_required:false}],missing_fields:['basis'],followup_question:'क्या आपने इसे देखा?',next_action:{type:'stay_and_clarify',checkpoint_id:'C04'}};
globalThis.fetch=async (url,opts)=>{
 if(!String(url).startsWith('https://api.sarvam.ai/'))return realFetch(url,opts);
 const body=JSON.parse(opts.body);n++;
 const mode=process.env.MOCK_SCENARIO;
 if(mode==='mobile'){const context=JSON.parse(body.messages[1].content);assert.equal(context.cue.id,'pump-A');assert.equal(context.question,'मोटर को बिजली मिल रही थी, फिर भी वह अपने आप चालू नहीं हो रही थी। इस लक्षण से आपको कैपेसिटर के सर्किट पर शक क्यों हुआ?');}
 if(n===1)assert.equal(body.response_format.type,'json_schema');
 else assert.equal(body.response_format.type,'json_object');
 if(mode==='schema_rejected' && n===1)return new Response('{}',{status:400});
 const obj=structuredClone(good);
 if(mode==='unknown_ids'){obj.claims[0].evidence_ids=['fake_id'];}
 if(mode==='malformed' && n===1 || mode==='always_bad')delete obj.claims;
 return Response.json({choices:[{finish_reason:mode==='truncated'&&n===1?'length':'stop',message:{content:JSON.stringify(obj)}}]});
};
