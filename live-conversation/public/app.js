import {languages,samples} from './shared.js';
const by=id=>document.getElementById(id);
const goal=by('goal'),locale=by('locale'),mode=by('mode'),listen=by('listen'),demo=by('demo'),manual=by('manual');
const heard=by('heard'),roman=by('roman'),meaning=by('meaning'),partial=by('partial'),status=by('status');
let config={},session=0,turns=[],index=0,engine,refresh,sdkLoading,queue=Promise.resolve(),pending=0,starting=false,requests=new Set();
let nextStatus='';
for(const [id,label] of Object.entries(languages)){
  const opt=document.createElement('option');opt.value=id;opt.textContent=label;locale.append(opt);
}
async function api(path,body,signal){
  const res=await fetch(path,body===undefined?{signal}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed.');return data;
}
function sync(){
  const sample=mode.value==='demo';
  locale.disabled=sample;
  manual.hidden=sample;demo.hidden=!sample;listen.hidden=sample;
  demo.disabled=index>=samples.length||pending>0;
  const listening=Boolean(engine);
  listen.disabled=starting||(!listening&&(!config.canListen||!config.canReply));
  listen.textContent=starting?'Starting microphone…':listening?'Stop listening':'Start listening';
  demo.textContent=index>=samples.length?'Demo complete':'Play sample turn '+(index+1)+' of '+samples.length;
  by('privacy').textContent=sample?'The ticket demo uses sample lines and does not turn on the mic.':
    'Ask before listening. Audio goes to Azure Speech; the transcript and your goal go to OpenAI. This app does not save recordings.';
  status.textContent=nextStatus || (!sample && !config.canReply?'Live suggestions need provider setup. You can still try the ticket demo.':
    !sample && !config.canListen?'Microphone needs Azure Speech setup. You can still paste a transcript.':'');
}
function render(){
  const latest=turns.at(-1);
  heard.textContent=latest?.heardEnglish||'Their words will appear here.';
  roman.textContent=latest?.sayRoman||'Your next line goes here.';
  meaning.textContent=latest?.replyMeaning||'The English meaning will appear below the suggested line.';
  const list=by('history');list.replaceChildren();
  for(const turn of turns.slice(0,-1).reverse()){
    const li=document.createElement('li');li.textContent=turn.heardEnglish+' → '+turn.sayRoman+' ('+turn.replyMeaning+')';list.append(li);
  }
  by('log').hidden=turns.length<2;sync();
}
function stop(message=''){
  starting=false;clearInterval(refresh);refresh=undefined;
  const active=engine;engine=undefined;
  if(active){
    active.recognizing=undefined;active.recognized=undefined;active.canceled=undefined;active.sessionStopped=undefined;
    try {active.stopContinuousRecognitionAsync(()=>active.close(),()=>active.close());}
    catch {active.close();}
  }
  partial.textContent='';nextStatus=message;sync();
}
function reset(){
  session++;stop();for(const req of requests)req.abort();
  requests.clear();queue=Promise.resolve();pending=0;index=0;turns=[];
  if(mode.value==='demo')locale.value='kn-IN';
  render();
}
function submit(transcript){
  const enqueued=session,settings={locale:locale.value,goal:goal.value.trim(),mode:mode.value};
  if(!settings.goal){nextStatus='Enter your conversation goal first.';sync();goal.focus();return Promise.resolve(false);}
  if(!transcript.trim())return Promise.resolve(false);
  if(pending>=4){nextStatus='Still catching up. Please wait for the suggestions.';sync();return Promise.resolve(false);}
  pending++;sync();
  const result=queue.then(async()=>{
    if(session!==enqueued)return false;
    const req=new AbortController();requests.add(req);nextStatus='Suggesting a reply…';sync();
    try{
      const turn=await api('/api/reply',{...settings,transcript,history:turns.slice(-6)},req.signal);
      if(session!==enqueued)return false;
      turns=[...turns,turn].slice(-30);nextStatus='';render();return true;
    }catch(e){
      if(session===enqueued){nextStatus=e.message;sync();}return false;
    }finally{
      requests.delete(req);if(session===enqueued){pending--;sync();}
    }
  });
  queue=result;return result;
}
function loadSDK(){
  if(globalThis.SpeechSDK)return Promise.resolve(globalThis.SpeechSDK);
  sdkLoading??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='/speech-sdk.js';
    script.onload=()=>globalThis.SpeechSDK?resolve(globalThis.SpeechSDK):reject(new Error('Speech SDK did not load.'));
    script.onerror=()=>{script.remove();reject(new Error('Speech SDK unavailable. Run npm install.'));};document.head.append(script);
  }).catch(e=>{sdkLoading=undefined;throw e;});
  return sdkLoading;
}
listen.onclick=async()=>{
  if(engine){stop('Microphone stopped.');return;}
  if(!goal.value.trim()){goal.focus();nextStatus='Enter your conversation goal first.';sync();return;}
  if(!navigator.mediaDevices?.getUserMedia){nextStatus='Use HTTPS or localhost to enable the microphone.';sync();return;}
  const attempt=session;starting=true;nextStatus='';sync();
  try{
    const [sdk,access]=await Promise.all([loadSDK(),api('/api/speech-token',{})]);
    if(attempt!==session)return;
    const c=sdk.SpeechConfig.fromAuthorizationToken(access.token,access.region);
    c.speechRecognitionLanguage=locale.value;
    const a=sdk.AudioConfig.fromDefaultMicrophoneInput();
    const active=new sdk.SpeechRecognizer(c,a);
    engine=active;
    active.recognizing=(_,e)=>{if(engine===active)partial.textContent=e.result.text;};
    active.recognized=(_,e)=>{
      if(engine!==active)return;
      partial.textContent='';
      if(e.result.reason===sdk.ResultReason.RecognizedSpeech && e.result.text)void submit(e.result.text);
    };
    active.canceled=()=>{if(engine===active)stop('Speech connection ended. Check permissions or restart listening.');};
    active.sessionStopped=()=>{if(engine===active)stop('Microphone stopped.');};
    await new Promise((resolve,reject)=>active.startContinuousRecognitionAsync(resolve,reject));
    if(engine!==active)return;
    starting=false;nextStatus='Listening. Stop the mic whenever you need to speak privately.';sync();
    refresh=setInterval(async()=>{
      try{const updated=await api('/api/speech-token',{});if(engine===active)active.authorizationToken=updated.token;}
      catch{if(engine===active)stop('Speech session expired. Tap Start listening to reconnect.');}
    },8*60_000);
  }catch(e){
    if(session===attempt)stop(typeof e==='string'?e:e.message||'Could not open the microphone.');
  }
};
by('reset').onclick=reset;
mode.onchange=reset;
locale.onchange=reset;
demo.onclick=async()=>{
  const attempt=session;
  if(index<samples.length && await submit(samples[index][0]) && session===attempt){index++;sync();}
};
manual.onsubmit=async event=>{
  event.preventDefault();
  const input=by('transcript'),value=input.value;
  if(await submit(value) && input.value===value)input.value='';
};
window.addEventListener('pagehide',()=>{session++;stop();for(const req of requests)req.abort();});
sync();
api('/api/config').then(data=>{config=data;sync();}).catch(()=>{nextStatus='Could not reach the local server.';sync();});
