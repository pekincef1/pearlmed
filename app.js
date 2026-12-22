"use strict";
{
const L="ABCDE";
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
const isId=d=>/^\d{4}-\d{2}-\d{2}-\d{2}$/.test(d||"");
const valid=p=>p&&isId(p.id)&&p.title&&Array.isArray(p.blocks)&&Array.isArray(p.cards)&&Array.isArray(p.quiz)&&p.quiz.length&&p.quiz.every(q=>Array.isArray(q.o)&&q.o[q.a]!=null);
const low=s=>String(s??"").toLocaleLowerCase("tr");


/* ---------- cihazdaki veri: paketler IndexedDB'de, cevaplar localStorage'da ---------- */
const idb=new Promise((ok,no)=>{const r=indexedDB.open("pearlmed-2",1);r.onupgradeneeded=()=>r.result.createObjectStore("konu",{keyPath:"id"});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
idb.catch(()=>{});
const store=async(mode,f)=>{const d=await idb;return new Promise((ok,no)=>{const t=d.transaction("konu",mode),r=f(t.objectStore("konu"));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})};
const getPkg=id=>store("readonly",s=>s.get(id)), putPkg=p=>store("readwrite",s=>s.put(p));


if(ls.get("pm.sifir")!==2){try{Object.keys(localStorage).filter(k=>/^pm\.([sk]\.|index$|last$)/.test(k)).forEach(k=>localStorage.removeItem(k));indexedDB.deleteDatabase("pearlmed")}catch{}ls.set("pm.sifir",2)}
let conf=ls.get("pm.conf"), index=(ls.get("pm.index")||[]).filter(x=>x&&isId(x.id)), bad=[];
let P=null, prog=null, cards={}, view="liste", ci=0, qi=0, ask=false, filt="hepsi";


/* prog.tur = [ {soruSırası: seçilen şık}, … ]  Her "0'dan çöz" yeni bir tur açar, eskiler silinmez. */
const loadProg=id=>{const p=ls.get("pm.s."+id)||{};return {tur:Array.isArray(p.tur)&&p.tur.length?p.tur:[{}],y:p.y||0,sent:p.sent||"[]"}};
const saveProg=(id,p)=>{if(!ls.set("pm.s."+id,p))setStat("Telefonda yer kalmadı, cevap kaydedilemedi",true)};
const trim=t=>{t=t.slice();while(t.length&&!Object.keys(t[t.length-1]).length)t.pop();return t};
const sig=p=>JSON.stringify(trim(p.tur));
const cur=()=>prog.tur[prog.tur.length-1];
const wrongN=(k,t)=>Object.entries(t).filter(([i,c])=>k.quiz[i]&&k.quiz[i].a!==c).length;
const pending=()=>index.map(x=>x.id).filter(d=>{const p=loadProg(d),s=sig(p);return s!=="[]"&&s!==p.sent});
function merge(p,srv,k){
 const n=Math.max(p.tur.length,srv.length);
 p.tur=Array.from({length:n},(_,i)=>({...p.tur[i],...srv[i]}));
 p.sent=JSON.stringify(trim(srv.map(x=>({...x}))));
 if(k)p.y=wrongN(k,p.tur[p.tur.length-1]);
 return p;
}


/* ---------- eşitleme ---------- */
let busy=false, again=false, timer=null, lastErr="";
function setStat(t,off){$("#stat").textContent=t;$("#dot").className="dot"+(off?" off":"")}
function showStat(){
 const n=pending().length;
 if(!conf)return setStat("Henüz bağlanmadı",true);
 if(navigator.onLine===false)return setStat(n?"İnternet yok. Cevapların telefonda, internet gelince Drive’a gider":"İnternet yok. Çalışmaya devam edebilirsin",true);
 if(lastErr)return setStat(lastErr,true);
 setStat(n?"Kaydediliyor…":"Kaydedildi");
}
async function call(body,c=conf){
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),60000);
 try{
  const r=await fetch(c.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({...body,key:c.key}),redirect:"follow",credentials:"omit",signal:ac.signal});
  const j=JSON.parse(await r.text());
  if(!j.ok)throw Object.assign(new Error(j.error||"hata"),{code:j.error});
  return j;
 }finally{clearTimeout(t)}
}
function report(k,p){
 return {action:"save",id:k.id,title:k.title,teacher:k.teacher,pdf:k.pdf,n:k.quiz.length,
  tur:trim(p.tur).map(t=>({c:t,y:Object.fromEntries(Object.entries(t).filter(([i,c])=>k.quiz[i]&&k.quiz[i].a!==c).map(([i,c])=>{const q=k.quiz[i];return [i,{q:q.q,s:q.o[c],d:q.o[q.a],e:q.e||"",k:q.k||"",r:q.r||""}]}))}))};
}
async function apply(id,srv){
 const k=id===P?.id?P:await getPkg(id);if(!k)return;
 const live=id===P?.id,p=live?prog:loadProg(id),before=sig(p);
 merge(p,srv,k);saveProg(id,p);
 if(live&&sig(p)!==before){renderQuiz();counts()}
}
async function sync(){
 if(!conf||navigator.onLine===false)return showStat();
 if(busy){again=true;return}
 busy=true;lastErr="";showStat();
 try{
  if(conf.surum===2)for(const id of pending()){
   const k=await getPkg(id);if(!k)continue;
   const r=await call(report(k,id===P?.id?prog:loadProg(id)));
   await apply(id,r.tur);
  }
  for(let i=0;i<60;i++){
   const r=await call({action:"sync",have:index.map(x=>x.id).concat(bad)});
   if(r.surum!==2)throw Object.assign(new Error(),{code:"surum"});
   if(conf.surum!==2){conf.surum=2;ls.set("pm.conf",conf);again=pending().length>0}
   const neu=r.konular||[];
   for(const x of neu){
    if(!valid(x.k)||x.k.id!==x.id){bad.push(x.id);continue}
    await putPkg(x.k);
    if(!index.some(y=>y.id===x.id))index.push({id:x.id,title:x.k.title,teacher:x.k.teacher,n:x.k.quiz.length});
   }
   index.sort((a,b)=>b.id.localeCompare(a.id));
   ls.set("pm.index",index);
   for(const x of index){const s=r.sonuc[x.id];if(s&&JSON.stringify(s)!==loadProg(x.id).sent)await apply(x.id,s)}
   if(neu.length&&view==="liste")renderList();
   if(!r.more||!neu.length)break;
  }
  if(bad.length)lastErr=`${bad.length} konu paketi okunamadı`;
 }catch(e){lastErr=e.code==="surum"?"Köprünün yeni kodunu yapıştırman gerekiyor":e.code==="anahtar"?"Anahtar yanlış. Konular bölümünden yeniden bağlan":"Drive’a ulaşılamadı, tekrar denenecek"}
 busy=false;showStat();
 if(!P&&index.length&&await open(index[0].id))for(const b of document.querySelectorAll(".tabs button"))b.disabled=false;
 if(view==="liste")renderList();else fillSel();
 if(again){again=false;later(500)}
}
const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};


/* ---------- konu listesi ---------- */
const pearl=x=>`<i class="inci ${x.s}" style="--p:${Math.round(x.done/x.n*100)}%"></i>`;
function state(x){const p=loadProg(x.id),t=p.tur.length,n=Object.keys(p.tur[t-1]).length;return {t,done:n,y:p.y,s:n>=x.n?"bitti":n||t>1?"yarim":"yeni"}}
let heroH="";
const FIL={hepsi:"Hepsi",yeni:"Yeni",yarim:"Yarım",bitti:"Bitti"};
function renderList(){
 if(window.Tatli){if(!heroH)heroH=Tatli.hero();$("#tatli").innerHTML=heroH+Tatli.card()}
 const q=low($("#ara").value.trim()),all=index.map(x=>({...x,...state(x)}));
 $("#tools").hidden=!index.length;
 $("#fil").innerHTML=Object.entries(FIL).map(([k,v])=>`<button data-f="${k}" aria-pressed="${k===filt}">${v} ${k==="hepsi"?all.length:all.filter(x=>x.s===k).length}</button>`).join("");
 const bit=all.filter(x=>x.s==="bitti").length;
 $("#dizi").innerHTML=`<p><b>${bit}/${all.length} inci</b> · Bitirdiğin her konu bir inci olur.</p><div class="ip" aria-hidden="true">${all.slice().sort((a,b)=>(b.s==="bitti")-(a.s==="bitti")||b.done/b.n-a.done/a.n).map(x=>pearl(x)).join("")}</div>`;
 const show=all.filter(x=>(filt==="hepsi"||x.s===filt)&&(!q||low(x.title+" "+x.teacher).includes(q)));
 $("#list").innerHTML=show.map(x=>`<button class="day" data-id="${x.id}" ${x.id===P?.id?'aria-current="true"':""}>${pearl(x)}<b>${esc(x.title)}</b><em class="${x.s}">${x.s==="yeni"?"Yeni":x.s==="bitti"?"Bitti":`${x.done}/${x.n}`}</em><span>${esc(x.teacher)}${x.done?` · ${x.y} yanlış`:""}${x.t>1?` · ${x.t}. tur`:""}</span></button>`).join("")||(index.length?'<div class="empty">Bu seçime uyan konu yok.</div>':conf?`<div class="empty">${window.Tatli?`<div class="emk">${Tatli.SVG.ceku}</div>`:""}Ceku konuları getiriyor…</div>`:"");
 if(!$("#conn form")){if(!conf)form();else if(!$("#edit"))$("#conn").innerHTML=`<p class="alt"><button class="ln" id="edit">Bağlantıyı değiştir</button></p>`}
}
function fillSel(){
 const g={};index.forEach(x=>(g[x.teacher]??=[]).push(x));
 $("#sec").innerHTML=Object.keys(g).sort((a,b)=>a.localeCompare(b,"tr")).map(t=>`<optgroup label="${esc(t)}">${g[t].sort((a,b)=>a.title.localeCompare(b.title,"tr")).map(x=>{const y=state(x);return `<option value="${x.id}">${esc(x.title)} (${y.s==="yeni"?"yeni":`${y.done}/${x.n}`})</option>`}).join("")}</optgroup>`).join("");
 if(P)$("#sec").value=P.id;
}
$("#sec").onchange=async e=>{if(await open(e.target.value))show(view);else fillSel()};
$("#ara").oninput=renderList;
$("#fil").onclick=e=>{const b=e.target.closest("button");if(b){filt=b.dataset.f;renderList()}};
$("#list").onclick=async e=>{const b=e.target.closest(".day");if(b&&await open(b.dataset.id))show("ozet")};


/* ---------- özet ---------- */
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
 const u=/^https:\/\/drive\.google\.com\//.test(P.pdfUrl||"");
 $("#topic").innerHTML=`<div class="thead"><p>${esc(P.pdf)} · slayt ${esc(String(P.slides??"").replace(/^s\.\s*/,""))}</p>${u?`<a href="${esc(P.pdfUrl)}" target="_blank" rel="noopener">PDF’i aç</a>`:""}</div>${P.blocks.map(block).join("")}<div class="row"><button class="btn" id="tosinav">Sorulara geç</button></div>`;
}
$("#topic").onclick=e=>{if(e.target.id==="tosinav")show("sinav")};


/* ---------- kartlar (işaretler yalnızca bu cihazda, kayda gitmez) ---------- */
let list=[];
const mk=m=>m===1?"✓ Biliyordum":m===0?"↻ Tekrar":"";
function renderDeck(at=0){
 const only=$("#onlyno").checked;
 list=P.cards.map((_,i)=>i).filter(i=>!only||cards[i]!==1);
 $("#deck").innerHTML=list.length?list.map(i=>{const c=P.cards[i];return `<div class="slot"><div class="flip"><div class="in"><div class="face"><div class="k"><span>Kart ${i+1}</span><span class="m">${mk(cards[i])}</span></div><p>${esc(c.f)}</p><span class="hint">Cevap için dokun</span></div><div class="face bk"><div class="k"><span>Cevap</span>${ref(c.r)}</div><p>${esc(c.b)}</p><span class="hint">Geri çevirmek için dokun</span></div></div></div></div>`}).join(""):'<div class="slot"><div class="empty">Tekrar edilecek kart kalmadı.</div></div>';
 goCard(at,true);
}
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
 cards[list[ci]]=v;ls.set("pm.k."+P.id,cards);counts();
 if($("#onlyno").checked&&v===1)return renderDeck(ci);
 $("#deck").children[ci].querySelector(".m").textContent=mk(v);goCard(ci+1);
}
$("#cyes").onclick=()=>mark(1);$("#cno").onclick=()=>mark(0);$("#onlyno").onchange=()=>P&&renderDeck();


/* ---------- sınav ---------- */
const firstBlank=()=>{const t=cur(),i=P.quiz.findIndex((_,i)=>t[i]==null);return i<0?P.quiz.length:i};
function top_(){
 const t=cur(),n=Object.keys(t).length,y=wrongN(P,t),r=prog.tur.length;
 return `<div class="qtop"><p><b>${r}. tur</b> · ${n}/${P.quiz.length} çözüldü · ${n-y} doğru · ${y} yanlış</p>${n?'<button class="btn gh sm" data-a="sor">0’dan çöz</button>':""}</div>
 ${ask?`<div class="exp ask"><b>${r+1}. turu başlatayım mı?</b>Sorular boş gelir. ${r}. turdaki cevapların kayıtta kalır.<div class="row"><button class="btn" data-a="sifir">Başlat</button><button class="btn gh" data-a="vaz">Vazgeç</button></div></div>`:""}
 <div class="nums">${P.quiz.map((x,i)=>`<button data-q="${i}" ${i===qi?'aria-current="true"':""} class="${t[i]==null?"":t[i]===x.a?"r":"w"}" aria-label="Soru ${i+1}${t[i]==null?"":t[i]===x.a?", doğru":", yanlış"}">${i+1}</button>`).join("")}</div>`;
}
function renderQuiz(){
 const N=P.quiz.length,t=cur();
 if(qi>=N)return renderResult();
 const q=P.quiz[qi],c=t[qi],done=c!=null;
 $("#quiz").innerHTML=`${top_()}<div class="qmeta"><span>Soru ${qi+1} / ${N}</span></div><p class="qq">${esc(q.q)}</p>
 <div class="opts">${q.o.map((o,k)=>`<button class="opt ${done?k===q.a?"right":k===c?"wrong":"":""}" data-k="${k}" ${done?"disabled":""}><i>${L[k]}</i><span>${esc(o)}</span></button>`).join("")}</div>
 ${done?`<div class="exp"><b>${c===q.a?"Doğru.":`Yanlış. Senin cevabın ${L[c]}, doğru cevap ${L[q.a]}.`}</b>${esc(q.e)} ${ref(q.r)}</div>`:""}
 <div class="row"><button class="btn gh" data-a="prev" ${qi?"":"disabled"}>Önceki</button><button class="btn" data-a="next">${qi===N-1?"Sonucu gör":done?"Sonraki":"Boş geç"}</button></div>`;
}
function renderResult(){
 const t=cur(),n=Object.keys(t).length,w=P.quiz.map((_,i)=>i).filter(i=>t[i]!=null&&t[i]!==P.quiz[i].a),kalan=P.quiz.length-n;
 const by={};w.forEach(i=>{const k=P.quiz[i].k;if(k)by[k]=(by[k]||0)+1});
 $("#quiz").innerHTML=`${top_()}<h2>Sonuç</h2><div class="big">%${n?Math.round((n-w.length)/n*100):0}</div><p>${n-w.length} doğru · ${w.length} yanlış · ${kalan} kaldı</p>
 ${Object.keys(by).length?`<h3>Eksik noktalar</h3><ul class="wl">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<li><b>${esc(k)}</b> · ${v} yanlış</li>`).join("")}</ul>`:""}
 ${w.length?`<h3>Yanlış sorular</h3><ul class="wl">${w.map(i=>`<li><button class="ln" data-q="${i}">Soru ${i+1}: ${esc(P.quiz[i].q)}</button></li>`).join("")}</ul>`:""}
 ${kalan?`<div class="row"><button class="btn" data-a="kalan">Kalan ${kalan} soruyu çöz</button></div>`:""}`;
}
$("#quiz").onclick=e=>{
 const b=e.target.closest("button");if(!b||b.disabled)return;
 const a=b.dataset.a;
 if(b.dataset.k!=null){
  cur()[qi]=+b.dataset.k;ask=false;prog.y=wrongN(P,cur());
  saveProg(P.id,prog);counts();showStat();later(4000);
  if(window.Tatli){const t=cur(),n=Object.keys(t).length;try{if(n===P.quiz.length)Tatli.finished(Math.round((n-wrongN(P,t))/n*100));else Tatli.answered(+b.dataset.k===P.quiz[qi].a)}catch{}}
  return renderQuiz();
 }
 if(a==="sor"||a==="vaz"){ask=a==="sor";return renderQuiz()}
 if(a==="sifir"){prog.tur.push({});prog.y=0;ask=false;saveProg(P.id,prog);counts();qi=0}
 if(b.dataset.q!=null)qi=+b.dataset.q;
 if(a==="prev")qi--;
 if(a==="next")qi++;
 if(a==="kalan")qi=firstBlank();
 renderQuiz();scrollTo(0,0);
};


/* ---------- bağlantı ---------- */
function form(){
 $("#conn").innerHTML=`<form class="box"><h2>Drive’a bağlan</h2><p>Bunu bu cihazda yalnızca bir kez yaparsın.</p><label for="u">Köprü adresi</label><input id="u" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/…/exec"><label for="k">Anahtar</label><input id="k" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="err" id="cerr" role="alert"></p><div class="row"><button class="btn">Bağlan</button></div></form>`;
 if(conf)$("#u").value=conf.url;
}
$("#conn").onclick=e=>{if(e.target.id==="edit")form()};
$("#conn").onsubmit=async e=>{
 e.preventDefault();
 const url=$("#u").value.trim(),key=$("#k").value.trim(),err=m=>$("#cerr").textContent=m,b=$("#conn .btn");
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))return err("Adres https://script.google.com ile başlayıp /exec ile bitmeli.");
 if(!key)return err("Anahtarı da yapıştır.");
 err("");b.disabled=true;b.textContent="Deneniyor…";
 try{const p=await call({action:"ping"},{url,key});if(p.surum!==2)throw {code:"surum"};conf={url,key,surum:2};ls.set("pm.conf",conf);saveConfForSW();$("#conn").innerHTML="";navigator.storage?.persist?.();renderList();sync()}
 catch(x){b.disabled=false;b.textContent="Bağlan";err(x.code==="surum"?"Köprüde eski kod var. Yeni kodu yapıştırıp yeni sürüm olarak dağıt.":x.code==="anahtar"?"Anahtar yanlış.":"Köprüye ulaşılamadı. Adresi ve dağıtımda erişimin “Herkes” olduğunu kontrol et.")}
};


/* ---------- bildirim (Web Push) ---------- */
const b64b=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");const r=atob(s+"===".slice((s.length+3)%4));return Uint8Array.from(r,c=>c.charCodeAt(0))};
async function saveConfForSW(){try{if(conf)await (await caches.open("pearlmed-conf")).put("conf",new Response(JSON.stringify({url:conf.url,key:conf.key})))}catch{}}
async function enablePush(btn){
 if(!conf)return setStat("Önce Drive’a bağlan",true);
 btn.disabled=true;btn.textContent="Açılıyor…";
 try{
  if(await Notification.requestPermission()!=="granted")throw {m:"Bildirim izni verilmedi. Ayarlar > Bildirimler > PearlMed’den açabilirsin."};
  const v=await call({action:"vapid"}).catch(e=>{throw {m:e.code==="kurulum"?"Köprüde önce “bildirimKur” çalıştırılmalı.":e.code==="istek"?"Köprünün yeni kodunu yapıştırman gerekiyor.":"Köprüye ulaşılamadı, internet gelince tekrar dene."}});
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64b(v.k)});
  await call({action:"abone",sub:sub.toJSON()});
  await saveConfForSW();ls.set("pm.push",sub.endpoint);
  if(window.Tatli)Tatli.toast?.("🔔 Bildirimler açık! Ömüç akşamları seni dürtecek 💜");
 }catch(e){setStat(e.m||"Bildirim açılamadı",true)}
 renderList();
}
document.addEventListener("click",e=>{const b=e.target.closest("#bildirimAc");if(b)enablePush(b)});


/* ---------- genel ---------- */
function counts(){if(!P)return;$("#kc").textContent=`${P.cards.filter((_,i)=>cards[i]===1).length}/${P.cards.length}`;$("#sc").textContent=`${Object.keys(cur()).length}/${P.quiz.length}`}
async function open(id){
 let k;try{k=await getPkg(id)}catch{}
 if(!valid(k)){setStat("Bu konu açılamadı",true);return false}
 P=k;prog=loadProg(id);cards=ls.get("pm.k."+id)||{};ask=false;qi=firstBlank();$("#onlyno").checked=false;
 ls.set("pm.last",id);renderTopic();renderDeck();renderQuiz();counts();return true;
}
function show(v){
 if(!P)v="liste";view=v;
 for(const x of document.querySelectorAll(".view"))x.hidden=x.id!=="v-"+v;
 for(const b of document.querySelectorAll(".tabs button")){if(b.dataset.v===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");b.disabled=!P&&b.dataset.v!=="liste"}
 $("#title").textContent=v==="liste"?"PearlMed":P.title;$("#sub").textContent=v==="liste"?"":P.teacher;$("#pick").classList.toggle("on",v!=="liste");$("#sec").hidden=v==="liste";
 if(v==="liste")renderList();else fillSel();if(v==="kart")goCard(ci,true);scrollTo(0,0);
}
document.querySelector(".tabs").onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.v)};
addEventListener("online",()=>{showStat();later(800)});addEventListener("offline",showStat);
document.addEventListener("visibilitychange",()=>{if(!document.hidden||pending().length)sync()});
setInterval(()=>{if(!document.hidden&&(pending().length||lastErr))sync()},60000);
saveConfForSW();
(async()=>{const l=ls.get("pm.last");if(l&&index.some(x=>x.id===l))await open(l);if(!P&&index.length)await open(index[0].id);show("liste");showStat();sync()})();
if("serviceWorker" in navigator){const eski=navigator.serviceWorker.controller;navigator.serviceWorker.register("sw.js");navigator.serviceWorker.addEventListener("controllerchange",()=>{if(eski&&view==="liste"&&!$("#conn form"))location.reload()})}
}
