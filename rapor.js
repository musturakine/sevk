// Excel raporunu okuyan ve özetleyen bölüm. Ekrandan bağımsızdır; node ile de çalışır.
(function (root) {
  const XLSX = root.XLSX || require('./vendor/xlsx.full.min.js');

  // Türkçe harf ve büyük/küçük harf farklarını yok sayan karşılaştırma biçimi
  const HARF = { 'Ç': 'C', 'Ğ': 'G', 'İ': 'I', 'Ö': 'O', 'Ş': 'S', 'Ü': 'U', 'Â': 'A', 'Î': 'I', 'Û': 'U' };
  const sade = s => String(s ?? '').normalize('NFC').toLocaleUpperCase('tr')
    .replace(/[ÇĞİÖŞÜÂÎÛ]/g, c => HARF[c]).replace(/\s+/g, ' ').trim();
  const temiz = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

  // Sıra önemli: özel başlıklar ("son işlem tarihi") genel olandan ("son işlem") önce aranır.
  const SUTUN = [
    ['barkod', ['BARKOD NO', 'BARKOD', 'GONDERI NO', 'TAKIP NO']],
    ['merkez', ['MERKEZ AD', 'MERKEZ', 'ISYERI', 'SUBE']],
    ['kabul', ['KABUL TARIHI', 'KABUL TAR']],
    ['tarih', ['SON ISLEM TARIHI', 'ISLEM TARIHI']],
    ['saat', ['SON ISLEM SAATI', 'ISLEM SAATI', 'SAAT']],
    ['sicil', ['SON ISLEM SICIL NO', 'SICIL']],
    ['islem', ['SON ISLEM', 'DURUM']],
    ['alici', ['ALICI ADI', 'ALICI AD', 'ALICI']],
    ['adres', ['ALICI ADRESI', 'ADRES']],
  ];
  const ADI = { barkod: 'Barkod no', merkez: 'Merkez', kabul: 'Kabul tarihi', islem: 'Son işlem', tarih: 'Son işlem tarihi', saat: 'Son işlem saati', sicil: 'Son işlem sicil no', alici: 'Alıcı adı', adres: 'Alıcı adresi' };

  function sutunBul(satir) {
    const h = satir.map(sade), yer = {}, dolu = new Set();
    const koy = (ad, i) => { if (i >= 0 && !(ad in yer)) { yer[ad] = i; dolu.add(i); } };
    for (const [ad, es] of SUTUN) koy(ad, h.findIndex((x, i) => !dolu.has(i) && es.includes(x)));
    for (const [ad, es] of SUTUN) koy(ad, h.findIndex((x, i) => !dolu.has(i) && x.length < 40 && es.some(e => x.includes(e))));
    return yer;
  }

  // Tarihler "gün numarası" olarak tutulur (1970'ten beri), saat dilimi sorunu olmaz.
  function gun(v) {
    if (typeof v === 'number' && v > 20000 && v < 80000) return Math.floor(v) - 25569;
    const s = temiz(v);
    let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/), y, a, g;
    if (m) [, g, a, y] = m; else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) [, y, a, g] = m; else return null;
    const t = new Date(Date.UTC(+y, a - 1, +g));
    return t.getUTCMonth() === a - 1 ? t.getTime() / 864e5 : null;
  }
  const tarihYaz = g => g == null ? '' : new Date(g * 864e5).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  function saat(v) {
    if (typeof v === 'number' && v >= 0 && v < 1) { const d = Math.round(v * 1440); return String(Math.floor(d / 60)).padStart(2, '0') + ':' + String(d % 60).padStart(2, '0'); }
    return (temiz(v).match(/^\d{1,2}:\d{2}/) || [''])[0];
  }

  function kitap(buf) {
    const b = new Uint8Array(buf);
    const ikili = (b[0] === 0xD0 && b[1] === 0xCF) || (b[0] === 0x50 && b[1] === 0x4B) || b[0] === 0x09;
    if (ikili) return XLSX.read(b, { type: 'array' });
    let s; // CSV ya da .xls adıyla kaydedilmiş metin/HTML
    if (b[0] === 0xFF && b[1] === 0xFE) s = new TextDecoder('utf-16le').decode(b);
    else try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('windows-1254').decode(b); }
    return XLSX.read(s, { type: 'string', raw: true });
  }

  function oku(buf, dosya) {
    let wb;
    try { wb = kitap(buf); } catch { throw new Error('Bu dosya açılamadı. Bozuk, şifreli ya da Excel dışı bir dosya olabilir.'); }
    const satirlar = []; let baslik = '', gorulen = [], atlanan = 0; const bulunan = new Set();
    for (const ad of wb.SheetNames) {
      const tablo = XLSX.utils.sheet_to_json(wb.Sheets[ad], { header: 1, raw: true, defval: '' });
      let bi = -1, yer;
      for (let i = 0; i < Math.min(60, tablo.length); i++) {
        const y = sutunBul(tablo[i]);
        if ('barkod' in y && 'kabul' in y) { bi = i; yer = y; break; }
        const d = tablo[i].map(temiz).filter(Boolean);
        if (d.length > gorulen.length) gorulen = d;
      }
      if (bi < 0) continue;
      Object.keys(yer).forEach(k => bulunan.add(k));
      if (!baslik) baslik = tablo.slice(0, bi).flat().map(temiz).find(Boolean) || '';
      for (const r of tablo.slice(bi + 1)) {
        const al = k => k in yer ? r[yer[k]] : '';
        const barkod = temiz(al('barkod'));
        const kabul = gun(al('kabul'));
        if (!barkod) continue;
        if (kabul == null) { if (/\d{6}/.test(barkod)) atlanan++; continue; }
        satirlar.push({ barkod, merkez: temiz(al('merkez')), kabul, islem: temiz(al('islem')), tarih: gun(al('tarih')), saat: saat(al('saat')), sicil: temiz(al('sicil')), alici: temiz(al('alici')), adres: temiz(al('adres')) });
      }
    }
    if (!satirlar.length) {
      const e = new Error('Bu dosyada “Barkod No” ve “Kabul Tarihi” sütunları olan bir liste bulunamadı.');
      e.gorulen = gorulen.slice(0, 15); throw e;
    }
    const tek = new Map(); satirlar.forEach(s => tek.set(s.barkod, s)); // aynı barkod iki kez yazılmışsa sonuncusu
    const liste = [...tek.values()];
    const enSon = liste.reduce((m, s) => Math.max(m, s.tarih ?? s.kabul, s.kabul), 0);
    return { dosya, baslik, gun: enSon, satirlar: liste, tekrar: satirlar.length - liste.length, atlanan, eksik: Object.keys(ADI).filter(k => !bulunan.has(k)).map(k => ADI[k]) };
  }

  // ---- Mahalle: ayrı bir sütun olmadığı için adres metninden çıkarılır ----
  const GENEL = new Map([['MERKEZ', 'Merkez'], ['YALI', 'Yalı'], ['YENI', 'Yeni'], ['KORFEZ', 'Körfez'], ['YUKARI', 'Yukarı']]); // tek başına hangi belde olduğu belli olmayanlar
  const YER_DEGIL = new Set(['GOLCUK', 'KOCAELI', 'TURKIYE', 'CADDESI', 'CAD', 'SOKAK', 'SK']);
  const YOL = '(?! *(?:CADDE|CAD|CD|SOKA|SOK|SK|BULVAR|BULV|BLV|YOLU|SITE|SIT|APT|APART|OKUL|ILKOKUL|LISE))';
  const uzak1 = (a, b) => { // en çok bir harf farkı
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
  };
  const baslikYaz = s => s.toLocaleLowerCase('tr').replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toLocaleUpperCase('tr'));

  function mahalleler(satirlar) {
    const say = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    const tekli = new Map(), ikili = new Map(), yazim = new Map(), belde = new Map(), beldeYazim = new Map();
    const aday = satirlar.map(s => {
      const ham = s.adres.toLocaleUpperCase('tr');
      const m = ham.match(/(?:([A-ZÇĞİÖŞÜÂ]{3,}) +)?([A-ZÇĞİÖŞÜÂ]{3,})[ .,]*(?<![A-ZÇĞİÖŞÜÂ])(?:MAHALLES[İI]|MAHALLE|MAH|MH)(?![A-ZÇĞİÖŞÜ])/);
      if (!m) return null;
      const w1 = m[1] && !YER_DEGIL.has(sade(m[1])) ? m[1] : '', a = sade(w1), b = sade(m[2]);
      say(tekli, b);
      if (a) say(ikili, a + ' ' + b);
      if (a && !GENEL.has(a) && GENEL.has(b)) { say(belde, a); if (!beldeYazim.has(a)) beldeYazim.set(a, new Map()); say(beldeYazim.get(a), w1); }
      return { a, b, h1: w1, h2: m[2] };
    });
    const beldeler = [...belde].filter(([k, n]) => n >= 2 && ![...belde.keys()].some(x => x !== k && x.endsWith(k))).map(([k]) => k);
    const ham = satirlar.map((s, i) => {
      const c = aday[i]; if (!c) return null;
      let ad = c.b, yaz = c.h2;
      const cift = c.a && c.a !== c.b && (GENEL.has(c.b) ? beldeler.includes(c.a) : ikili.get(c.a + ' ' + c.b) >= 2 && ikili.get(c.a + ' ' + c.b) * 2 > tekli.get(c.b));
      if (cift) { ad = c.a + ' ' + c.b; yaz = c.h1 + ' ' + c.h2; }
      else if (GENEL.has(c.b)) {
        const adr = sade(s.adres), bl = beldeler.find(x => new RegExp('(?<![A-Z])' + x + '(?![A-Z])' + YOL).test(adr));
        if (bl) { ad = bl + ' ' + c.b; yaz = ''; }
      }
      const k = ad.replace(/ /g, '');
      if (yaz) { if (!yazim.has(k)) yazim.set(k, new Map()); say(yazim.get(k), yaz); }
      return k;
    });
    const adet = new Map(); ham.forEach(k => k && say(adet, k));
    const sirali = [...adet].sort((x, y) => y[1] - x[1]);
    // Yazım hataları: az geçen ad, çok geçen bir addan tek harf farklıysa ona sayılır
    const duzelt = k => { const n = adet.get(k); if (n > 5 || k.length < 5) return k; const y = sirali.find(([x, c]) => c >= n * 5 && uzak1(k, x)); return y ? y[0] : k; };
    const bilinen = sirali.filter(([k, n]) => n >= 5 && !GENEL.has(k) && k.length > 4).map(([k]) => k);
    const goster = k => {
if (GENEL.has(k)) return GENEL.get(k);
      const g = [...GENEL.keys()].find(x => k.endsWith(x) && beldeler.includes(k.slice(0, -x.length)));
      if (g) return goster(k.slice(0, -g.length)) + ' ' + GENEL.get(g);
      const f = beldeYazim.get(k) || yazim.get(k); if (!f) return baslikYaz(k);
      const puan = s => (s.match(/[ÇĞİÖŞÜ]/g) || []).length; // Türkçe harfleri doğru yazılmış olan tercih edilir
      return baslikYaz([...f].sort((x, y) => (y[1] >= 2) - (x[1] >= 2) || puan(y[0]) - puan(x[0]) || y[1] - x[1])[0][0]);
    };
    return satirlar.map((s, i) => {
      let k = ham[i] && duzelt(ham[i]);
      if (!k) { // "mah." yazılmamış: bilinen bir mahalle adı geçiyor mu?
        const adr = sade(s.adres);
        k = bilinen.find(x => new RegExp('(?<![A-Z])' + [...x].join(' ?') + '(?![A-Z])' + YOL).test(adr));
      }
      return k ? goster(k) : '';
    });
  }

  const aliciAd = s => temiz(s.replace(/\(TCKN:.*$/i, ''));
  function zenginlestir(rapor) {
    const mah = mahalleler(rapor.satirlar);
    return rapor.satirlar.map((s, i) => ({
      ...s, mahalle: mah[i], ad: aliciAd(s.alici),
      kisi: s.alici.includes('*** ') || /\w\*{2,}/.test(aliciAd(s.alici)) ? '' : sade(aliciAd(s.alici)),
      yas: Math.max(0, rapor.gun - s.kabul), durgun: s.tarih == null ? null : Math.max(0, rapor.gun - s.tarih),
      eksikAdres: s.adres.replace(/[^\p{L}\d]/gu, '').length < 15,
    }));
  }
  function grupla(liste, f) {
    const m = new Map();
    for (const s of liste) { const k = f(s); if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
    return [...m].map(([ad, l]) => ({ ad, liste: l, n: l.length })).sort((a, b) => b.n - a.n || String(a.ad).localeCompare(b.ad, 'tr'));
  }
  function karsilastir(eski, yeni) {
    const e = new Set(eski.map(s => s.barkod)), y = new Set(yeni.map(s => s.barkod));
    return { yeni: yeni.filter(s => !e.has(s.barkod)), devam: yeni.filter(s => e.has(s.barkod)), cikan: eski.filter(s => !y.has(s.barkod)) };
  }
  function excel(liste) {
    const bas = ['Sıra', 'Barkod no', 'Alıcı', 'Mahalle', 'Adres', 'Kabul tarihi', 'Bekleme (gün)', 'Son işlem', 'Son işlem tarihi', 'Saat', 'Sicil no', 'Merkez'];
    const ws = XLSX.utils.aoa_to_sheet([bas, ...liste.map((s, i) => [i + 1, s.barkod, s.alici, s.mahalle, s.adres, tarihYaz(s.kabul), s.yas, s.islem, tarihYaz(s.tarih), s.saat, s.sicil, s.merkez])]);
    ws['!cols'] = [6, 16, 30, 20, 70, 12, 13, 30, 15, 7, 9, 16].map(wch => ({ wch }));
    ws['!autofilter'] = { ref: ws['!ref'] };
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Liste');
    return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  }
  const api = { oku, zenginlestir, grupla, karsilastir, excel, sade, gun, tarihYaz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rapor = api;
})(typeof window !== 'undefined' ? window : globalThis);
