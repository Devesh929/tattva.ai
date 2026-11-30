import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url), key=process.env.SARVAM_API_KEY;
if(!key){console.error('Set SARVAM_API_KEY in your terminal; do not put it in source.');process.exit(1)}
const cfg=JSON.parse(await readFile(new URL('public/mobile/cues.json',root),'utf8'));
await mkdir(new URL('public/mobile/audio/',root),{recursive:true});
for(const c of cfg.cues){
 const r=await fetch('https://api.sarvam.ai/text-to-speech',{method:'POST',headers:{'Content-Type':'application/json','api-subscription-key':key},body:JSON.stringify({text:c.question_hi,language_code:'hi-IN',model:cfg.tts.model,speaker:process.env.SARVAM_TTS_SPEAKER||cfg.tts.speaker,pace:1,output_audio_codec:'wav'}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw new Error(`Sarvam HTTP ${r.status} for ${c.key}. Check model, speaker and key.`);
 const data=await r.json();if(typeof data.audios?.[0]!=='string')throw new Error('No audio returned');
 const audio=Buffer.from(data.audios[0],'base64');if(audio.toString('ascii',0,4)!=='RIFF')throw new Error('Expected WAV container');
 await writeFile(new URL('public/'+c.audio_path,root),audio); console.log(`Generated ${c.audio_path} (${audio.length} bytes)`);
}
