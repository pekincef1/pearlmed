/**
 * PearlMed köprüsü: uygulama ile Google Drive arasında durur.
 * Konu paketlerini okur; soru cevaplarını Kayıtlar klasöründeki iki dosyada tutar:
 *   "Hata Defteri.txt"          → okunabilir döküm (konu, tur, yanlışlar, eksik noktalar)
 *   "Uygulama Sonuclari.json"   → uygulamanın kullandığı ham veri
 * Kurulum: "kurulum" fonksiyonunu çalıştır, günlükteki anahtarı kopyala.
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
