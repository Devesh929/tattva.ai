'use strict';
const splash=document.getElementById('splash'),home=document.getElementById('home'),camera=document.getElementById('camera'),phone=document.getElementById('phone'),video=document.getElementById('video'),error=document.getElementById('video-error');
video.muted=true;video.defaultMuted=true;video.volume=0;
const clock=document.getElementById('phone-time');function updateClock(){clock.textContent=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',hour12:false}).format(new Date())}updateClock();setInterval(updateClock,30000);
setTimeout(()=>{splash.hidden=true;home.hidden=false;phone.classList.add('ready')},1200);
let requested=false;
const activity=document.getElementById('activity'),toggle=document.getElementById('activity-toggle');
let questionAudio=null;
const waveRed=document.getElementById('red-wave'),waveBlue=document.getElementById('blue-wave'),fillRed=document.getElementById('red-fill'),fillBlue=document.getElementById('blue-fill');
let waveFrame=0;
function animateWaves(now){const t=now/1000;let red='',blue='';for(let i=0;i<=120;i++){const x=i*1000/120, edge=Math.sin(Math.PI*i/120);const yRed=64-edge*(Math.sin(i*.21-t*2.5)*13+Math.sin(i*.39+t*1.4)*5);const yBlue=70-edge*(Math.sin(i*.19+t*2.1)*12+Math.sin(i*.34-t*1.7)*5);red+=`${i?'L':'M'}${x.toFixed(1)} ${yRed.toFixed(1)} `;blue+=`${i?'L':'M'}${x.toFixed(1)} ${yBlue.toFixed(1)} `}waveRed.setAttribute('d',red);waveBlue.setAttribute('d',blue);fillRed.setAttribute('d',red+'L1000 120 L0 120 Z');fillBlue.setAttribute('d',blue+'L1000 120 L0 120 Z');waveFrame=requestAnimationFrame(animateWaves)}
waveFrame=requestAnimationFrame(animateWaves);
function formatTime(seconds){if(!Number.isFinite(seconds))return '--:--';const whole=Math.floor(seconds);return `${String(Math.floor(whole/60)).padStart(2,'0')}:${String(whole%60).padStart(2,'0')}`}
function updateStats(){document.getElementById('stat-rate').textContent=`${video.playbackRate.toFixed(2)}×`;document.getElementById('stat-resolution').textContent=video.videoWidth?`${video.videoWidth} × ${video.videoHeight}`:'—';const quality=video.getVideoPlaybackQuality?.();document.getElementById('stat-frames').textContent=quality?`${quality.totalVideoFrames} / ${quality.droppedVideoFrames}`:'Unavailable';let buffer=0;for(let i=0;i<video.buffered.length;i++){if(video.buffered.start(i)<=video.currentTime&&video.buffered.end(i)>=video.currentTime){buffer=video.buffered.end(i)-video.currentTime;break}}document.getElementById('stat-buffer').textContent=`${buffer.toFixed(1)} s`;document.getElementById('stat-date').textContent=new Date().toLocaleTimeString()}
video.addEventListener('timeupdate',updateStats);video.addEventListener('loadedmetadata',updateStats);
toggle.addEventListener('click',()=>{activity.hidden=!activity.hidden;toggle.textContent=activity.hidden?'ℹ':'×';toggle.setAttribute('aria-expanded',String(!activity.hidden));toggle.setAttribute('aria-label',activity.hidden?'Show video details':'Hide video details')});
async function playQuestion(key){if(!requested||video.paused||video.ended)return;if(questionAudio){questionAudio.pause();questionAudio.currentTime=0}const audio=new Audio(`/mobile/audio/${key}.wav`);questionAudio=audio;const status=document.getElementById('stat-question');try{await audio.play();if(questionAudio===audio)status.textContent=`Question ${key} playing`;audio.addEventListener('ended',()=>{if(questionAudio===audio){status.textContent='Ready'}},{once:true})}catch{if(questionAudio===audio){status.textContent='Unavailable'}}}
document.addEventListener('keydown',event=>{if(event.repeat||event.ctrlKey||event.altKey||event.metaKey)return;const key=event.key.toUpperCase();if(['A','B','C'].includes(key))playQuestion(key)});
async function startCapture(){if(requested)return;requested=true;home.hidden=true;camera.hidden=false;phone.classList.add('is-landscape');document.body.classList.add('capturing');activity.hidden=false;video.muted=true;video.volume=0;try{if(video.readyState<1)await new Promise((resolve,reject)=>{video.addEventListener('loadedmetadata',resolve,{once:true});video.addEventListener('error',reject,{once:true});video.load()});video.currentTime=Math.min(292,Math.max(0,video.duration-0.1));await video.play()}catch{error.hidden=false}}
document.getElementById('start-capture').addEventListener('click',startCapture);
video.addEventListener('error',()=>{if(requested)error.hidden=false});
window.addEventListener('pagehide',()=>{video.pause();questionAudio?.pause()});
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('/mobile/sw.js').catch(()=>{});

video.addEventListener('ended',()=>phone.classList.add('video-ended'));
