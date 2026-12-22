/**
 * PearlMed köprüsü: uygulama ile Google Drive arasında durur.
 * Konu paketlerini okur; soru cevaplarını Kayıtlar klasöründeki iki dosyada tutar:
 *   "Hata Defteri.txt"          → okunabilir döküm (konu, tur, yanlışlar, eksik noktalar)
 *   "Uygulama Sonuclari.json"   → uygulamanın kullandığı ham veri
 * Kurulum: "kurulum" fonksiyonunu çalıştır, günlükteki anahtarı kopyala.
 * Bildirimler için ayrıca bir kez "bildirimKur" çalıştır (aşağıda).
 * Sonra Dağıt > Yeni dağıtım > Web uygulaması (Yürüten: Ben, Erişim: Herkes).
 * Anahtarı kimseyle paylaşma. Değiştirmek için "anahtariYenile" çalıştır.
 */
const SURUM = 2;
const KONULAR = '1Ij6wEblZ00oqP1rrPwioiGZo4wHDpc8g'; // Drive > PearlMed Uygulaması > Konular
const KAYITLAR = '1nncKahwEM1gvbqq5nQMATCXJPITbsVuF'; // Drive > PearlMed Uygulaması > Kayıtlar
const VERI = 'Uygulama Sonuclari.json';
const DEFTER = 'Hata Defteri.txt';
const KIMLIK = /^\d{4}-\d{2}-\d{2}-\d{2}$/;


function kurulum() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  [KONULAR, KAYITLAR].forEach(id => console.log('Klasör: ' + DriveApp.getFolderById(id).getName()));
  console.log('ANAHTAR: ' + p.getProperty('KEY'));
}


function anahtariYenile() {
  PropertiesService.getScriptProperties().deleteProperty('KEY');
  kurulum();
}


function doGet() {
  return ContentService.createTextOutput('PearlMed köprüsü çalışıyor.');
}


function doPost(e) {
  let out;
  try {
    out = isle_(JSON.parse(e.postData.contents));
  } catch (err) {
    console.error(err);
    out = { ok: false, error: 'hata' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}


function isle_(b) {
  const key = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!key || b.key !== key) return { ok: false, error: 'anahtar' };
  if (b.action === 'ping') return { ok: true, surum: SURUM };
  if (b.action === 'sync') return esitle_(Array.isArray(b.have) ? b.have : []);
  if (b.action === 'save') return kaydet_(b);
  const bi = bildirimIstek_(b);
  if (bi) return bi;
  return { ok: false, error: 'istek' };
}


/* ---------- konular ---------- */
// Uygulamada olmayan konuları en yeniden başlayarak dörder dosya gönderir.
function esitle_(have) {
  const all = {}, var_ = {};
  have.forEach(h => { var_[h] = 1; });
  const it = DriveApp.getFolderById(KONULAR).getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = /^(\d{4}-\d{2}-\d{2}-\d{2}) - .*\.json$/.exec(f.getName());
    if (m && !all[m[1]]) all[m[1]] = f;
  }
  const eksik = Object.keys(all).sort().reverse().filter(d => !var_[d]);
  const konular = eksik.slice(0, 4).map(d => ({ id: d, k: oku_(all[d]) }));
  const v = veri_(), sonuc = {};
  Object.keys(v).forEach(id => { sonuc[id] = v[id].tur.map(t => t.c); });
  return { ok: true, surum: SURUM, konular: konular, more: eksik.length > 4, sonuc: sonuc };
}


function oku_(f) {
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (err) { return null; }
}


/* ---------- cevaplar ---------- */
function dosya_(ad) {
  const it = DriveApp.getFolderById(KAYITLAR).getFilesByName(ad);
  return it.hasNext() ? it.next() : null;
}


// Veri dosyası varsa ama okunamıyorsa hata verir; böylece üzerine boş veri yazılmaz.
function veri_() {
  const f = dosya_(VERI);
  return f ? JSON.parse(f.getBlob().getDataAsString('UTF-8')) : {};
}


function yaz_(ad, icerik) {
  const f = dosya_(ad);
  if (f) f.setContent(icerik); else DriveApp.getFolderById(KAYITLAR).createFile(ad, icerik, 'text/plain');
}


function kaydet_(b) {
  if (!KIMLIK.test(b.id) || !Array.isArray(b.tur) || !b.tur.length || JSON.stringify(b).length > 500000) return { ok: false, error: 'veri' };
  const kilit = LockService.getScriptLock();
  kilit.waitLock(30000);
  try {
    const v = veri_();
    const k = v[b.id] || (v[b.id] = { tur: [] });
    k.title = String(b.title); k.teacher = String(b.teacher); k.pdf = String(b.pdf); k.n = Number(b.n);
    const simdi = Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyy-MM-dd HH:mm');
    b.tur.forEach((t, i) => {
      const r = k.tur[i] || (k.tur[i] = { c: {}, y: {}, ilk: simdi, son: simdi });
      Object.keys(t.c || {}).forEach(n => {
        if (r.c[n] !== undefined) return; // bir turda ilk cevap geçerlidir
        r.c[n] = t.c[n]; r.son = simdi;
        if (t.y && t.y[n]) r.y[n] = t.y[n];
      });
    });
    yaz_(VERI, JSON.stringify(v));
    yaz_(DEFTER, defter_(v, simdi));
    seriGuncelle_();
    return { ok: true, tur: k.tur.map(t => t.c) };
  } finally {
    kilit.releaseLock();
  }
}


function defter_(v, simdi) {
  const s = ['PEARLMED HATA DEFTERİ', 'Son güncelleme: ' + simdi, 'Bu dosyayı uygulama kendiliğinden günceller.', ''];
  Object.keys(v).sort((a, b) => v[a].title.localeCompare(v[b].title, 'tr')).forEach(id => {
    const k = v[id];
    s.push('========================================', 'KONU: ' + k.title, 'Öğretim üyesi: ' + k.teacher + ' | PDF: ' + k.pdf, '');
    k.tur.forEach((t, i) => {
      const n = Object.keys(t.c).length, yler = Object.keys(t.y).map(Number).sort((a, b) => a - b);
      s.push((i + 1) + '. TUR (' + t.ilk + (t.son !== t.ilk ? ' – ' + t.son : '') + ')',
        'Toplam ' + k.n + ' soru: ' + n + ' çözüldü, ' + (k.n - n) + ' kaldı | ' + (n - yler.length) + ' doğru, ' + yler.length + ' yanlış');
      const grup = {};
      yler.forEach(y => { const a = t.y[y].k; if (a) grup[a] = (grup[a] || 0) + 1; });
      const g = Object.keys(grup).sort((a, b) => grup[b] - grup[a]);
      if (g.length) s.push('Eksik noktalar: ' + g.map(a => a + ' (' + grup[a] + ')').join(' · '));
      yler.forEach(y => {
        const q = t.y[y];
        s.push('', '  Soru ' + (y + 1) + (q.k ? ' [' + q.k + ']' : '') + ': ' + q.q, '    Senin cevabın: ' + q.s, '    Doğrusu: ' + q.d, '    Açıklama: ' + q.e + (q.r ? ' (' + q.r + ')' : ''));
      });
      s.push('');
    });
  });
  return s.join('\n');
}


/**
 * PearlMed bildirimleri: uygulamanın kendi bildirimi (Web Push, VAPID).
 * Ek uygulama gerekmez. iPhone'da iOS 16.4+ ve uygulama ana ekranda olmalı.
 *
 * Kurulum (bir kez):
 *   1) "bildirimKur" fonksiyonunu çalıştır (izin ister; anahtarları ve 20.00 / 22.30 zamanlayıcılarını kurar).
 *   2) İnci uygulamada streak kartındaki "Bildirimleri aç" düğmesine basar.
 *   3) "bildirimDene" ile deneme bildirimi gönder.
 * Kapatmak için "bildirimKapat".
 *
 * Bildirim içeriği şifrelenmeden gönderilemediği için itme boş gider; telefondaki uygulama
 * metni köprüden ("mesaj" isteği) alır, alamazsa kendi tatlı mesajlarından birini gösterir.
 */
const TZ = 'Europe/Istanbul';
const gun_ = d => Utilities.formatDate(d || new Date(), TZ, 'yyyy-MM-dd');
const ozellik_ = () => PropertiesService.getScriptProperties();


/* ---------- seri ---------- */
function seriGuncelle_() {
  const p = ozellik_(), bugun = gun_();
  const son = p.getProperty('SON_GUN');
  if (son === bugun) return;
  const dun = gun_(new Date(Date.now() - 864e5));
  const seri = son === dun ? Number(p.getProperty('SERI') || 0) + 1 : 1;
  p.setProperties({ SON_GUN: bugun, SERI: String(seri) });
}


function seriDurumu_() {
  const p = ozellik_(), son = p.getProperty('SON_GUN'), bugun = gun_(), dun = gun_(new Date(Date.now() - 864e5));
  return { bugun: son === bugun, seri: son === bugun || son === dun ? Number(p.getProperty('SERI') || 0) : 0 };
}


/* ---------- kurulum ---------- */
function bildirimKur() {
  const p = ozellik_();
  if (!p.getProperty('VAPID_D')) {
    let d;
    do { d = BigInt('0x' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '')) % (EC.n - BigInt(1)) + BigInt(1); } while (d <= BigInt(0));
    const Q = EC.mul(d, EC.G);
    p.setProperties({ VAPID_D: d.toString(16), VAPID_PUB: b64u_([4].concat(n2b_(Q[0]), n2b_(Q[1]))) });
  }
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'hatirlat').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('hatirlat').timeBased().atHour(20).nearMinute(0).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('hatirlat').timeBased().atHour(22).nearMinute(30).everyDays(1).inTimezone(TZ).create();
  UrlFetchApp.getRequest('https://web.push.apple.com/'); // dış bağlantı iznini şimdi istesin
  console.log('Hazır. Abone cihaz sayısı: ' + abonelar_().length + '. İnci uygulamada "Bildirimleri aç" düğmesine bassın.');
}


function bildirimKapat() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'hatirlat').forEach(t => ScriptApp.deleteTrigger(t));
  console.log('Akşam hatırlatmaları kapatıldı.');
}


function bildirimDene() {
  ozellik_().setProperty('MESAJ', JSON.stringify({ t: 'PearlMed 💜', b: 'Merhaba İnci! Bildirimler çalışıyor. Ömüç ve Ceku selam söylüyor 🐾', z: Date.now() }));
  console.log(gonderHepsi_());
}


/* ---------- uygulamadan gelen istekler (Kod.gs > isle_ çağırır) ---------- */
function bildirimIstek_(b) {
  if (b.action === 'vapid') {
    const k = ozellik_().getProperty('VAPID_PUB');
    return k ? { ok: true, k: k } : { ok: false, error: 'kurulum' };
  }
  if (b.action === 'abone') {
    const s = b.sub || {};
    if (!/^https:\/\/[\w.-]+\//.test(s.endpoint || '') || String(s.endpoint).length > 1000) return { ok: false, error: 'veri' };
    const kilit = LockService.getScriptLock(); kilit.waitLock(20000);
    try {
      const l = abonelar_().filter(x => x !== s.endpoint);
      l.push(s.endpoint);
      ozellik_().setProperty('ABONE', JSON.stringify(l.slice(-5)));
    } finally { kilit.releaseLock(); }
    return { ok: true };
  }
  if (b.action === 'mesaj') {
    const m = JSON.parse(ozellik_().getProperty('MESAJ') || 'null');
    return { ok: true, m: m && Date.now() - m.z < 6 * 36e5 ? m : null, durum: seriDurumu_() };
  }
  return null;
}


const abonelar_ = () => JSON.parse(ozellik_().getProperty('ABONE') || '[]');


/* ---------- akşam hatırlatması ---------- */
function hatirlat() {
  const s = seriDurumu_();
  if (s.bugun) return; // bugün çalıştı, rahatsız etme
  const gec = Number(Utilities.formatDate(new Date(), TZ, 'H')) >= 22, n = s.seri;
  const m = n
    ? (gec ? ['🔥 ' + n + ' günlük serin gece yarısı sönecek! Tek bir soru yeter İnci 🥺',
              'Ömüç uyumadan son kez hatırlatıyor: ' + n + ' günlük seri tehlikede 🔥',
              'Ceku kapının önünde bekliyor: ' + n + ' gün boşa gitmesin 🐾']
           : ['🔥 ' + n + ' günlük serin seni bekliyor İnci!',
              'Ömüç diyor ki: ' + n + ' gündür harikasın, bugün de bir soru? 💜',
              'Ceku pati attı: bugünkü sorular nerede? 🐾 (' + n + ' günlük seri)'])
    : ['Bugün bir inci toplayalım mı İnci? 💜 Tek soru bile seriyi başlatır',
       'Ömüç seni özledi… bir de soruların 😌 Yeni seri başlatalım mı?',
       'Ceku kitapların üstüne yattı, onu kaldırıp bir soru çöz 🐾'];
  ozellik_().setProperty('MESAJ', JSON.stringify({ t: n ? 'Serin yanmasın 🔥' : 'PearlMed 💜', b: m[Math.floor(Math.random() * m.length)], z: Date.now() }));
  gonderHepsi_();
}


function gonderHepsi_() {
  const l = abonelar_(), kalan = [], sonuc = [];
  l.forEach(ep => {
    let kod;
    try { kod = gonder_(ep); } catch (e) { kod = 'hata ' + e.message; }
    sonuc.push(ep.slice(0, 40) + '… → ' + kod);
    if (kod !== 404 && kod !== 410) kalan.push(ep); // süresi dolan aboneliği sil
  });
  if (kalan.length !== l.length) ozellik_().setProperty('ABONE', JSON.stringify(kalan));
  return l.length ? sonuc.join('\n') : 'Abone cihaz yok: İnci uygulamada "Bildirimleri aç" düğmesine basmalı.';
}


function gonder_(endpoint) {
  const p = ozellik_(), d = BigInt('0x' + p.getProperty('VAPID_D')), pub = p.getProperty('VAPID_PUB');
  const aud = endpoint.match(/^https:\/\/[^/]+/)[0];
  const h = b64u_(utf8_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u_(utf8_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://pekincef1.github.io/pearlmed/' })));
  const jwt = h + '.' + c + '.' + b64u_(EC.sign(d, h + '.' + c));
  const r = UrlFetchApp.fetch(endpoint, {
    method: 'post', payload: '', muteHttpExceptions: true,
    headers: { TTL: '43200', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + pub }
  });
  return r.getResponseCode();
}


/* ---------- küçük yardımcılar ---------- */
const utf8_ = s => Utilities.newBlob(s).getBytes().map(x => x & 255);
const sgn_ = a => a.map(x => (x > 127 ? x - 256 : x));
function b64u_(bytes) { return Utilities.base64EncodeWebSafe(sgn_(bytes)).replace(/=+$/, ''); }
function n2b_(n) { const h = n.toString(16).padStart(64, '0'); const o = []; for (let i = 0; i < 64; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; }
function b2n_(a) { return BigInt('0x' + (a.map(x => (x & 255).toString(16).padStart(2, '0')).join('') || '0')); }


/* ---------- P-256 ECDSA (ES256) ---------- */
const EC = (() => {
  const p = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
  const n = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const a = p - BigInt(3);
  const G = [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
  const md = (x, m) => { const r = x % m; return r < BigInt(0) ? r + m : r; };
  function inv(x, m) { let [a0, b0, x0, x1] = [md(x, m), m, BigInt(1), BigInt(0)]; while (b0) { const q = a0 / b0; [a0, b0] = [b0, a0 - q * b0]; [x0, x1] = [x1, x0 - q * x1]; } return md(x0, m); }
  function add(P, Q) {
    if (!P) return Q; if (!Q) return P;
    if (P[0] === Q[0] && md(P[1] + Q[1], p) === BigInt(0)) return null;
    const l = P[0] === Q[0] && P[1] === Q[1]
      ? md((BigInt(3) * P[0] * P[0] + a) * inv(BigInt(2) * P[1], p), p)
      : md((Q[1] - P[1]) * inv(Q[0] - P[0], p), p);
    const x = md(l * l - P[0] - Q[0], p);
    return [x, md(l * (P[0] - x) - P[1], p)];
  }
  function mul(k, P) { let R = null, A = P; while (k > BigInt(0)) { if (k & BigInt(1)) R = add(R, A); A = add(A, A); k >>= BigInt(1); } return R; }
  const sha = s => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(x => x & 255);
  const hmac = (msg, key) => Utilities.computeHmacSha256Signature(sgn_(msg), sgn_(key)).map(x => x & 255);
  function sign(d, msg) {
    const h = sha(msg), e = b2n_(h), db = n2b_(d);
    for (let i = 0; ; i++) {
      const k = md(b2n_(hmac(h.concat([i & 255, (i >> 8) & 255]), db)), n);
      if (!k) continue;
      const r = md(mul(k, G)[0], n); if (!r) continue;
      const s = md(inv(k, n) * (e + r * d), n); if (!s) continue;
      return n2b_(r).concat(n2b_(s));
    }
  }
  return { G, n, mul, sign };
})();
