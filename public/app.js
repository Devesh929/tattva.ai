'use strict';
const $ = id => document.getElementById(id), D = window.TATTVA_DATA, road = D['interview-roadmap'], all = road.checkpoints, evidence = D.evidence, refs = D['technical-knowledge'], video = $('video'), panel = $('panel');
const KEY = 'tattva-studio-v1';
let stored = {};
try {
    stored = JSON.parse(localStorage.getItem(KEY) || '{}');
}
catch { }
let records = Array.isArray(stored.records) ? stored.records : [], history = [], active = all.find(x => x.id === 'C04'), path = road.quick_demo_path, followups = 0, tab = 'claims', busy = false, live = false, detected = 'hi-IN', started = false, sourceMatch = false, objectURL = null, clipToken = 0, speakToken = 0, voiceAudio = null, recorder = null, stream = null, recordTimer = null, toastTimer = null, lastInputSource = 'participant_text', lastProviderTranscript = null, storyIndex = 0, storyCaptions = false;
function persist() { try {
    localStorage.setItem(KEY, JSON.stringify({ ...stored, records }));
}
catch {
    toast('Browser storage is unavailable. Export your data before closing.');
} }
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4800); }
function el(tag, text, cls) { const n = document.createElement(tag); if (text !== undefined)
    n.textContent = text; if (cls)
    n.className = cls; return n; }
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lang = () => $('language').value === 'auto' ? detected : $('language').value;
const isHi = () => lang() === 'hi-IN';
const label = s => String(s).replaceAll('_', ' ');
function state(s, working = false) { $('voice-state').textContent = s; $('wave').classList.toggle('listening', working); }
function setBusy(v) { busy = v; for (const id of ['start', 'full', 'submit', 'skip', 'mic', 'replay', 'speak-question', 'confirm'])
    $(id).disabled = v; if (recorder?.state === 'recording')
    $('mic').disabled = false; document.querySelectorAll('.checkpoint').forEach(b => b.disabled = v); }
function stopSpeech() { speakToken++; if (voiceAudio) {
    voiceAudio.pause();
    voiceAudio.src = '';
    voiceAudio = null;
} if ('speechSynthesis' in window)
    speechSynthesis.cancel(); }
function cancelClip() { clipToken++; video.pause(); $('roi').setAttribute('hidden', ''); }
function route() { const valid = location.hash === '#studio' ? 'studio' : 'home'; document.querySelectorAll('.page').forEach(p => p.hidden = p.id !== valid); if (valid !== 'studio') { cancelClip(); stopSpeech(); if (recorder?.state === 'recording') recorder.stop(); } window.scrollTo(0, 0); }
window.addEventListener('hashchange', route);
route();
async function api(url, body, opts = {}) { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(url === '/api/turn' ? 75000 : 40000), ...opts }); if (!r.ok) {
    let msg = 'Request failed';
    try {
        msg = (await r.json()).error || msg;
    }
    catch { }
    throw Error(msg);
} return r; }
async function capabilities() { if (location.protocol === 'file:') {
    setMode(false, 'Standalone HTML · local evaluation');
    return;
} try {
    const r = await fetch('/api/capabilities', { signal: AbortSignal.timeout(5000) });
    if (!r.ok)
        throw Error();
    const c = await r.json();
    setMode(c.live, c.live ? 'Sarvam configured · live API' : 'Key-free evaluation');
    if (c.hasVideo)
        setVideo('/source-video.mp4');
}
catch {
    setMode(false, 'Local evaluation · server unavailable');
} }
function setMode(on, msg) { live = on; $('mode').textContent = msg; $('setup-mode').textContent = msg; $('mic').title = on ? 'Record up to 25 seconds; audio sent to Sarvam' : 'Live recording requires the local server and a Sarvam key'; }
function setVideo(url) { cancelClip(); stopSpeech(); if (objectURL && objectURL !== url)
    URL.revokeObjectURL(objectURL); objectURL = url.startsWith('blob:') ? url : null; video.src = url; video.hidden = false; $('fallback').hidden = true; video.load(); sourceMatch = false; }
$('video-file').addEventListener('change', () => { const file = $('video-file').files?.[0]; if (file)
    setVideo(URL.createObjectURL(file)); });
video.addEventListener('loadedmetadata', () => { sourceMatch = Math.abs(video.duration - D['video-analysis'].source.duration_seconds) < 2 && Math.abs(video.videoWidth / video.videoHeight - 16 / 9) < .03; if (!sourceMatch) {
    $('enable-roi').checked = false;
    toast('This clip differs from the analyzed video. Timestamp context may not match.');
}
else
    toast('Video loaded. Ready for guided clips.'); });
video.addEventListener('error', () => { video.hidden = true; $('fallback').hidden = false; toast('Video could not play. Choose the original MP4.'); });
video.addEventListener('play', () => { $('roi').setAttribute('hidden', ''); });
video.addEventListener('timeupdate', () => { if (active.id === 'C03') highlight(); });
video.addEventListener('seeking', () => $('roi').setAttribute('hidden', ''));
function highlight() { const region = D['video-highlights'].regions.find(r => r.focus_s === active.clip.focus_s); const svg = $('roi'); svg.replaceChildren(); const mechanicalClip = active.id === 'C03' && video.currentTime >= 247 && video.currentTime <= 253; if (!region || !sourceMatch || (!mechanicalClip && (!$('enable-roi').checked || !video.paused || Math.abs(video.currentTime - region.focus_s) > .4))) {
    svg.setAttribute('hidden', '');
    return;
} const ns = 'http://www.w3.org/2000/svg', b = region.bbox, x = b.x * 1000, y = b.y * 562.5, w = b.w * 1000, h = b.h * 562.5, shape = document.createElementNS(ns, region.shape === 'ellipse' ? 'ellipse' : 'rect'); const attrs = region.shape === 'ellipse' ? { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2 } : { x, y, width: w, height: h, rx: 10 }; Object.entries({ ...attrs, fill: 'none', stroke: '#d9f4a7', 'stroke-width': 5, 'stroke-dasharray': '12 5' }).forEach(([k, v]) => shape.setAttribute(k, v)); svg.append(shape); svg.removeAttribute('hidden'); }
function seek(s) { cancelClip(); if (!video.hidden && Number.isFinite(video.duration)) {
    video.currentTime = Math.min(Math.max(0, s), video.duration);
    video.addEventListener('seeked', highlight, { once: true });
}
else
    $('fallback-focus').textContent = 'Source timestamp ' + fmt(s); }
function waitEvent(target, event, timeout = 3000) { return new Promise(resolve => { let done = false; const finish = () => { if (done)
    return; done = true; clearTimeout(t); target.removeEventListener(event, finish); resolve(); }; const t = setTimeout(finish, timeout); target.addEventListener(event, finish, { once: true }); }); }
async function playClip() { cancelClip(); const token = clipToken, clip = active.clip; $('clip-label').textContent = `${active.title} · ${fmt(clip.start_s)}–${fmt(clip.end_s)}`; $('fallback-focus').textContent = `Reference checkpoint: ${fmt(clip.focus_s)} · ${active.title}`; if (video.hidden || !Number.isFinite(video.duration) || !sourceMatch)
    return; if (clip.end_s > video.duration)
    return; video.currentTime = clip.start_s; await waitEvent(video, 'seeked'); if (token !== clipToken)
    return; try {
    await video.play();
}
catch {
    toast('Press play to review the clip manually.');
    return;
} await new Promise(resolve => { const timer = setInterval(() => { if (token !== clipToken || video.currentTime >= clip.end_s || video.paused || video.ended) {
    clearInterval(timer);
    resolve();
} }, 80); }); if (token !== clipToken)
    return; video.pause(); video.currentTime = clip.focus_s; await waitEvent(video, 'seeked'); if (token === clipToken)
    highlight(); }
async function speak(text, language = lang()) {
    if (!text)
        return;
    stopSpeech();
    const token = speakToken;
    video.pause();
    state('Speaking…', true);
    if (live) {
        try {
            const r = await api('/api/speak', { text, language });
            const blob = await r.blob();
            if (token !== speakToken)
                return;
            const url = URL.createObjectURL(blob);
            const a = new Audio(url);
            voiceAudio = a;
            await new Promise((resolve, reject) => { a.onended = resolve; a.onerror = reject; a.onpause = resolve; a.play().catch(reject); }).finally(() => URL.revokeObjectURL(url));
            if (token === speakToken)
                state('Ready for your answer');
            return;
        }
        catch (e) {
            toast('Voice playback unavailable: ' + e.message);
        }
    }
    if (token !== speakToken)
        return;
    if ('speechSynthesis' in window) {
        const voices = speechSynthesis.getVoices();
        const voice = voices.find(v => v.lang.toLowerCase().startsWith(language.slice(0, 2)));
        if (voice) {
            await new Promise(resolve => { const utter = new SpeechSynthesisUtterance(text); utter.lang = language; utter.voice = voice; utter.rate = 1.2; utter.onend = resolve; utter.onerror = resolve; speechSynthesis.speak(utter); setTimeout(resolve, 18000); });
            if (token === speakToken)
                state('Ready · device voice');
            return;
        }
    }
    state('Ready · captions only');
}
function questionFor(c) { return c.question[lang()] || c.question['en-IN']; }
function renderTimeline() { const titlesHi = {'Initial symptoms':'शुरुआती लक्षण','Nameplate':'नेमप्लेट','Mechanical reasoning':'यांत्रिक जाँच','Electrical finding':'बिजली से जुड़ी समस्या','Partial outcome':'आंशिक परिणाम','Decision context':'निर्णय का संदर्भ','Outcome and current':'परिणाम और करंट','Source discrepancy':'स्रोत में अंतर'}; $('timeline').replaceChildren(...all.map(c => { const b = el('button', undefined, 'checkpoint' + (c.id === active.id ? ' active' : '')); b.type = 'button'; b.append(el('strong', fmt(c.clip.focus_s)), el('span', $('page-language').value === 'hi' ? (titlesHi[c.title] || c.title) : c.title)); b.onclick = () => { if (!busy)
    selectCheckpoint(c, true); }; b.disabled = busy; return b; })); }
async function selectCheckpoint(c, play = false) { active = c; started = true; followups = 0; lastProviderTranscript = null; lastInputSource = 'participant_text'; $('answer').value = ''; $('agent-message').textContent = ''; $('question').textContent = questionFor(c); $('clip-label').textContent = `${c.title} · ${fmt(c.clip.start_s)}–${fmt(c.clip.end_s)}`; renderTimeline(); renderPanel(); if (play) {
    setBusy(true);
    try {
        state('Reviewing selected clip');
        await playClip();
        if (location.hash === '#studio')
            await speak($('question').textContent);
    }
    finally {
        setBusy(false);
    }
}
else
    seek(c.clip.focus_s); }
async function startInterview(full = false) { path = full ? road.full_path : road.quick_demo_path; history = []; setBusy(true); try {
    await speak(isHi() ? road.intro_hi : road.intro_en);
}
finally {
    setBusy(false);
} await selectCheckpoint(all.find(x => x.id === path[0]), true); }
function next() { const i = path.indexOf(active.id), nextId = i < 0 ? path[0] : path[i + 1]; if (nextId)
    selectCheckpoint(all.find(x => x.id === nextId), true);
else {
    $('agent-message').textContent = 'Interview complete. Review, confirm and export your candidate annotations.';
    state('Interview complete');
    started = false;
    toast('Interview complete. Confirm drafts before export.');
} }
$('start').onclick = () => startInterview(false);
$('full').onclick = () => startInterview(true);
$('skip').onclick = next;
$('replay').onclick = async () => { setBusy(true); try {
    await playClip();
}
finally {
    setBusy(false);
} };
$('speak-question').onclick = () => speak($('question').textContent);
$('language').onchange = () => { $('question').textContent = questionFor(active); };
$('settings-open').onclick = () => $('setup').showModal();
$('local-mode').onclick = () => { setMode(false, 'Key-free evaluation · manually selected'); $('setup').close(); };
$('retry-live').onclick = () => capabilities();
$('enable-roi').onchange = highlight;
function localTurn(text) { const unknown = /^(i don.?t know|not sure|unknown|पता नहीं|नहीं पता|मालूम नहीं)[.! ]*$/i.test(text.trim()); const cp = active; const q = followups === 0 ? (isHi() ? cp.followup_examples_hi?.[0] : 'What evidence in the clip supports your explanation?') : null; return { language: lang(), provider: 'local_manual', spoken_response: unknown ? (isHi() ? 'कोई बात नहीं। इसे अनिश्चित रखेंगे।' : 'That is fine. We will leave this unresolved.') : (isHi() ? 'आपका जवाब दर्ज किया गया है।' : 'Your explanation has been recorded.'), claims: unknown ? [] : [{ field: 'reported_explanation', value: text, certainty: /\b(maybe|possibly|perhaps|might)\b|शायद|हो सकता/i.test(text) ? 'possible' : 'asserted', comparison: 'new_unverified', evidence_ids: [], knowledge_ids: [], explanation: 'Local evaluation: captured as entered. Compare manually with reference evidence; no LLM validation.', safety_review_required: true }], missing_fields: cp.required_fields, followup_question: unknown ? null : q || null, next_action: { type: q && !unknown ? 'stay_and_clarify' : 'request_confirmation', checkpoint_id: cp.id } }; }
async function submitAnswer() {
    if (busy)
        return;
    const text = $('answer').value.trim();
    if (!text) {
        toast('Speak or type an explanation first.');
        return;
    }
    if (!started) {
        started = true;
        $('question').textContent = questionFor(active);
    }
    setBusy(true);
    cancelClip();
    stopSpeech();
    state(live ? 'Comparing evidence…' : 'Recording local draft…', true);
    let result;
    try {
        if (live) {
            try {
                result = await (await api('/api/turn', { text, language: lang(), checkpoint: active.id, question: $('question').textContent, history, claims: records, followups })).json();
            }
            catch (e) {
                toast(e.message + ' Local mode is available via Setup or retry.');
                state('Live reasoning failed · answer preserved');
                return;
            }
        }
        else
            result = localTurn(text);
        const timestamp = new Date().toISOString();
        const turnId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        for (const c of result.claims) {
            records.push({ ...c, id: turnId + '-' + records.length, checkpoint: active.id, start_s: active.clip.start_s, end_s: active.clip.end_s, focus_s: active.clip.focus_s, raw_input: text, provider_transcript: lastInputSource === 'participant_voice' ? lastProviderTranscript : null, source: lastInputSource, provider: result.provider, created_at: timestamp, participant_confirmed: false, reviewer_approved: false, rights_status: 'source_rights_unverified' });
        }
        history.push({ role: 'participant', text }, { role: 'assistant', text: [result.spoken_response, result.followup_question].filter(Boolean).join(' ') });
        history = history.slice(-12);
        persist();
        $('answer').value = '';
        lastInputSource = 'participant_text';
        lastProviderTranscript = null;
        $('agent-message').textContent = result.spoken_response;
        tab = 'claims';
        renderPanel();
        if (result.followup_question && followups < 2 && result.next_action.type === 'stay_and_clarify') {
            followups++;
            $('question').textContent = result.followup_question;
            await speak([result.spoken_response, result.followup_question].filter(Boolean).join(' '));
        }
        else {
            const review = isHi() ? 'अपने जवाब की जाँच करें। सही हो तो ड्राफ्ट की पुष्टि करें, या अगले भाग पर जाएँ।' : 'Review your captured explanation. Confirm the draft if accurate, or skip to the next clip.';
            $('question').textContent = review;
            await speak(result.spoken_response + ' ' + review);
        }
    }
    finally {
        setBusy(false);
    }
}
$('answer-form').onsubmit = e => { e.preventDefault(); submitAnswer(); };
$('answer').oninput = () => { if (lastInputSource !== 'participant_voice')
    lastInputSource = 'participant_text'; };
$('mic').onclick = async () => { if (recorder?.state === 'recording') {
    recorder.stop();
    return;
} if (busy)
    return; if (!live) {
    toast('Live voice needs the local server with a Sarvam key. You can type in evaluation mode.');
    $('answer').focus();
    return;
} if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    toast('Microphone recording unavailable. Use localhost or HTTPS and a supported browser.');
    return;
} cancelClip(); stopSpeech(); setBusy(true); try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size)
        chunks.push(e.data); };
    recorder.onstop = async () => { clearTimeout(recordTimer); stream?.getTracks().forEach(t => t.stop()); $('mic').textContent = '🎙  Tap to speak'; state('Transcribing…', true); try {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const r = await fetch('/api/transcribe?language=' + encodeURIComponent($('language').value), { method: 'POST', body: blob, headers: { 'Content-Type': blob.type }, signal: AbortSignal.timeout(35000) });
        const result = await r.json();
        if (!r.ok)
            throw Error(result.error);
        lastProviderTranscript = result.transcript;
        $('answer').value = result.transcript;
        lastInputSource = 'participant_voice';
        if (result.language && $('language').value === 'auto') {
            detected = result.language === 'en-US' ? 'en-IN' : result.language;
            $('agent-message').textContent = 'Detected language: ' + detected + ' · Review the transcript, then submit.';
        }
        state('Transcript ready · submit to compare');
    }
    catch (e) {
        toast(e.message || 'Transcription failed.');
        state('Transcription failed · type instead');
    }
    finally {
        recorder = null;
        setBusy(false);
    } };
    recorder.start();
    $('mic').disabled = false;
    $('mic').textContent = '■ Stop recording';
    state('Listening · maximum 25 seconds', true);
    recordTimer = setTimeout(() => { if (recorder?.state === 'recording')
        recorder.stop(); }, 25000);
}
catch {
    stream?.getTracks().forEach(t => t.stop());
    setBusy(false);
    state('Microphone unavailable');
    toast('Allow microphone access or type your explanation.');
} };
function recordCard(r) { const card = el('article', undefined, 'record' + (r.comparison === 'potential_conflict' ? ' conflict' : '')); card.append(el('div', label(r.field), 'label'), el('p', r.value, 'value'), el('div', `${fmt(r.focus_s)} · ${label(r.certainty)} · ${label(r.comparison)}`, 'meta'), el('p', r.explanation, 'meta'), el('div', r.participant_confirmed ? 'Participant confirmed' : 'Participant draft', 'status')); for (const id of r.evidence_ids || []) {
    const e = evidence.find(x => x.id === id);
    if (e) {
        const b = el('button', `${label(e.kind)} · ${fmt(e.start_s)}`);
        b.onclick = () => { location.hash = 'studio'; seek(e.start_s); };
        card.append(b);
    }
} for (const id of r.knowledge_ids || []) {
    const k = refs.find(x => x.id === id);
    if (k) {
        const p = el('p', `${k.title}: ${k.statement}`, 'meta');
        card.append(p);
    }
} const edit = el('button', 'Correct'); edit.onclick = () => { const value = prompt('Correct this participant claim (original retained):', r.value); if (value && value.trim()) {
    records.push({ ...r, id: (globalThis.crypto?.randomUUID?.() || Date.now()) + '-revision', revision_of: r.id, value: value.trim().slice(0, 600), comparison: 'new_unverified', evidence_ids: [], knowledge_ids: [], explanation: 'Manual correction; not revalidated.', participant_confirmed: false, reviewer_approved: false, created_at: new Date().toISOString() });
    persist();
    renderPanel();
} }; card.append(edit); return card; }
function renderPanel() { $('count').textContent = records.length; document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab)); panel.replaceChildren(); if (tab === 'claims') {
    if (!records.length) {
        panel.append(el('p', $('page-language').value === 'hi' ? 'अभी कोई जानकारी नहीं है। इंटरव्यू शुरू करें और जो देखा उसे समझाएँ।' : 'No participant annotations yet. Start an interview, watch the selected clip and explain what you notice.', 'muted'));
    }
    else
        for (const r of [...records].reverse())
            panel.append(recordCard(r));
}
else if (tab === 'evidence') {
    panel.append(el('p', 'Precomputed reference context · not live vision', 'label'));
    for (const id of active.evidence_ids) {
        const e = evidence.find(x => x.id === id);
        if (!e)
            continue;
        const card = el('article', undefined, 'record');
        card.append(el('div', `${label(e.kind)} · ${fmt(e.start_s)}`, 'label'), el('p', e.statement, 'value'), el('p', e.limitations, 'meta'));
        const b = el('button', 'Jump to evidence');
        b.onclick = () => seek(e.start_s);
        card.append(b);
        panel.append(card);
    }
    for (const id of active.knowledge_ids) {
        const k = refs.find(x => x.id === id);
        if (k) {
            const card = el('article', undefined, 'record');
            card.append(el('div', k.title, 'label'), el('p', k.statement, 'meta'));
            panel.append(card);
        }
    }
}
else
    panel.append(el('pre', JSON.stringify(records, null, 2))); }
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderPanel(); });
$('confirm').onclick = () => { const pending = records.filter(r => r.checkpoint === active.id && !r.participant_confirmed); if (!pending.length) {
    toast('No unconfirmed claims at this checkpoint.');
    return;
} if (!confirm('Confirm that the captured claims accurately represent your explanation? This is not technical verification.'))
    return; pending.forEach(r => r.participant_confirmed = true); persist(); renderPanel(); next(); };
function download(name, text, mime) { const url = URL.createObjectURL(new Blob([text], { type: mime })); const a = el('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function exportData(csv = false) { if (!records.length) {
    toast('Capture an annotation before exporting.');
    return;
} if (csv) {
    const cols = ['id', 'checkpoint', 'start_s', 'end_s', 'field', 'value', 'certainty', 'comparison', 'source', 'provider', 'participant_confirmed', 'reviewer_approved', 'evidence_ids', 'rights_status'];
    const esc = v => { let s = Array.isArray(v) ? v.join(';') : String(v ?? ''); if (/^[=+\-@\t\r]/.test(s))
        s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
    download('tattva-annotations.csv', [cols.join(','), ...records.map(r => cols.map(k => esc(r[k])).join(','))].join('\r\n'), 'text/csv');
}
else
    download('tattva-annotations.jsonl', records.map(r => JSON.stringify({ schema_version: '1.0', ...r })).join('\n') + '\n', 'application/x-ndjson'); toast('Candidate annotations exported.'); }
$('export').onclick = () => exportData();
$('csv').onclick = () => exportData(true);
renderTimeline();
renderPanel();
capabilities();

// Interface translation is deliberately separate from interview language and saved evidence.
const translations = {
 'Home':'होम', 'Open studio':'स्टूडियो खोलें', 'YOUR WORKSPACE':'आपका कार्यक्षेत्र', 'Every detail has a story.':'हर बारीकी की एक कहानी है।', 'Watch, ask and capture the knowledge behind the work.':'काम देखें, सवाल पूछें और उसके पीछे का ज्ञान सहेजें।', 'Setup ⚙':'सेटिंग्स ⚙', 'SOURCE VIDEO · WATER PUMP REPAIR':'स्रोत वीडियो · पानी के पंप की मरम्मत', 'Choose local MP4':'MP4 चुनें', 'Reference-only mode':'केवल संदर्भ मोड', 'Load your local copy of the source video to see real footage.':'असली फुटेज देखने के लिए अपना वीडियो चुनें।', 'Choose a moment below to begin':'शुरू करने के लिए नीचे एक पल चुनें', '↻ Replay clip':'↻ क्लिप फिर चलाएँ', 'EXPLORE THE VIDEO':'वीडियो देखें', 'Choose a moment':'एक पल चुनें', '8 checkpoints':'8 पड़ाव', 'Highlight timestamps':'हाइलाइट समय', '7 moments':'7 पल', 'Optional approximate highlights appear only when the original video is paused at these moments.':'वैकल्पिक अनुमानित हाइलाइट केवल मूल वीडियो के इन पलों पर रुकने पर दिखेंगे।', 'Enable approximate highlights':'अनुमानित हाइलाइट चालू करें', 'Your interview assistant':'आपका इंटरव्यू सहायक', 'Ready to begin':'शुरू करने के लिए तैयार', 'Start an interview or choose a moment above. I’ll guide you from there.':'इंटरव्यू शुरू करें या ऊपर कोई पल चुनें। मैं आपकी मदद करूँगा।', 'Start quick interview':'छोटा इंटरव्यू शुरू करें', 'Full interview':'पूरा इंटरव्यू', 'Replay question':'सवाल फिर सुनें', 'Your explanation':'आपका जवाब', '🎙  Tap to speak':'🎙 बोलने के लिए दबाएँ', 'Submit answer':'जवाब जमा करें', 'Next moment':'अगला पल', 'Voice is sent to Sarvam only after you record in live mode. This is a retrospective interview, not electrical repair advice.':'लाइव मोड में रिकॉर्ड करने पर ही आवाज़ Sarvam को भेजी जाती है। यह वीडियो पर आधारित इंटरव्यू है, मरम्मत की सलाह नहीं।', 'YOUR KNOWLEDGE':'आपका ज्ञान', 'Captured insights':'सहेजी गई जानकारी', 'Insights':'जानकारी', 'Evidence':'साक्ष्य', 'Confirm drafts':'ड्राफ्ट की पुष्टि करें', 'Export JSONL':'JSONL डाउनलोड करें', 'Participant confirmation ≠ technical certification. Precomputed source context remains immutable.':'प्रतिभागी की पुष्टि तकनीकी प्रमाणन नहीं है। स्रोत संदर्भ अपरिवर्तित रहता है।', 'Studio setup':'स्टूडियो सेटिंग्स', 'Use local evaluation':'स्थानीय मोड चुनें', 'Check live configuration':'लाइव सेटिंग जाँचें', 'Highlights can be enabled under Highlight timestamps in the studio.':'स्टूडियो में हाइलाइट समय के नीचे हाइलाइट चालू करें।', 'Highlights are manually estimated from sampled frames, not tracked objects. Verify before presenting.':'हाइलाइट फ्रेम से अनुमानित हैं; वे वस्तुओं को ट्रैक नहीं करते। दिखाने से पहले जाँचें।', 'Done':'हो गया', 'Page language':'पेज की भाषा', 'Interview language':'इंटरव्यू की भाषा', 'Insights and evidence stay in their original language.':'जानकारी और साक्ष्य अपनी मूल भाषा में रहेंगे।', 'KNOWLEDGE WORTH KEEPING':'सहेजने लायक ज्ञान', 'From human expertise':'मानव अनुभव से', 'to AI understanding.':'AI की समझ तक।', 'The knowledge behind hands-on work is often left out of the data AI learns from. Tattva captures it through video and conversations with people who know the work.':'हाथ से किए जाने वाले काम का ज्ञान अक्सर AI के सीखने के डेटा में शामिल नहीं होता। तत्व वीडियो और काम जानने वाले लोगों से बातचीत के ज़रिए इस ज्ञान को सहेजता है।', 'Explore the studio':'स्टूडियो देखें', 'HOW IT WORKS':'यह कैसे काम करता है', 'From human work to':'मानव कार्य से', 'AI-ready knowledge.':'AI के लिए तैयार ज्ञान तक।', 'Capture the work, understand the reasoning, and prepare knowledge for a future AI data ecosystem.':'काम को रिकॉर्ड करें, उसके पीछे की सोच समझें और भविष्य के AI डेटा के लिए ज्ञान तैयार करें।', 'Collect real work':'असली काम रिकॉर्ड करें', 'Record a real task to capture the actions, tools and context behind it.':'असली काम रिकॉर्ड करके उसके कार्यों, औज़ारों और संदर्भ को सहेजें।', 'Capture expert reasoning':'विशेषज्ञ की सोच जानें', 'An AI voice interviewer asks about key moments, letting people explain their decisions in their own words.':'AI वॉइस इंटरव्यूअर अहम पलों के बारे में पूछता है, ताकि लोग अपने फैसले अपने शब्दों में समझा सकें।', 'Structure and review':'व्यवस्थित करें और जाँचें', 'Turn responses into time-linked annotations and review them alongside the source evidence.':'जवाबों को समय से जुड़ी टिप्पणियों में बदलें और स्रोत साक्ष्य के साथ जाँचें।', 'Prepare for AI training':'AI प्रशिक्षण की तैयारी', 'Our vision is a marketplace for reviewed, rights-cleared datasets that can support AI training.':'हमारा लक्ष्य जाँचे गए और अधिकारों की मंज़ूरी वाले डेटासेट का एक मार्केटप्लेस बनाना है, जो AI प्रशिक्षण में मदद कर सके।', 'A simple conversation can reveal the expertise a camera can’t see.':'एक सरल बातचीत उस अनुभव को सामने ला सकती है जो कैमरा नहीं देख सकता।', 'Watch a moment':'एक पल देखें', 'Start with a real task and focus on the moments that matter.':'एक असली काम के महत्वपूर्ण पलों से शुरुआत करें।', 'Share the thinking':'अपनी सोच साझा करें', 'Speak or type in your own words, in your preferred language.':'अपनी पसंद की भाषा में बोलें या लिखें।', 'Keep the knowledge':'ज्ञान सहेजें', 'Review evidence-linked insights and take your work with you.':'साक्ष्य से जुड़ी जानकारी जाँचें और डाउनलोड करें।'
};
const originals = new Map();
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) { const node = walker.currentNode, value = node.nodeValue.trim(); if (translations[value] && !node.parentElement.closest('#panel, #question, #agent-message, #timeline, #mode, #setup-mode, #voice-state')) originals.set(node, node.nodeValue); }
const overlayLabels = {clamp_meter:['Meter display','मीटर डिस्प्ले'], nameplate:['Nameplate','नेमप्लेट'], cooling_fan:['Cooling fan','कूलिंग फैन'], capacitor_terminal:['Terminal / wire','टर्मिनल / तार']};
function renderOverlayTimes() { $('overlay-times').replaceChildren(...D['video-highlights'].regions.map(r => { const button = el('button', `${fmt(r.focus_s)} · ${overlayLabels[r.object_id]?.[$('page-language').value === 'hi' ? 1 : 0] || r.label}`); button.type = 'button'; button.onclick = () => { const cp = all.find(c => c.clip.focus_s === r.focus_s); if (cp && !busy) { selectCheckpoint(cp, false); if (cp.id !== 'C03' && !$('enable-roi').checked) toast($('page-language').value === 'hi' ? 'हाइलाइट देखने के लिए नीचे विकल्प चालू करें।' : 'Enable highlights below to see the overlay.'); } }; return button; })); }
function setPageLanguage(language) { document.documentElement.lang = language; for (const [node, original] of originals) { const value = original.trim(); node.nodeValue = language === 'hi' ? original.replace(value, translations[value]) : original; } $('answer').placeholder = language === 'hi' ? 'अपना जवाब बोलें या यहाँ लिखें…' : 'Speak or type your explanation here…'; $('page-language').value = language; if (!started) $('question').textContent = language === 'hi' ? 'इंटरव्यू शुरू करें या ऊपर कोई पल चुनें। मैं आपकी मदद करूँगा।' : 'Start an interview or choose a moment above. I’ll guide you from there.'; if ($('voice-state').textContent === 'Ready to begin' || $('voice-state').textContent === 'शुरू करने के लिए तैयार') $('voice-state').textContent = language === 'hi' ? 'शुरू करने के लिए तैयार' : 'Ready to begin'; renderTimeline(); renderOverlayTimes(); renderPanel(); try { localStorage.setItem('tattva-page-language', language); } catch {} }
$('page-language').addEventListener('change', e => setPageLanguage(e.target.value));
let savedPageLanguage = 'en'; try { savedPageLanguage = localStorage.getItem('tattva-page-language') || 'en'; } catch {}
setPageLanguage(savedPageLanguage === 'hi' ? 'hi' : 'en');
