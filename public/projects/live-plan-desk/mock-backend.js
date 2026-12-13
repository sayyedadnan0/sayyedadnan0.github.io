/* Live Plan Desk demo backend.
   Stands in for Firebase (sign-in + Firestore) and the AI function so the app runs as a static page.
   Data lives in this browser's localStorage; nothing is sent anywhere. All people and data are fictional.
   Open index.html?as=sam|omar|maya|nadia|ravi|tom, or use the switcher at the top of the page. */
(function(){
"use strict";
const TEAM={
  sam:{name:"Sam",role:"owner",label:"Owner"},
  omar:{name:"Omar",role:"host",label:"Host · writes in Arabic"},
  maya:{name:"Maya",role:"host",label:"Host"},
  nadia:{name:"Nadia",role:"assistant",label:"Live monitor · approves"},
  ravi:{name:"Ravi",role:"ops",label:"Ops · approves"},
  tom:{name:"Tom",role:"ops",label:"Ops"}
};
window.LPD_CONFIG={firebase:{},ownerEmails:["sam@example.com"],
  app:{tz:"+04:00",ownerName:"Sam",defaultApprovers:["Nadia","Ravi"]},
  seedRoster:Object.keys(TEAM).filter(k=>k!=="sam").map(k=>({name:TEAM[k].name,role:TEAM[k].role,email:k+"@example.com"}))};

const KEY="lpd-demo-db", WHO="lpd-demo-as";
const qs=new URLSearchParams(location.search).get("as");
const prev=localStorage.getItem(WHO);
let who=(qs||prev||"sam").toLowerCase(); if(!TEAM[who]) who="sam";
/* each person has their own language; on one shared browser, forget the last person's choice */
if(prev!==who) localStorage.removeItem("lpd-sl");
localStorage.setItem(WHO,who);
const U={uid:"uid-"+who,name:TEAM[who].name,email:who+"@example.com"};

/* ---------- data, with the sample data moved to today's date ---------- */
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
function shifted(seed){
  const tz=4*3600e3, today=new Date(Date.now()+tz).toISOString().slice(0,10);
  const days=Math.round((Date.parse(today)-Date.parse(seed.base))/864e5), ms=days*864e5;
  const walk=v=>{
    if(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(Date.parse(v)+ms).toISOString().slice(0,10);
    if(typeof v==="number"&&v>1.6e12&&v<2.2e12) return v+ms;
    if(Array.isArray(v)) return v.map(walk);
    if(v&&typeof v==="object"){ const o={}; for(const k in v) o[k]=walk(v[k]); return o; }
    return v;
  };
  return walk(clone(seed.db));
}
let D=null; try{ D=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){}
if(!D) D=window.LPD_SEED?shifted(window.LPD_SEED):{};
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(D)); }catch(e){ console.warn("demo storage full",e); } };

/* ---------- a tiny Firestore look-alike ---------- */
const L=[];
let rid=0; const newId=()=>"d"+Date.now().toString(36)+(rid++).toString(36)+Math.random().toString(36).slice(2,6);
const notify=()=>setTimeout(()=>L.slice().forEach(l=>l.fire()),0);
function docSnap(path){ const d=D[path]; return {id:path.split("/").pop(),exists:d!==undefined,data:()=>clone(d),metadata:{fromCache:false},ref:docRef(path)}; }
function collDocs(path,q){
  const n=path.split("/").length+1;
  let a=Object.keys(D).filter(k=>k.indexOf(path+"/")===0&&k.split("/").length===n).map(docSnap);
  if(q&&q.ob){ const f=q.ob[0],dir=q.ob[1]==="desc"?-1:1; a=a.filter(s=>s.data()[f]!==undefined).sort((x,y)=>(x.data()[f]>y.data()[f]?1:x.data()[f]<y.data()[f]?-1:0)*dir); }
  if(q&&q.lim) a=a.slice(0,q.lim);
  return a;
}
const merge=(a,b)=>Object.assign({},a||{},b);
function docRef(path){
  return {id:path.split("/").pop(),path,
    get:()=>Promise.resolve(docSnap(path)),
    set:(data,opt)=>{ D[path]=clone(opt&&opt.merge?merge(D[path],data):data); save(); notify(); return Promise.resolve(); },
    update:(data)=>{ if(D[path]===undefined) return Promise.reject({code:"not-found"}); D[path]=clone(merge(D[path],data)); save(); notify(); return Promise.resolve(); },
    delete:()=>{ delete D[path]; save(); notify(); return Promise.resolve(); },
    collection:(c)=>collRef(path+"/"+c),
    onSnapshot:(cb)=>{ let last="__none__"; const l={fire:()=>{ const j=JSON.stringify(D[path])||"undef"; if(j===last) return; last=j; cb(docSnap(path)); }}; L.push(l); setTimeout(l.fire,30); return ()=>{ L.splice(L.indexOf(l),1); }; }};
}
function collRef(path,q){
  q=q||{};
  return {path,
    doc:(id)=>docRef(path+"/"+(id||newId())),
    add:(data)=>{ const r=docRef(path+"/"+newId()); return r.set(data).then(()=>r); },
    orderBy:(f,dir)=>collRef(path,Object.assign({},q,{ob:[f,dir]})),
    limit:(n)=>collRef(path,Object.assign({},q,{lim:n})),
    get:()=>Promise.resolve({docs:collDocs(path,q)}),
    onSnapshot:(cb)=>{ let last="__none__"; const l={fire:()=>{ const docs=collDocs(path,q), j=JSON.stringify(docs.map(d=>[d.id,d.data()])); if(j===last) return; last=j; cb({docs,docChanges:()=>[],metadata:{fromCache:false}}); }}; L.push(l); setTimeout(l.fire,40); return ()=>{ L.splice(L.indexOf(l),1); }; }};
}
const db={doc:docRef,collection:(c)=>collRef(c)};

/* sign-in: everyone in the demo is on the team */
const isOwner=who==="sam";
D["members/"+U.uid]=merge(D["members/"+U.uid],{role:TEAM[who].role,email:U.email});
D["seen/"+U.uid]=merge(D["seen/"+U.uid],{pname:U.name,pemail:U.email}); save();

/* ---------- canned AI replies (the live app calls Claude through a Netlify function) ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const DEMO_NOTE="[Demo] In the live app, AI translates this Arabic text into English here.";
const PDF_EN="Topic: Gold weekly levels and what breaks them\n\nOpening (0–10 min): Welcome, today's agenda, say and pin the risk disclaimer.\nMarket review (10–35 min): Weekly and daily gold levels: support 2310, resistance 2365. What would change the view.\nLive analysis (35–100 min): Planned setups only; stop loss and invalidation before every entry. Recap for newcomers every 15 minutes.\nClosing (100–120 min): Trade review, one lesson for beginners, tomorrow's topic.\n\nCTAs: follow (×4), Telegram group (×3), live notification (×1).";
const REVIEW={score:78,dims:{structure:20,cta:22,retention:15,compliance:14,specificity:7},
  summary:"Solid plan with clear timing; the CTAs need a stronger reason to act.",
  strengths:["Run of show covers the whole stream","Risk disclaimer planned in the opening","Recaps every 15 minutes"],
  issues:["CTAs are mostly 'follow me'","No plan for a quiet market"],
  fixes:["Give every CTA a reason, e.g. 'follow for tomorrow's level map'","Plan one beginner lesson for a quiet market"],
  betterCtas:[{orig:"New here? Follow so you catch tomorrow's gold levels at 8pm.",en:"New here? Follow so you catch tomorrow's gold levels at 8pm.",when:"Opening"}],
  ar:{summary:"خطة جيدة بتوقيت واضح؛ تحتاج الدعوات إلى سبب أقوى للتفاعل.",strengths:["تسلسل البث يغطي البث كاملاً","إخلاء المسؤولية مخطط في الافتتاحية","ملخص كل 15 دقيقة"],issues:["الدعوات غالباً «تابعني» فقط","لا توجد خطة للسوق الهادئ"],fixes:["أضف سبباً لكل دعوة","خطط لدرس للمبتدئين عند هدوء السوق"]}};
const KNOWN_FB={"افتتاحية قوية وشرح واضح للمستويات. اذكر رابط التلغرام مرة أخرى قبل الختام.":"Strong opening and clear levels. Mention the Telegram link once more before closing."};
const arT=s=>/[؀-ۿ]/.test(String(s||""))?DEMO_NOTE:s;
async function ai(prompt){
  await wait(900);
  if(/Translate this feedback/.test(prompt)){ const t=prompt.split("\n\n").slice(1).join("\n\n").trim(); return {en:KNOWN_FB[t]||DEMO_NOTE}; }
  if(/screenshot/i.test(prompt)) return {score:74,lines:[{ok:true,en:"Peak viewers visible: about 310",ar:"ذروة المشاهدين الظاهرة: حوالي 310"},{ok:false,en:"Risk disclaimer not visible in any screenshot",ar:"إخلاء المسؤولية غير ظاهر في أي لقطة"},{ok:true,en:"Follow CTA on screen",ar:"دعوة المتابعة ظاهرة"}],numbers:[{name:"Peak viewers",value:"310"},{name:"New followers",value:"42"}]};
  if(/attached PDF/.test(prompt)) return Object.assign({lang:"ar",en:PDF_EN},clone(REVIEW));
  let plan={}; try{ plan=JSON.parse(prompt.split("PLAN:\n")[1]||"{}"); }catch(e){}
  const ar=/[؀-ۿ]/.test(JSON.stringify(plan));
  return Object.assign({lang:ar?"ar":"en",zh:{topic:arT(plan.topic),goals:arT(plan.goals),questions:arT(plan.questions),quiet:arT(plan.quiet),
    segments:(plan.segments||[]).map(s=>({name:arT(s.name),content:arT(s.content),cta:arT(s.cta)})),ctas:(plan.ctas||[]).map(c=>({script:arT(c.script),when:arT(c.when)}))}},clone(REVIEW));
}
const sample=(p,o)=>ai(p,o).then(r=>({text:JSON.stringify(r)}));
sample.json=ai;

const api={
  user:{id:()=>Promise.resolve(U.uid),isOwner:()=>Promise.resolve(isOwner),me:()=>Promise.resolve({id:U.uid,name:U.name,email:U.email}),can:()=>Promise.resolve(true)},
  assets:{
    upload:(blob)=>new Promise(res=>{ const fr=new FileReader(); fr.onload=()=>{ const id=newId(); D["shots/"+id]={data:fr.result,at:Date.now()}; save(); res({id,url:fr.result}); }; fr.readAsDataURL(blob); }),
    delete:(id)=>{ delete D["shots/"+id]; save(); return Promise.resolve(); }}
};
const PH="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="140"><rect width="90" height="140" fill="#DCD9EC"/></svg>');
window.shotSrc=id=>(D["shots/"+id]&&D["shots/"+id].data)||PH;
window.claude={use:(n)=>Promise.resolve(n==="user"?api.user:n==="db"?db:n==="assets"?api.assets:n==="sample"?sample:n==="downloads"?{save:()=>Promise.resolve()}:null)};
window.lpdIsMember=()=>true;
window.lpdSignOut=()=>{ localStorage.removeItem(WHO); location.href=location.pathname; };

/* ---------- demo bar: switch person, reset the sample data ---------- */
function bar(){
  const css=document.createElement("style");
  css.textContent='#demobar{position:fixed;top:0;left:0;right:0;z-index:9999;display:flex;align-items:center;gap:8px;justify-content:center;flex-wrap:wrap;padding:6px 10px;background:#1E1B3A;color:#fff;font:500 12px/1.3 Inter,Arial,sans-serif}'+
    '#demobar select,#demobar button{font:inherit;border-radius:8px;border:1px solid #4B4670;background:#2B2750;color:#fff;padding:4px 8px;cursor:pointer}'+
    '#demobar .dw{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}#demobar select{width:auto;min-height:0;height:auto;margin:0}#demobar button{min-height:0;height:auto;margin:0}#demobar b{font-weight:700;letter-spacing:.02em}#demobar .dm{opacity:.75}@media(max-width:600px){#demobar .dm{display:none}}';
  document.head.appendChild(css);
  const el=document.createElement("div"); el.id="demobar"; el.setAttribute("data-nt",""); el.dir="ltr";
  el.innerHTML='<b>DEMO</b><span class="dm">Sample data, saved only in this browser.</span><label>View as <select id="demoWho">'+
    Object.keys(TEAM).map(k=>'<option value="'+k+'"'+(k===who?" selected":"")+'>'+TEAM[k].name+' · '+TEAM[k].label+'</option>').join("")+'</select></span><button type="button" id="demoReset">Reset demo</button>';
  document.body.prepend(el);
  const pad=()=>{ document.body.style.setProperty("padding-top",el.offsetHeight+"px","important"); }; pad(); addEventListener("resize",pad);
  el.querySelector("#demoWho").onchange=e=>{ localStorage.setItem(WHO,e.target.value); location.href=location.pathname+"?as="+e.target.value; };
  el.querySelector("#demoReset").onclick=()=>{ localStorage.removeItem(KEY); Object.keys(localStorage).filter(k=>k.indexOf("lpd-")===0&&k!==WHO).forEach(k=>localStorage.removeItem(k)); location.reload(); };
}
if(document.body) bar(); else document.addEventListener("DOMContentLoaded",bar);
window.LPD_DEMO={export:()=>JSON.stringify(D),reset:()=>{ localStorage.removeItem(KEY); }};
})();
