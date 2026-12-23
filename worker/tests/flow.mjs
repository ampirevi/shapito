import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../index.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0002_visitors.sql',import.meta.url),'utf8'));
const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)}},all:async()=>({results:stmt.all()})}}};
const env={DB,SITE_ORIGIN:'https://demo.github.io',TELEGRAM_WEBHOOK_SECRET:'test-secret'};
const ctx={waitUntil(){}};
const call=async(path,body,headers={},method=body?'POST':'GET')=>worker.fetch(new Request('https://api.demo.test'+path,{method,headers:{'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined}),env,ctx);
const request=async(role,channel,alias)=>call('/api/claim',{role,channel,alias,consent:true},{Origin:env.SITE_ORIGIN});
const update=async(username,text,id=1,message=1,secret='test-secret')=>call('/telegram/webhook',{channel_post:{chat:{type:'channel',username,id},text,message_id:message,date:1700000000}},{'X-Telegram-Bot-Api-Secret-Token':secret});
const sent=[];
globalThis.fetch=async (url,options)=>{
 const method=String(url).split('/').at(-1), body=JSON.parse(options.body);let result;
 if(method==='getChat'){result={type:'channel',id:body.chat_id==='@test_one'?1:2,username:body.chat_id.slice(1)}}
 else if(method==='getMe'){result={id:99}}
 else if(method==='getChatMember'){result=body.user_id===99?{status:'administrator'}:Number(body.user_id)===Number(body.chat_id)?{status:'creator'}:{status:'member'}}
 else if(method==='sendMessage'){sent.push(body.text);result={message_id:1}}
 else throw Error('Unexpected mock '+method);
 return new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});
};
const start=async(code,user,secret='test-secret')=>call('/telegram/webhook',{message:{chat:{type:'private',id:user},from:{id:user},text:'/start '+code}},{'X-Telegram-Bot-Api-Secret-Token':secret});
let r=await request('jester','test_one','A');assert.equal(r.status,200);const a=(await r.json()).code;
r=await request('jester','test_two','B');assert.equal(r.status,200);const b=(await r.json()).code;
assert.equal((await start(a,1,'bad')).status,401);
assert.equal((await start(a,2)).status,200); assert.equal((await update('test_one',a,1)).status,200);
assert.equal((await (await call('/api/state')).json()).members.length,0);
assert.equal((await start(a,1)).status,200);
assert.equal((await start(b,2)).status,200);
let state=await(await call('/api/state')).json();assert.deepEqual(state.members,[{role:'jester',alias:'A',channel:'test_one'}]);assert.equal(state.posts.length,0);
assert.equal((await request('jester','third_channel','C')).status,409);
await update('test_one','Первая работа',1,2);
await update('test_one','Первая работа',1,2);
await update('test_two','Не должно появиться',2,2);
state=await(await call('/api/state')).json();assert.equal(state.posts.length,1);assert.equal(state.posts[0].text,'Первая работа');assert.deepEqual(state.posts[0].comments,[]);
console.log('PASS: channel proof, webhook authentication, unique roles, duplicate update protection and feed');

let tasks=[];env.AI={run:async()=>({choices:[{message:{content:JSON.stringify([{author:'Осветитель',text:'Свет интересный.'},{author:'Зритель',text:'Жду продолжения.'}])}}]})};ctx.waitUntil=p=>tasks.push(p);await update('test_one','Вторая работа',1,3);await Promise.all(tasks);state=await(await call('/api/state')).json();assert.equal(state.posts.find(p=>p.message_id===3).comments.length,2);console.log('PASS: mocked Workers AI generates two comments');

for(const role of ["clown","mime","tightrope","fireeater","knife","ventriloquist","hypnotist","escape","announcer","shadow","balancer","musician"]) { const res=await request(role,'test_'+role,'New role');assert.equal(res.status,200,role); }
assert.equal((await request('not_a_role','invalid_user','Invalid')).status,400); console.log('PASS: all 12 new roles accepted, unknown role rejected');

let suggestion=await call('/api/suggest',{alias:'Гость',text:'Зрительская работа',url:'https://example.com/art'},{Origin:env.SITE_ORIGIN});assert.equal(suggestion.status,200);const sid=(await suggestion.json()).id;
const dm=async(text,user)=>call('/telegram/webhook',{message:{chat:{type:'private',id:user},from:{id:user},text}},{'X-Telegram-Bot-Api-Secret-Token':'test-secret'});
await dm('/approve '+sid,2);state=await(await call('/api/state')).json();assert.ok(!state.posts.some(p=>p.id==='guest:'+sid));
await dm('/queue',1);assert.ok(sent.at(-1).includes(sid));
await dm('/approve '+sid,1);await Promise.all(tasks);state=await(await call('/api/state')).json();assert.ok(state.posts.some(p=>p.id==='guest:'+sid&&p.comments.length===2));
let vc=await call('/api/comment',{post_id:'guest:'+sid,alias:'Гость',text:'Страшно!'},{Origin:env.SITE_ORIGIN});assert.equal(vc.status,200);let cid=(await vc.json()).id;state=await(await call('/api/state')).json();assert.equal(state.posts.find(p=>p.id==='guest:'+sid).visitor_comments[0].text,'Страшно!');
await dm('/hide '+cid,1);state=await(await call('/api/state')).json();assert.equal(state.posts.find(p=>p.id==='guest:'+sid).visitor_comments.length,0);
let second=await call('/api/suggest',{alias:'Гость',text:'Другая работа',url:''},{Origin:env.SITE_ORIGIN});assert.equal(second.status,200);await dm('/reject '+(await second.json()).id,1);assert.equal((await call('/api/suggest',{alias:'Гость',text:'Спам'},{Origin:env.SITE_ORIGIN})).status,429);
console.log('PASS: anonymous comments, moderation authorization, proposal queue, approval, rejection, comment removal and rate limits');
