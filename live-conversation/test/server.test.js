import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {makeServer,validate} from '../server.js';
import {samples} from '../public/shared.js';
const payload={locale:'kn-IN',goal:'Buy three tickets',transcript:samples[1][0],history:[],mode:'demo'};
async function run(t,config={env:{}}){
  const s=makeServer(config);s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>s.close());
  const url='http://127.0.0.1:'+s.address().port;
  const get=(path,init)=>fetch(url+path,init);
  const post=(path,body,headers={})=>get(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  return {get,post};
}
test('demo serves the page and all three ticket turns without credentials',async t=>{
  const {get,post}=await run(t);
  assert.match(await (await get('/')).text(),/Live Conversation/);
  assert.deepEqual(await (await get('/api/config')).json(),{canListen:false,canReply:false});
  for(const [transcript,heardEnglish,sayRoman,replyMeaning] of samples){
    const r=await post('/api/reply',{...payload,transcript});assert.equal(r.status,200);
    assert.deepEqual(await r.json(),{heardEnglish,sayRoman,replyMeaning});
  }
});
test('live providers unavailable, input errors and cross-origin calls are clear',async t=>{
  const {post}=await run(t);
  assert.equal((await post('/api/speech-token',{})).status,503);
  assert.equal((await post('/api/reply',{...payload,mode:'live'})).status,503);
  assert.equal((await post('/api/reply',{...payload,locale:'toString'})).status,400);
  assert.equal((await post('/api/reply',payload,{Origin:'https://example.com'})).status,403);
  assert.throws(()=>validate({...payload,history:Array(7).fill({})}));
});
test('live reply forwards selected language, goal and useful prior turns',async t=>{
  const earlier={heardEnglish:samples[0][1],sayRoman:samples[0][2],replyMeaning:samples[0][3]};
  const result={heardEnglish:samples[1][1],sayRoman:samples[1][2],replyMeaning:samples[1][3]};
  const {post}=await run(t,{env:{OPENAI_API_KEY:'fake-test-key'},fetcher:async (url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/chat/completions');
    const req=JSON.parse(options.body);
    assert.equal(req.store,false);
    assert.equal(req.response_format.json_schema.strict,true);
    assert.deepEqual(JSON.parse(req.messages[1].content),{targetLanguage:'Kannada',goal:payload.goal,transcript:payload.transcript,history:[earlier]});
    return Response.json({choices:[{message:{content:JSON.stringify(result)}}]});
  }});
  const response=await post('/api/reply',{...payload,mode:'live',history:[earlier]});
  assert.equal(response.status,200);assert.deepEqual(await response.json(),result);
});
test('speech token route sends subscription key to Azure only',async t=>{
  const {post}=await run(t,{env:{AZURE_SPEECH_KEY:'fake-subscription-key',AZURE_SPEECH_REGION:'centralindia'},fetcher:async (url,options)=>{
    assert.equal(url,'https://centralindia.api.cognitive.microsoft.com/sts/v1.0/issueToken');
    assert.equal(options.headers['Ocp-Apim-Subscription-Key'],'fake-subscription-key');
    return new Response('short-lived');
  }});
  const response=await post('/api/speech-token',{});
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{token:'short-lived',region:'centralindia'});
});
