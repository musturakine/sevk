// Raporu komut satırında özetler: node ozet.js yeni.xls [onceki.xls]
// Alıcı adı ve adres yazdırmaz; gönderiler barkodla gösterilir.
const fs = require('fs'), path = require('path'), R = require('./rapor.js');
const GEC = 8; // uygulama.js ile aynı sınır
const [yeni, eski] = process.argv.slice(2);
if (!yeni) { console.error('Kullanım: node ozet.js yeni.xls [onceki.xls]'); process.exit(1); }
const ac = f => { const rapor = R.oku(fs.readFileSync(f), path.basename(f)); return { rapor, liste: R.zenginlestir(rapor) }; };
try {
  const { rapor, liste } = ac(yeni);
  const grup = (ad, f, n = 99) => console.log(`\n${ad}\n` + R.grupla(liste, f).slice(0, n).map(g => `  ${g.ad || '(belirsiz)'}: ${g.n}`).join('\n'));
  const satir = s => `  ${s.barkod}  ${s.yas} gün  ${s.mahalle || '(mahalle belirsiz)'}  ${s.islem}`;
  const gec = liste.filter(s => s.yas >= GEC).sort((a, b) => b.yas - a.yas), eksik = liste.filter(s => s.eksikAdres);
  console.log(`${rapor.baslik}\nRapor günü: ${R.tarihYaz(rapor.gun)}\nToplam gönderi: ${liste.length}`);
  if (rapor.eksik.length) console.log(`Bulunamayan sütunlar: ${rapor.eksik.join(', ')}`);
  if (rapor.atlanan) console.log(`Kabul tarihi okunamadığı için atlanan satır: ${rapor.atlanan}`);
  if (rapor.tekrar) console.log(`Tekrar eden barkod satırı: ${rapor.tekrar}`);
  console.log(`3 gündür işlem görmeyen: ${liste.filter(s => s.durgun >= 3).length}`);
  console.log(`\n${GEC} gün ve üzeri bekleyen: ${gec.length}\n${gec.map(satir).join('\n')}`);
  console.log(`\nAdresi eksik: ${eksik.length}\n${eksik.map(satir).join('\n')}`);
  console.log('\nBekleme günü\n' + [...new Set(liste.map(s => s.yas))].sort((a, b) => a - b).map(y => `  ${y} gün: ${liste.filter(s => s.yas === y).length}`).join('\n'));
  grup('Mahalle (ilk 15)', s => s.mahalle, 15); grup('Son işlem', s => s.islem); grup('Son işlemi yapan sicil', s => s.sicil);
  if (eski) {
    const e = ac(eski), k = R.karsilastir(e.liste, liste);
    if (e.rapor.gun > rapor.gun) console.log('\nUYARI: "önceki" rapor daha yeni tarihli; dosya sırası ters olabilir.');
    console.log(`\nKarşılaştırma (${R.tarihYaz(e.rapor.gun)} -> ${R.tarihYaz(rapor.gun)})\n  Listeden çıkan: ${k.cikan.length}\n  Hâlâ bekleyen: ${k.devam.length}\n  Yeni eklenen: ${k.yeni.length}`);
  }
} catch (e) { console.error(e.message + (e.gorulen?.length ? ` Dosyada görülen: ${e.gorulen.join(', ')}` : '')); process.exit(1); }
