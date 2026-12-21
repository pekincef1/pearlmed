"use strict";
{
const KEEP=45, L="ABCDE";
const AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"");
const fmt=d=>isDate(d)?`${+d.slice(8)} ${AYLAR[+d.slice(5,7)-1]} ${d.slice(0,4)}`:"";
const valid=p=>p&&isDate(p.date)&&Array.isArray(p.topics)&&p.topics.length&&Array.isArray(p.cards)&&Array.isArray(p.quiz);

/* ---------- cihazdaki veri ---------- */
let conf=ls.get("pm.conf"), days=(ls.get("pm.days")||[]).filter(isDate), bad=[];
let P=null, prog=null, view="konu", ti=0, ci=0, qi=0;
const loadProg=d=>{const p=ls.get("pm.prog."+d)||{};return {quiz:p.quiz||{},first:p.first||{},cards:p.cards||{},sent:p.sent||""}};
const saveProg=(d,p)=>{if(!ls.set("pm.prog."+d,p))setStat("Telefonda yer kalmadı, işaretler kaydedilemedi",true)};
const sig=p=>JSON.stringify([p.first,p.cards]);
const EMPTY=sig({first:{},cards:{}});
const pending=()=>days.filter(d=>{const p=loadProg(d);return sig(p)!==EMPTY&&sig(p)!==p.sent});

/* ---------- eşitleme ---------- */
let busy=false, again=false, timer=null, lastErr="";
function setStat(t,off){$("#stat").textContent=t;$("#dot").className="dot"+(off?" off":"")}
function showStat(){
 const n=pending().length;
 if(!conf)return setStat("Henüz bağlanmadı",true);
 if(navigator.onLine===false)return setStat(n?"Çevrimdışı. Sonuçların internet gelince gönderilecek":"Çevrimdışı. Çalışmaya devam edebilirsin",true);
 if(busy)return setStat("Eşitleniyor…");
 if(lastErr)return setStat(lastErr,true);
 setStat(n?"Sonuçların gönderilmeyi bekliyor":"Güncel, sonuçların kaydedildi");
}
async function call(body,c=conf){
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),45000);
 try{
  const r=await fetch(c.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({...body,key:c.key}),redirect:"follow",credentials:"omit",signal:ac.signal});
  const j=JSON.parse(await r.text());
  if(!j.ok)throw Object.assign(new Error(j.error||"hata"),{code:j.error});
  return j;
 }finally{clearTimeout(t)}
}
function snapshot(d,p){
 const k=ls.get("pm.pkg."+d);if(!valid(k))return null;
 return {v:1,type:"ham",date:d,saved:new Date().toISOString(),
  topics:k.topics.map(t=>({id:t.id,title:t.title,teacher:t.teacher,pdf:t.pdf})),
  quiz:k.quiz.map((q,i)=>({n:i+1,t:q.t,r:q.r||"",q:String(q.q).slice(0,90),a:q.a,c:p.first[i]??null})),
  cards:k.cards.map((c,i)=>({n:i+1,t:c.t,f:String(c.f).slice(0,80),m:p.cards[i]??null}))};
}
function restore(d,ham){
 if(!ham||ham.date!==d)return;
 const p=loadProg(d),clean=sig(p)===EMPTY;
 (ham.quiz||[]).forEach(q=>{const i=q.n-1;if(Number.isInteger(q.c)){p.first[i]=q.c;if(p.quiz[i]==null)p.quiz[i]=q.c}});
 (ham.cards||[]).forEach(c=>{const i=c.n-1;if((c.m===0||c.m===1)&&p.cards[i]==null)p.cards[i]=c.m});
 if(clean)p.sent=sig(p);
 saveProg(d,p);
}
async function sync(){
 if(!conf||navigator.onLine===false)return showStat();
 if(busy){again=true;return}
 busy=true;lastErr="";showStat();
 let got=false;
 try{
  for(const d of pending()){
   const p=loadProg(d),s=sig(p),data=snapshot(d,p);if(!data)continue;
   await call({action:"save",date:d,data});
   const q=d===P?.date?prog:loadProg(d);q.sent=s;saveProg(d,q);
  }
  for(let i=0;i<12;i++){
   const r=await call({action:"sync",have:days.concat(bad)});
   for(const x of r.packages||[]){
    if(!valid(x.pkg)||x.pkg.date!==x.date||!ls.set("pm.pkg."+x.date,x.pkg)){bad.push(x.date);continue}
    restore(x.date,x.ham);
    days=[...new Set([x.date,...days])].sort().reverse();got=true;
   }
   ls.set("pm.days",days);
   if(!r.more||!(r.packages||[]).length)break;
  }
  const wait=pending();
  for(const d of days.slice(KEEP))if(!wait.includes(d)&&d!==P?.date){ls.del("pm.pkg."+d);ls.del("pm.prog."+d);days=days.filter(x=>x!==d)}
  ls.set("pm.days",days);
  if(bad.length)lastErr=`${bad.map(fmt).join(", ")} paketi okunamadı`;
 }catch(e){lastErr=e.code==="anahtar"?"Anahtar yanlış. Günler bölümünden yeniden bağlan":"Drive’a ulaşılamadı, tekrar denenecek"}
 busy=false;showStat();
 if(got&&(!P||(!touched&&days[0]!==P.date)))open(days[0]);
 if(view==="gun")renderDays();
 if(again){again=false;later(500)}
}
let touched=false;
const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
function changed(){touched=true;saveProg(P.date,prog);counts();showStat();later(4000)}

/* ---------- konular ---------- */
const AR='<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 11h14M12 5l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DN='<span class="down"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 3v14M5 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
const ref=r=>r?`<span class="ref">${esc(r)}</span>`:"";
const li=a=>a.map(i=>`<li>${esc(i)}</li>`).join("");
const R={
 parts:b=>`${b.lead?`<div class="lead">${esc(b.lead)}</div>`:""}<div class="parts">${b.items.map(i=>`<div><b>${esc(i.h)}</b><span>${esc(i.d)}</span></div>`).join("")}</div>`,
 bullets:b=>`<ul class="b">${li(b.items)}</ul>`,
 table:b=>`<table class="stack"><thead><tr>${b.head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map((c,i)=>`<td data-l="${esc(b.head[i])}"><span>${esc(c)}</span></td>`).join("")}</tr>`).join("")}</tbody></table>`,
 flow:b=>`<div class="flow">${b.steps.map(s=>`<div class="st"><b>${esc(s.h)}</b><span>${esc(s.d)}</span></div>`).join(`<div class="ar">${AR}</div>`)}</div>`,
 timeline:b=>`<div class="tl">${b.items.map(i=>`<div class="${i.hot?"hot":""}"><b>${esc(i.t)}</b><span>${esc(i.d)}</span></div>`).join("")}</div>`,
 stats:b=>`<div class="stats">${b.items.map(i=>`<div><strong>${esc(i.v)}</strong><span>${esc(i.d)}</span></div>`).join("")}</div>`,
 compare:b=>`<div class="cmp ${b.tone==="doDont"?"dd":""}">${[b.a,b.b].map(s=>`<div><h4>${esc(s.h)}</h4><ul class="b">${li(s.items)}</ul></div>`).join("")}</div>`,
 checklist:b=>`<ol class="ck">${b.items.map(i=>`<li><span>${esc(i)}</span></li>`).join("")}</ol>`,
 tree:b=>`<div class="root">${b.root.map(r=>`<div>${esc(r)}</div>`).join(DN)}${DN}</div><div class="br">${b.branches.map(x=>`<div><em>${esc(x.if)}</em><strong>→ ${esc(x.then)}</strong></div>`).join("")}</div>`,
 pairs:b=>`<div class="pairs">${b.items.map(i=>`<div><b>${esc(i.a)}</b><i>${AR}</i><span>${esc(i.b)}</span></div>`).join("")}</div>`,
 remember:b=>`<ol>${li(b.items)}</ol>`
};
function block(b){
 let body;try{body=R[b.type](b)}catch{body='<p class="err">Bu bölüm gösterilemedi.</p>'}
 return `<section class="blk ${b.type==="remember"?"rem":""}"><div class="bh"><h3>${esc(b.type==="remember"?"Akılda kalsın":b.title)}</h3>${ref(b.ref)}</div>${body}${b.note?`<p class="nt">${esc(b.note)}</p>`:""}</section>`;
}
function renderTopic(){
 $("#tsel").innerHTML=P.topics.map((t,i)=>`<button aria-pressed="${i===ti}" data-i="${i}">${esc(t.title)}</button>`).join("");
 const t=P.topics[ti],u=/^https:\/\/drive\.google\.com\//.test(t.pdfUrl||"");
 $("#topic").innerHTML=`<div class="thead"><h2>${esc(t.title)}</h2><p>${esc(t.teacher)} · ${esc(t.pdf)} · slayt ${esc(t.slides)}</p>${u?`<a href="${esc(t.pdfUrl)}" target="_blank" rel="noopener">PDF’i aç</a>`:""}</div>${(t.blocks||[]).map(block).join("")}`;
}
$("#tsel").onclick=e=>{const b=e.target.closest("button");if(b){ti=+b.dataset.i;renderTopic();scrollTo(0,0)}};
const tName=id=>(P.topics.find(t=>t.id===id)||{}).title||"";

/* ---------- kartlar ---------- */
let list=[];
function renderDeck(at=0){
 const only=$("#onlyno").checked;
 list=P.cards.map((_,i)=>i).filter(i=>!only||prog.cards[i]!==1);
 $("#deck").innerHTML=list.length?list.map(i=>{const c=P.cards[i],m=prog.cards[i];return `<div class="slot"><div class="flip"><div class="in"><div class="face"><div class="k"><span>${esc(tName(c.t))}</span><span class="m">${mk(m)}</span></div><p>${esc(c.f)}</p><span class="hint">Cevap için dokun</span></div><div class="face bk"><div class="k"><span>Cevap</span>${ref(c.r)}</div><p>${esc(c.b)}</p><span class="hint">Geri çevirmek için dokun</span></div></div></div></div>`}).join(""):'<div class="slot"><div class="empty">Tekrar edilecek kart kalmadı.</div></div>';
 goCard(at,true);
}
const mk=m=>m===1?"✓ Biliyordum":m===0?"↻ Tekrar":"";
function goCard(n,inst){
 ci=Math.max(0,Math.min(list.length-1,n));
 const s=$("#deck").children[ci];if(s)$("#deck").scrollTo({left:s.offsetLeft-$("#deck").offsetLeft,behavior:inst?"instant":"smooth"});
 $("#dcnt").textContent=list.length?`${ci+1} / ${list.length}`:"";
}
let dt;$("#deck").onscroll=()=>{clearTimeout(dt);dt=setTimeout(()=>{const d=$("#deck");if(!d.clientWidth||!list.length)return;ci=Math.max(0,Math.min(list.length-1,Math.round(d.scrollLeft/(d.clientWidth+14))));$("#dcnt").textContent=`${ci+1} / ${list.length}`},120)};
$("#deck").onclick=e=>e.target.closest(".flip")?.classList.toggle("on");
$("#deck").onkeydown=e=>{if(e.key==="ArrowRight")goCard(ci+1);else if(e.key==="ArrowLeft")goCard(ci-1);else if(e.key===" "||e.key==="Enter")$("#deck").children[ci]?.querySelector(".flip")?.classList.toggle("on");else return;e.preventDefault()};
$("#prev").onclick=()=>goCard(ci-1);$("#next").onclick=()=>goCard(ci+1);
function mark(v){
 if(!P||!list.length)return;
 prog.cards[list[ci]]=v;changed();
 if($("#onlyno").checked&&v===1)return renderDeck(ci);
 $("#deck").children[ci].querySelector(".m").textContent=mk(v);goCard(ci+1);
}
$("#cyes").onclick=()=>mark(1);$("#cno").onclick=()=>mark(0);$("#onlyno").onchange=()=>P&&renderDeck();

/* ---------- sınav ---------- */
const wrongs=()=>P.quiz.map((_,i)=>i).filter(i=>prog.quiz[i]!=null&&prog.quiz[i]!==P.quiz[i].a);
function renderQuiz(){
 const N=P.quiz.length;
 if(qi>=N)return renderResult();
 const q=P.quiz[qi],c=prog.quiz[qi],done=c!=null;
 $("#quiz").innerHTML=`<div class="nums">${P.quiz.map((x,i)=>{const a=prog.quiz[i];return `<button data-q="${i}" ${i===qi?'aria-current="true"':""} class="${a==null?"":a===x.a?"r":"w"}" aria-label="Soru ${i+1}">${i+1}</button>`}).join("")}</div>
 <div class="qmeta"><span>Soru ${qi+1} / ${N}</span><span>${esc(tName(q.t))}</span></div><p class="qq">${esc(q.q)}</p>
 <div class="opts">${q.o.map((o,k)=>`<button class="opt ${done?k===q.a?"right":k===c?"wrong":"":""}" data-k="${k}" ${done?"disabled":""}><i>${L[k]}</i><span>${esc(o)}</span></button>`).join("")}</div>
 ${done?`<div class="exp"><b>${c===q.a?"Doğru.":`Yanlış. Doğru cevap: ${L[q.a]}`}</b>${esc(q.e)} ${ref(q.r)}</div>`:""}
 <div class="row"><button class="btn gh" data-a="prev" ${qi?"":"disabled"}>Önceki</button><button class="btn" data-a="next">${qi===N-1?"Sonucu gör":done?"Sonraki":"Boş geç"}</button></div>`;
}
function renderResult(){
 const by={};let ok=0,n=0,fo=0,fn=0;
 P.quiz.forEach((q,i)=>{const b=by[q.t]??={ok:0,n:0},c=prog.quiz[i],f=prog.first[i];if(c!=null){n++;b.n++;if(c===q.a){ok++;b.ok++}}if(f!=null){fn++;if(f===q.a)fo++}});
 const w=wrongs();
 $("#quiz").innerHTML=`<h2>Sınav sonucu</h2><div class="big">%${n?Math.round(ok/n*100):0}</div><p>Doğru ${ok} · Yanlış ${n-ok} · Boş ${P.quiz.length-n}</p>
 ${P.topics.map(t=>{const b=by[t.id]||{ok:0,n:0};return `<div class="rrow"><b>${esc(t.title)}</b><span>${b.ok}/${b.n}</span></div>`}).join("")}
 ${w.length?`<h3 style="margin-top:20px">Tekrar edilecekler</h3><ul class="wl">${w.map(i=>`<li>Soru ${i+1}: ${esc(P.quiz[i].q)} ${ref(P.quiz[i].r)}</li>`).join("")}</ul>`:""}
 ${fn?`<p>Takibe ilk cevapların işlenir: ${fo}/${fn} doğru.</p>`:""}
 <div class="row">${w.length?'<button class="btn" data-a="redo">Yanlışları tekrar çöz</button>':""}${n<P.quiz.length?'<button class="btn gh" data-a="blank">Boşlara dön</button>':""}<button class="btn gh" data-a="again">Baştan çöz</button></div>`;
}
const firstBlank=()=>{const i=P.quiz.findIndex((_,i)=>prog.quiz[i]==null);return i<0?P.quiz.length:i};
$("#quiz").onclick=e=>{
 const b=e.target.closest("button");if(!b||b.disabled)return;
 if(b.dataset.k!=null){const k=+b.dataset.k;prog.quiz[qi]=k;prog.first[qi]??=k;changed();return renderQuiz()}
 if(b.dataset.q!=null)qi=+b.dataset.q;
 const a=b.dataset.a;
 if(a==="prev")qi--;
 if(a==="next"){qi++;if(redoing)while(qi<P.quiz.length&&prog.quiz[qi]!=null)qi++}
 if(a==="redo"){wrongs().forEach(i=>delete prog.quiz[i]);redoing=true;changed();qi=firstBlank()}
 if(a==="again"){prog.quiz={};redoing=false;changed();qi=0}
 if(a==="blank")qi=firstBlank();
 renderQuiz();scrollTo(0,0);
};
let redoing=false;

/* ---------- günler ve bağlantı ---------- */
function renderDays(){
 $("#days").innerHTML=days.length?days.map(d=>{const k=ls.get("pm.pkg."+d);if(!valid(k))return "";const p=loadProg(d),n=Object.keys(p.first).length;
  return `<button class="day" data-d="${d}" ${d===P?.date?'aria-current="true"':""}><b>${fmt(d)}</b><em>${n?`${n}/${k.quiz.length} soru`:"Yeni"}</em><span>${k.topics.map(t=>esc(t.title)).join(" · ")}</span></button>`}).join(""):"";
 if(conf&&!$("#conn form"))$("#conn").innerHTML=`<div class="box"><h2>Bağlantı</h2><p>Paketler ve sonuçlar senin Google Drive’ınla eşitlenir. İnmiş günler internetsiz açılır.</p><div class="row"><button class="btn" id="now">Şimdi eşitle</button><button class="btn gh" id="edit">Bağlantıyı değiştir</button></div></div>`;
 else if(!conf&&!$("#conn form"))form();
}
function form(){
 $("#conn").innerHTML=`<form class="box"><h2>Drive’a bağlan</h2><p>Bunu bu telefonda yalnızca bir kez yaparsın.</p><label for="u">Köprü adresi</label><input id="u" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec"><label for="k">Anahtar</label><input id="k" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="err" id="cerr" role="alert"></p><div class="row"><button class="btn">Bağlan</button></div></form>`;
 if(conf)$("#u").value=conf.url;
}
$("#days").onclick=e=>{const b=e.target.closest(".day");if(b){touched=true;open(b.dataset.d);show("konu")}};
$("#conn").onclick=e=>{if(e.target.id==="now"){bad=[];sync()}if(e.target.id==="edit")form()};
$("#conn").onsubmit=async e=>{
 e.preventDefault();
 const url=$("#u").value.trim(),key=$("#k").value.trim(),err=m=>$("#cerr").textContent=m,b=$("#conn .btn");
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))return err("Adres https://script.google.com ile başlayıp /exec ile bitmeli.");
 if(!key)return err("Anahtarı da yapıştır.");
 err("");b.disabled=true;b.textContent="Deneniyor…";
 try{await call({action:"ping"},{url,key});conf={url,key};ls.set("pm.conf",conf);$("#conn").innerHTML="";navigator.storage?.persist?.();renderDays();await sync();if(P)show("konu")}
 catch(x){b.disabled=false;b.textContent="Bağlan";err(x.code==="anahtar"?"Anahtar yanlış.":"Köprüye ulaşılamadı. Adresi ve dağıtımda erişimin “Herkes” olduğunu kontrol et.")}
};

/* ---------- genel ---------- */
function counts(){if(!P)return;$("#kc").textContent=`${P.cards.filter((_,i)=>prog.cards[i]===1).length}/${P.cards.length}`;$("#sc").textContent=`${Object.keys(prog.quiz).length}/${P.quiz.length}`}
function open(d){
 const k=ls.get("pm.pkg."+d);if(!valid(k))return;
 P=k;prog=loadProg(d);ti=0;redoing=false;qi=firstBlank();
 $("#title").textContent=fmt(d);$("#chips").innerHTML=P.topics.map(t=>`<span class="chip">${esc(t.title)}</span>`).join("");
 renderTopic();renderDeck();renderQuiz();counts();
}
function show(v){
 if(!P)v="gun";view=v;
 for(const x of document.querySelectorAll(".view"))x.hidden=x.id!=="v-"+v;
 for(const b of document.querySelectorAll(".tabs button")){if(b.dataset.v===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");b.disabled=!P&&b.dataset.v!=="gun"}
 if(v==="gun")renderDays();if(v==="kart")goCard(ci,true);scrollTo(0,0);
}
document.querySelector(".tabs").onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.v)};
addEventListener("online",()=>{showStat();later(800)});addEventListener("offline",showStat);
let hid=0;
document.addEventListener("visibilitychange",()=>{if(document.hidden){hid=Date.now();if(pending().length)sync()}else{if(Date.now()-hid>36e5)touched=false;sync()}});
setInterval(()=>{if(!document.hidden&&(pending().length||lastErr))sync()},60000);
if(days.length)open(days[0]);
show("konu");showStat();sync();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
}
