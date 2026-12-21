/**
 * PearlMed köprüsü: uygulama ile Google Drive arasında durur.
 * Yalnızca iki klasörle çalışır: paketleri okur, sonuçları yeni dosya olarak yazar.
 * Kurulum: önce "kurulum" fonksiyonunu çalıştır, günlükteki anahtarı kopyala.
 * Sonra Dağıt > Yeni dağıtım > Web uygulaması (Yürüten: Ben, Erişim: Herkes).
 * Anahtarı kimseyle paylaşma. Değiştirmek için "anahtariYenile" çalıştır.
 */
const PAKET = '130MzrkkAHUCpavV9W-lY26yE-gwpNh9z';
const HAM = '1CrI35AN4HqUyAlM5HQfkPeN29V8eISs3';
const TARIH = /^\d{4}-\d{2}-\d{2}$/;

function kurulum() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', yeniAnahtar_());
  console.log('Paket klasörü: ' + DriveApp.getFolderById(PAKET).getName());
  console.log('Sonuç klasörü: ' + DriveApp.getFolderById(HAM).getName());
  console.log('ANAHTAR: ' + p.getProperty('KEY'));
}

function anahtariYenile() {
  PropertiesService.getScriptProperties().deleteProperty('KEY');
  kurulum();
}

function yeniAnahtar_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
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
  if (b.action === 'save') return kaydet_(b.date, b.data);
  return { ok: false, error: 'istek' };
}

// Uygulamada olmayan paketleri, en yeniden başlayarak dörder dörder gönderir (son 45 gün).
function esitle_(have) {
  const all = {};
  const it = DriveApp.getFolderById(PAKET).getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = /^Paket - (\d{4}-\d{2}-\d{2})\.json$/.exec(f.getName());
    if (m && !all[m[1]]) all[m[1]] = f;
  }
  const eksik = Object.keys(all).sort().reverse().slice(0, 45).filter(d => have.indexOf(d) < 0);
  const packages = eksik.slice(0, 4).map(d => ({ date: d, pkg: oku_(all[d]), ham: sonHam_(d) }));
  return { ok: true, packages: packages, more: eksik.length > 4 };
}

function oku_(f) {
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (err) { return null; }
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

function kaydet_(date, data) {
  const s = JSON.stringify(data || null);
  if (!TARIH.test(date) || !data || data.type !== 'ham' || data.date !== date || s.length > 200000) return { ok: false, error: 'veri' };
  const z = 'Europe/Istanbul', now = new Date();
  data.saved = Utilities.formatDate(now, z, 'yyyy-MM-dd HH:mm:ss');
  DriveApp.getFolderById(HAM).createFile('Ham - ' + date + ' - ' + Utilities.formatDate(now, z, 'HHmmss') + '.json', JSON.stringify(data), 'text/plain');
  return { ok: true };
}
