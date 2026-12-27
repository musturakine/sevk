// node --test   (örnek kişiler uydurmadır)
const test = require('node:test'), assert = require('node:assert'), XLSX = require('../vendor/xlsx.full.min.js'), R = require('../rapor.js');
const BAS = [' SIRA NO ', ' BARKOD NO ', ' MERKEZ AD ', ' KABUL TARİHİ ', ' SON İŞLEM ', ' SON İŞLEM TARİHİ ', ' SON İŞLEM SAATİ ', ' SON İŞLEM SİCİL NO ', 'ALICI ADI ', ' ALICI ADRESİ'];
const satir = (n, kabul, adres, ad = 'ALİ ÖRNEK') => [String(n), 'KP' + (10000000000 + n), 'ÖRNEK PKDM', kabul, 'Geliş', '08/12/2026', '09:35.1327', '111', ad, adres];
const dosya = (rows, bookType) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'LİSTE'); return XLSX.write(wb, { type: 'array', bookType }); };
const ornek = [['TESLİMSİZ GÖNDERİ LİSTESİ'], [], BAS, [], satir(1, '01/12/2026', 'TOPÇULAR MAH. A SK NO 1 GÖLCÜK'), satir(2, '07/12/2026', '.', 'ALİ ÖRNEK (TCKN:***12)')];

for (const tip of ['biff8', 'xlsx']) test(tip + ' okunur', () => {
  const r = R.oku(dosya(ornek, tip), 'a'), z = R.zenginlestir(r);
  assert.equal(z.length, 2); assert.equal(R.tarihYaz(r.gun), '08.12.2026'); assert.deepEqual(r.eksik, []);
  assert.deepEqual(z.map(s => [s.yas, s.mahalle, s.saat, s.eksikAdres, s.kisi]), [[7, 'Topçular', '09:35', false, 'ALI ORNEK'], [1, '', '09:35', true, 'ALI ORNEK']]);
});
test('sütun sırası değişse ve tarihler sayı olsa da okunur', () => {
  const r = R.oku(dosya([['Alıcı Adı', 'Kabul Tarihi', 'Barkod No'], ['X', 46357, 2607579366049]], 'xlsx'), 'a');
  assert.equal(R.tarihYaz(r.satirlar[0].kabul), '01.12.2026'); assert.equal(r.satirlar[0].barkod, '2607579366049');
});
test('Windows Türkçesiyle kaydedilmiş CSV okunur', () => {
  const b = Uint8Array.from([...'Barkod No;Kabul Tarihi;Al\xFDc\xFD Ad\xFD\n2607579366049;03/12/2026;AY\xDEE'].map(c => c.charCodeAt(0)));
  const s = R.oku(b.buffer, 'a').satirlar[0]; assert.equal(s.alici, 'AYŞE'); assert.equal(R.tarihYaz(s.kabul), '03.12.2026');
});
test('ilgisiz dosya anlaşılır hata verir', () => assert.throws(() => R.oku(dosya([['Ürün', 'Fiyat'], ['a', 1]], 'xlsx'), 'a'), e => e.gorulen.includes('Fiyat')));
test('mahalle yazım farkları birleşir', () => {
  const a = [...Array(10).fill('ŞEHİTLER MAH. 1 SK'), 'SEHITLER MH NO 2', 'ŞEHİTLR MAH 3', 'X SİTESİ ŞEHİTLER GÖLCÜK'];
  const z = R.zenginlestir({ gun: 20000, satirlar: a.map((adres, i) => ({ adres, alici: '', barkod: i, kabul: 20000, tarih: null })) });
  assert.deepEqual([...new Set(z.map(s => s.mahalle))], ['Şehitler']);
});
test('karşılaştırma', () => { const k = R.karsilastir([{ barkod: 1 }, { barkod: 2 }], [{ barkod: 2 }, { barkod: 3 }]); assert.deepEqual([k.cikan[0].barkod, k.devam[0].barkod, k.yeni[0].barkod], [1, 2, 3]); });
