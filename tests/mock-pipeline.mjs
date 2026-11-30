const original=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
 if(!String(url).startsWith('https://api.sarvam.ai/'))return original(url,options);
 const payload=JSON.parse(options.body);const context=JSON.parse(payload.messages[1].content);const id=context.evidence[0].id;
 return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({claims:[{text:'Candidate source observation',evidence_ids:[process.env.MOCK_INVALID==='1'?'invented':id]}]})}}]});
};
