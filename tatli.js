"use strict";
/* İnci için tatlı katman: maskotlar (İnci, Ömüç, Ceku), streak, mesajlar, kutlamalar.
   Hiçbir şeyi Drive'a göndermez; streak günleri yalnızca bu cihazda tutulur (pm.gun). */
window.Tatli=(()=>{
const SVG={
inci:`<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="ih" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2a26"/><stop offset="1" stop-color="#2b1715"/></linearGradient></defs>
<path d="M22 64c-6 22 0 44 10 52h56c10-8 16-30 10-52-4-24-18-40-38-40S26 40 22 64z" fill="url(#ih)"/>
<path d="M30 120c2-16 14-24 30-24s28 8 30 24z" fill="#fbe3ef"/><path d="M46 98l14 10 14-10" fill="none" stroke="#e86aa6" stroke-width="3" stroke-linecap="round"/>
<rect x="53" y="82" width="14" height="16" rx="6" fill="#f3c7b4"/>
<ellipse cx="60" cy="62" rx="27" ry="29" fill="#f8d6c6"/>
<path d="M33 60c0-22 12-34 27-34 18 0 29 12 28 34-6-12-16-20-30-22-4 8-14 16-25 22z" fill="url(#ih)"/>
<path d="M34 58c-4 18-2 34 2 46M86 58c4 18 2 34-2 46" stroke="#2b1715" stroke-width="7" stroke-linecap="round" fill="none"/>
<ellipse cx="49" cy="65" rx="5.2" ry="6.4" fill="#2a1a1a"/><ellipse cx="71" cy="65" rx="5.2" ry="6.4" fill="#2a1a1a"/>
<circle cx="50.8" cy="62.6" r="2" fill="#fff"/><circle cx="72.8" cy="62.6" r="2" fill="#fff"/><circle cx="47.6" cy="67.4" r="1" fill="#fff"/><circle cx="69.6" cy="67.4" r="1" fill="#fff"/>
<path d="M44.2 62.4l-3.4-1.6M75.8 62.4l3.4-1.6" stroke="#2a1a1a" stroke-width="1.6" stroke-linecap="round"/>
<ellipse cx="41" cy="74" rx="5" ry="3" fill="#f59cbf" opacity=".6"/><ellipse cx="79" cy="74" rx="5" ry="3" fill="#f59cbf" opacity=".6"/>
<path d="M54 77q6 5 12 0" fill="none" stroke="#c2506f" stroke-width="2.4" stroke-linecap="round"/>
<g transform="translate(78 34) rotate(18)"><path d="M0 0c-6-6-14-4-14 1s8 7 14-1zM0 0c6-6 14-4 14 1s-8 7-14-1z" fill="#a855f7"/><circle r="3.2" fill="#7c3aed"/></g>
<g transform="translate(24 30)" fill="#3b0764" opacity=".85"><path d="M0 4c2-3 4-3 5 0 1-3 3-3 4-1l1-3 1 3c1-2 3-2 4 1 1-3 3-3 5 0-3 0-5 2-7 4-1-1-2-1-3 0-2-2-4-4-10-4z"/></g>
</svg>`,
omuc:`<svg viewBox="0 0 120 120" aria-hidden="true">
<path d="M28 120c2-18 14-26 32-26s30 8 32 26z" fill="#2f3f8f"/><path d="M38 104h44M36 113h48" stroke="#25327a" stroke-width="2"/><path d="M52 94l8 10 8-10" fill="#6b3b2a"/>
<rect x="53" y="80" width="14" height="16" rx="6" fill="#e8bfa6"/>
<ellipse cx="60" cy="62" rx="26" ry="28" fill="#f1cdb6"/>
<g fill="#24160f"><circle cx="40" cy="44" r="10"/><circle cx="52" cy="35" r="11"/><circle cx="66" cy="34" r="11"/><circle cx="79" cy="42" r="10"/><circle cx="86" cy="53" r="6"/><circle cx="34" cy="55" r="6"/><circle cx="60" cy="40" r="9"/></g>
<ellipse cx="50" cy="63" rx="4.4" ry="5.4" fill="#24160f"/><ellipse cx="70" cy="63" rx="4.4" ry="5.4" fill="#24160f"/>
<circle cx="51.6" cy="61" r="1.6" fill="#fff"/><circle cx="71.6" cy="61" r="1.6" fill="#fff"/>
<path d="M44 55q6-3 11 0M65 55q6-3 11 0" stroke="#24160f" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M60 72c-6-3-14-2-17 4 5-1 9 0 12 2 2-1 4-2 5-6zM60 72c6-3 14-2 17 4-5-1-9 0-12 2-2-1-4-2-5-6z" fill="#24160f"/>
<path d="M55 82q5 3 10 0" fill="none" stroke="#a24a4a" stroke-width="2.2" stroke-linecap="round"/>
<ellipse cx="41" cy="72" rx="4.5" ry="2.6" fill="#f08aa8" opacity=".45"/><ellipse cx="79" cy="72" rx="4.5" ry="2.6" fill="#f08aa8" opacity=".45"/>
</svg>`,
ceku:`<svg viewBox="0 0 120 120" aria-hidden="true">
<ellipse cx="66" cy="94" rx="44" ry="22" fill="#141418"/>
<path d="M30 112c0-20 8-34 26-36 16 2 22 16 20 36z" fill="#fff"/>
<ellipse cx="42" cy="111" rx="10" ry="5" fill="#141418"/>
<path d="M26 34l6 24 18-10zM86 32l-4 26-18-12z" fill="#141418"/><path d="M30 40l3 12 8-5zM82 39l-2 12-8-5z" fill="#f2a6c4"/>
<ellipse cx="56" cy="62" rx="31" ry="27" fill="#141418"/>
<path d="M50 40c2 10-2 18-14 30 4 14 14 20 24 20s18-6 20-18c-10-8-14-18-18-32z" fill="#fff"/>
<ellipse cx="45" cy="62" rx="5.4" ry="6" fill="#d9e07a"/><ellipse cx="68" cy="62" rx="5.4" ry="6" fill="#d9e07a"/>
<ellipse cx="45.4" cy="62.6" rx="2" ry="4.6" fill="#141418"/><ellipse cx="68.4" cy="62.6" rx="2" ry="4.6" fill="#141418"/>
<circle cx="47" cy="60" r="1.3" fill="#fff"/><circle cx="70" cy="60" r="1.3" fill="#fff"/>
<path d="M50 70c0-4 7-4 7 0 0 4-3 6-3.5 6S50 74 50 70z" fill="#141418"/>
<path d="M46 81q8 4 16 0q-8 6-16 0z" fill="#141418"/>
<path d="M40 74l-14-2M40 77l-13 3M70 74l14-2M70 77l13 3" stroke="#bbb" stroke-width="1.1"/>
<ellipse cx="38" cy="72" rx="4" ry="2.4" fill="#f59cbf" opacity=".55"/><ellipse cx="74" cy="72" rx="4" ry="2.4" fill="#f59cbf" opacity=".55"/>
</svg>`
};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const AD="İnci";
const SELAM={
 sabah:["Günaydın İnci! Ömüç kahveni ısmarladı ☕💜","Günaydın güzelim, metroda bir konu bitirelim mi? 🚇","Ceku uyandı, sıra sende 🐾"],
 gun:["Selam İnci! Bugün bir inci daha toplayalım 💜","Ömüç diyor ki: bir soru bile yeter, seri yansın 🔥","Ceku masanın üstünde, kitapları korumaya aldı 🐾"],
 aksam:["İyi akşamlar İnci, birkaç soru çözüp yatalım mı? 🌙","Ömüç sana çay koydu, bir konu bitirelim 🍵","Ceku pati yaptı: “bugünü kaçırma” 🐾"],
 gece:["Gece kuşu İnci 🦇 uyumadan önce tek soru?","Ömüç uyuyor ama gurur duymaya hazır 😴💜"]
};
const DOGRU=["Ömüç: Benim sevgilim bu! 💜","Dahisin İnci ✨","Ceku mırladı: doğru! 🐾","Tık diye bildin 💅","Pediatri seni seviyor 🍼"];
const YANLIS=["Ömüç: Sorun yok, bir dahakine kesin 💜","Ceku: miyav… olsun, devam 🐾","Hata yapmayan doktor olamaz, sen olursun 🩺"];
const today=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const shift=(s,n)=>{const d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return today(d)};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const days=()=>{const g=ls.get("pm.gun");return Array.isArray(g)?g:[]};
function streak(){
 const g=new Set(days()),t=today();let d=g.has(t)?t:shift(t,-1),n=0;
 while(g.has(d)){n++;d=shift(d,-1)}
 return {n,bugun:g.has(t),en:Math.max(n,ls.get("pm.enUzun")||0),toplam:g.size};
}
const MIL={1:"İlk gün! Ceku kutlama dansı yapıyor 🐾",3:"3 gün üst üste! Ömüç seninle gurur duyuyor 💜",7:"Bir hafta! Sen bir efsanesin İnci 👑",14:"İki hafta! Ömüç sana tatlı borçlu 🍰",21:"21 gün: artık bu bir alışkanlık ✨",30:"30 gün!!! Ömüç'ten sürpriz hak ettin 🎁",50:"50 gün! Ceku sana en sevdiği oyuncağı verdi 🧶",100:"100 GÜN! İnci, sen bir yıldızsın 🌟💜"};
function hitDay(){
 const g=days(),t=today();if(g.includes(t))return null;
 g.push(t);ls.set("pm.gun",g.slice(-400));
 const s=streak();if(s.n>(ls.get("pm.enUzun")||0))ls.set("pm.enUzun",s.n);
 return s;
}
function hello(){
 const h=new Date().getHours(),k=h<5?"gece":h<12?"sabah":h<18?"gun":h<23?"aksam":"gece";
 return pick(SELAM[k]);
}
function card(){
 const s=streak();
 const msg=s.bugun?pick(["Bugünkü alev yandı 🔥 Ömüç mutlu!","Bugün tamam! Ceku huzurla uyuyabilir 🐾","Harikasın, yarın da görüşürüz 💜"]):s.n?pick([`${s.n} günlük serin bugün bitmesin 🥺`,"Tek bir soru çözersen alev yanar 🔥","Ömüç bekliyor: bugün bir soru? 💜"]):"Bir soru çöz, serini başlat 🔥";
 const hafta=Array.from({length:7},(_,i)=>shift(today(),i-6)),g=new Set(days()),gn=["Pz","Pt","Sa","Ça","Pe","Cu","Ct"];
 return `<section class="seri ${s.bugun?"yandi":""}"><div class="seri-ust"><div class="alev" aria-hidden="true">${s.bugun?"🔥":"🕯️"}</div><div><b class="seri-n">${s.n} gün</b><span>seri · en uzun ${s.en} · toplam ${s.toplam} gün</span></div><div class="mini">${SVG.ceku}</div></div><p class="seri-m">${msg}</p>${pushBtn()}<div class="hafta">${hafta.map(d=>`<i class="${g.has(d)?"var":""}${d===today()?" bu":""}"><em>${gn[new Date(d+"T12:00:00").getDay()]}</em></i>`).join("")}</div></section>`;
}
function pushBtn(){
 const ok="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
 if(!ok||Notification.permission==="denied"||(Notification.permission==="granted"&&ls.get("pm.push")))return "";
 return `<button class="bildir" id="bildirimAc">🔔 Bildirimleri aç <small>Akşam seri hatırlatması</small></button>`;
}
function hero(){
 return `<section class="hero"><div class="ikili"><div class="m m1">${SVG.inci}</div><div class="m m2">${SVG.omuc}</div></div><div class="balon"><b>Selam ${AD} 💜</b><span>${hello()}</span></div></section>`;
}
let tt;
function toast(t,big){
 let e=document.getElementById("toast");if(!e){e=document.createElement("div");e.id="toast";e.setAttribute("role","status");document.body.appendChild(e)}
 e.className=big?"uzun":"";e.innerHTML=t;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),big?4200:2200);
}
function confetti(){
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const w=document.createElement("div");w.className="konfeti";w.setAttribute("aria-hidden","true");
 const s=["💜","💗","✨","🐾","🦇","⭐","🩷"];
 w.innerHTML=Array.from({length:26},()=>`<i style="left:${Math.random()*100}%;animation-delay:${Math.random()*.6}s;animation-duration:${2+Math.random()*1.6}s">${pick(s)}</i>`).join("");
 document.body.appendChild(w);setTimeout(()=>w.remove(),4200);
}
function answered(ok){
 const s=hitDay();
 if(s){
  const m=MIL[s.n];
  toast(`<span class="tm">${SVG.omuc}</span><span><b>🔥 ${s.n} günlük seri!</b>${m||pick(["Bugünün alevi yandı, Ömüç alkışlıyor 👏","Ceku onayladı: bugün tamam 🐾"])}</span>`,true);
  if(m)confetti();
 }else toast(pick(ok?DOGRU:YANLIS));
}
function finished(pct){
 if(pct>=80){confetti();toast(`<span class="tm">${SVG.inci}</span><span><b>Bir inci daha! %${pct}</b>Ömüç: “Benim doktorum!” 💜</span>`,true)}
 else toast(`<span class="tm">${SVG.ceku}</span><span><b>Konu bitti!</b>Ceku: eksikleri bir daha çözeriz 🐾</span>`,true);
}
return {SVG,hero,card,answered,finished,streak,hello,toast};
})();
