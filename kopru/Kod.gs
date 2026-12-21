/**
 * PearlMed köprüsü: uygulama ile Google Drive arasında durur.
 * Konu paketlerini okur; soru cevaplarını Takip klasöründeki iki dosyada tutar:
 *   "Hata Defteri.txt"          → okunabilir döküm (konu, tur, yanlışlar, eksik noktalar)
 *   "Uygulama Sonuclari.json"   → uygulamanın kullandığı ham veri
 * Kurulum: "kurulum" fonksiyonunu çalıştır, günlükteki anahtarı kopyala.
 * Sonra Dağıt > Yeni dağıtım > Web uygulaması (Yürüten: Ben, Erişim: Herkes).
 * Anahtarı kimseyle paylaşma. Değiştirmek için "anahtariYenile" çalıştır.
 */
const PAKET = '130MzrkkAHUCpavV9W-lY26yE-gwpNh9z';
const TAKIP = '1Zty3opvZhCr6VLuiHhA4LJIiINVIR7XV';
const HAM = '1CrI35AN4HqUyAlM5HQfkPeN29V8eISs3'; // eski sayfanın sonuçları, yalnızca okunur
const VERI = 'Uygulama Sonuclari.json';
const DEFTER = 'Hata Defteri.txt';
const KIMLIK = /^\d{4}-\d{2}-\d{2}-(\d{2}|[A-Z])$/;

function kurulum() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  [PAKET, TAKIP, HAM].forEach(id => console.log('Klasör: ' + DriveApp.getFolderById(id).getName()));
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
  if (b.action === 'ping') return { ok: true };
  if (b.action === 'sync') return esitle_(Array.isArray(b.have) ? b.have : []);
  if (b.action === 'save') return kaydet_(b);
  return { ok: false, error: 'istek' };
}

/* ---------- konular ---------- */
// Uygulamada olmayan konuları en yeniden başlayarak dörder dosya gönderir.
function esitle_(have) {
  const all = {}, var_ = {};
  have.forEach(h => { var_[h] = 1; });
  const it = DriveApp.getFolderById(PAKET).getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = /^KonuPaketi - (\d{4}-\d{2}-\d{2}-\d{2})\.json$/.exec(f.getName()) || /^Paket - (\d{4}-\d{2}-\d{2})\.json$/.exec(f.getName());
    if (m && !all[m[1]]) all[m[1]] = f;
  }
  const eksik = Object.keys(all).sort().reverse().filter(d => d.length > 10 ? !var_[d] : !(var_[d + '-A'] && var_[d + '-B']));
  const konular = [];
  eksik.slice(0, 4).forEach(d => {
    if (d.length > 10) return konular.push({ id: d, k: oku_(all[d]) });
    eskiyiBol_(d, oku_(all[d])).forEach(x => { if (!var_[x.id]) konular.push(x); });
  });
  const v = veri_(), sonuc = {};
  Object.keys(v).forEach(id => { sonuc[id] = v[id].tur.map(t => t.c); });
  return { ok: true, konular: konular, more: eksik.length > 4, sonuc: sonuc };
}

// Eski günlük paketi (iki konu) iki ayrı konuya böler; eski cevapları 1. tur olarak ekler.
function eskiyiBol_(d, p) {
  return ['A', 'B'].map(t => {
    const id = d + '-' + t;
    try {
      const x = p.topics.filter(y => y.id === t)[0], sira = {};
      const quiz = p.quiz.filter((q, i) => { if (q.t !== t) return false; sira[i] = Object.keys(sira).length; return true; });
      const k = { v: 2, id: id, date: d, title: x.title, teacher: x.teacher, pdf: x.pdf, pdfUrl: x.pdfUrl, slides: x.slides, blocks: x.blocks, cards: p.cards.filter(c => c.t === t), quiz: quiz };
      const ham = sonHam_(d), eski = {};
      if (ham) ham.quiz.forEach(q => { if (q.c !== null && sira[q.n - 1] !== undefined) eski[sira[q.n - 1]] = q.c; });
      return { id: id, k: k, eski: Object.keys(eski).length ? eski : null };
    } catch (err) {
      return { id: id, k: null };
    }
  });
}

function sonHam_(d) {
  const it = DriveApp.getFolderById(HAM).searchFiles("title contains 'Ham - " + d + "' and trashed = false");
  let son = null;
  while (it.hasNext()) {
    const f = it.next();
    if (f.getName().indexOf('Ham - ' + d + ' - ') === 0 && (!son || f.getDateCreated() > son.getDateCreated())) son = f;
  }
  return son ? oku_(son) : null;
}

function oku_(f) {
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (err) { return null; }
}

/* ---------- cevaplar ---------- */
function dosya_(ad) {
  const it = DriveApp.getFolderById(TAKIP).getFilesByName(ad);
  return it.hasNext() ? it.next() : null;
}

// Veri dosyası varsa ama okunamıyorsa hata verir; böylece üzerine boş veri yazılmaz.
function veri_() {
  const f = dosya_(VERI);
  return f ? JSON.parse(f.getBlob().getDataAsString('UTF-8')) : {};
}

function yaz_(ad, icerik) {
  const f = dosya_(ad);
  if (f) f.setContent(icerik); else DriveApp.getFolderById(TAKIP).createFile(ad, icerik, 'text/plain');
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
