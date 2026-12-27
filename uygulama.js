{
  const $ = i => document.getElementById(i), R = window.Rapor;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const say = n => n.toLocaleString('tr-TR'), trh = R.tarihYaz;
  const GEC = 8, SAYFA = 50; // GEC: kaç günden sonra "çok bekleyen" sayılır
  const SEKMELER = ['ozet', 'liste', 'karsilastir', 'raporlar'];
  const bosSuzgec = () => ({ ara: '', gun: '', mah: null, islem: null, sicil: null, kisi: null, durgun: 0, eksik: false, kars: '' });

  let raporlar = [], aktif = null, satirlar = [], eskiId = null, fark = null, sekme = 'ozet';
  let suz = bosSuzgec(), sira = { k: 'yas', y: -1 }, sayfa = 0;

  // ---- Tarayıcıda saklama (IndexedDB). Çalışmazsa uygulama yalnızca o oturum için çalışır. ----
  const vt = new Promise(coz => {
    try {
      const q = indexedDB.open('gonderi-raporu', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('rapor', { keyPath: 'id' });
      q.onsuccess = () => coz(q.result); q.onerror = () => coz(null);
    } catch { coz(null); }
  });
  const depo = async (yap, mod = 'readwrite') => {
    const d = await vt; if (!d) return null;
    return new Promise(coz => { try { const t = d.transaction('rapor', mod), q = yap(t.objectStore('rapor')); t.oncomplete = () => coz(q.result ?? true); t.onerror = t.onabort = () => coz(null); } catch { coz(null); } });
  };
  const sirala = () => raporlar.sort((a, b) => b.gun - a.gun || b.yuklenme - a.yuklenme);
  const kimlik = r => { let h = 5381; for (const s of r.satirlar) for (const c of s.barkod + s.islem + s.tarih + s.saat) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return r.gun + '-' + r.satirlar.length + '-' + h; };

  function uyar(html) { $('uyari').innerHTML = html; $('uyari').hidden = !html; }

  async function yukle(dosyalar) {
    uyar(''); const hata = [], bilgi = []; let son = null;
    for (const f of dosyalar) {
      try {
        const r = R.oku(await f.arrayBuffer(), f.name);
        r.id = kimlik(r); r.yuklenme = Date.now();
        raporlar = raporlar.filter(x => x.id !== r.id); raporlar.push(r);
        if (!son || r.gun >= son.gun) son = r;
        if (!await depo(s => s.put(r))) bilgi.push('Rapor bu tarayıcıda saklanamadı; sayfayı kapatınca yeniden yüklemeniz gerekir.');
        if (r.eksik.length) bilgi.push(`${esc(f.name)}: şu sütunlar bulunamadı: ${esc(r.eksik.join(', '))}. Bunlara bağlı bölümler boş kalır.`);
        if (r.atlanan) bilgi.push(`${esc(f.name)}: kabul tarihi okunamayan ${say(r.atlanan)} satır listeye alınmadı.`);
        if (r.tekrar) bilgi.push(`${esc(f.name)}: ${say(r.tekrar)} satır aynı barkodla tekrar ettiği için bir kez sayıldı.`);
      } catch (e) { hata.push(`<b>${esc(f.name)}</b>: ${esc(e.message)}` + (e.gorulen?.length ? ` Dosyada görülen: ${esc(e.gorulen.join(', '))}.` : '')); }
    }
    sirala();
    if (son) { ac(son.id); git('ozet'); }
    if (hata.length || bilgi.length) uyar([...hata, ...new Set(bilgi)].join('<br>'));
  }

  function ac(id) {
    aktif = raporlar.find(r => r.id === id) || null;
    satirlar = aktif ? R.zenginlestir(aktif) : [];
    eskiId = aktif ? raporlar.find(r => r.id !== id && r.gun <= aktif.gun)?.id ?? null : null;
    farkHesapla(); suz = bosSuzgec(); sayfa = 0; ciz();
  }
  function farkHesapla() {
    const e = raporlar.find(r => r.id === eskiId);
    fark = e && aktif ? { eski: e, ...R.karsilastir(R.zenginlestir(e), satirlar) } : null;
  }

  function git(s) { sekme = s; if (location.hash !== '#' + s) try { history.replaceState(null, '', '#' + s); } catch {} ciz(); }
  function listele(f) { suz = { ...bosSuzgec(), ...f }; sayfa = 0; git('liste'); scrollTo(0, 0); }

  // Bekleme süzgeci "en az-en çok" biçiminde: "8-" = 8 ve üzeri, "3-3" = tam 3 gün
  const gunYazi = v => { const [a, b] = v.split('-'); return !b ? `${a} gün ve üzeri` : a === b ? `${a} gün` : `${a}–${b} gün`; };
  const gunUyar = (v, y) => { if (!v) return true; const [a, b] = v.split('-'); return y >= +a && (!b || y <= +b); };

  function suzulmus() {
    const kaynak = suz.kars && fark ? fark[suz.kars] : satirlar, q = R.sade(suz.ara).split(' ').filter(Boolean);
    const l = kaynak.filter(s => gunUyar(suz.gun, s.yas) && (suz.mah == null || s.mahalle === suz.mah) && (suz.islem == null || s.islem === suz.islem)
      && (suz.sicil == null || s.sicil === suz.sicil) && (!suz.kisi || s.kisi === suz.kisi) && (!suz.durgun || s.durgun >= suz.durgun) && (!suz.eksik || s.eksikAdres)
      && (!q.length || (t => q.every(k => t.includes(k)))(R.sade(s.barkod + ' ' + s.alici + ' ' + s.adres + ' ' + s.mahalle))));
    const { k, y } = sira;
    return l.sort((a, b) => y * (typeof a[k] === 'number' || typeof b[k] === 'number' ? (a[k] ?? -1) - (b[k] ?? -1) : String(a[k]).localeCompare(String(b[k]), 'tr')) || b.yas - a.yas);
  }

  // Tıklanınca listeyi süzen çubuk satırları
  const eylemler = [];
  const eylem = f => eylemler.push(f) - 1;
  const cubuk = (g, f, ad = x => x.ad) => { const m = Math.max(...g.map(x => x.n), 1); return `<div class="grup">${g.map(x => `<button class="sat" data-e="${eylem(f(x))}" title="Listede göster"><span>${esc(ad(x))}</span><i style="width:${x.n / m * 100}%"></i><b>${say(x.n)}</b></button>`).join('')}</div>`; };

  let tumMahalle = false;
  function cizOzet() {
    const gunler = Array.from({ length: GEC }, (_, i) => ({ v: `${i}-${i}`, ad: String(i), n: 0 })); gunler.push({ v: GEC + '-', ad: GEC + '+', n: 0, g: 1 });
    satirlar.forEach(s => gunler[Math.min(s.yas, GEC)].n++);
    if (!gunler[0].n) gunler.shift();
    const mx = Math.max(...gunler.map(g => g.n), 1);
    const durgun = satirlar.filter(s => s.durgun >= 3).length, eksik = satirlar.filter(s => s.eksikAdres).length;
    const enEski = satirlar.reduce((a, b) => b.yas > a.yas ? b : a);
    const mah = R.grupla(satirlar, s => s.mahalle), belli = mah.filter(x => x.ad), belirsiz = mah.find(x => !x.ad);
    const kisi = R.grupla(satirlar.filter(s => s.kisi), s => s.kisi).filter(x => x.n > 1);
    const kisiGonderi = kisi.reduce((t, x) => t + x.n, 0);
    const kutu = (n, b, a, f) => `<button data-e="${eylem(f)}"><span>${b}<small>${a}</small></span><b>${say(n)}</b></button>`;
    const grup = (alan, anahtar) => cubuk(R.grupla(satirlar, s => s[alan]).slice(0, 12), x => ({ [anahtar]: x.ad }), x => x.ad || 'Belirtilmemiş');
    $('ozet').innerHTML = `
     <div class="ozet"><div><h2>Gönderiler kaç gündür bekliyor?</h2><p class="not">Kabul tarihinden ${trh(aktif.gun)} gününe kadar. Alttaki sayılar gündür; bir sütuna tıklayınca o gönderiler listelenir.</p>
      <div class="sut">${gunler.map(g => `<button class="${g.g ? 'gec' : ''}" data-e="${eylem({ gun: g.v })}" aria-label="${gunYazi(g.v)}: ${g.n} gönderi" title="${gunYazi(g.v)}: ${say(g.n)} gönderi"><b>${say(g.n)}</b><i style="height:${g.n / mx * 86}%"></i></button>`).join('')}</div>
      <div class="eks">${gunler.map(g => `<span>${g.ad}</span>`).join('')}</div></div>
     <div class="kutu"><h2>Önce bunlara bakın</h2>
      ${kutu(gunler.at(-1).n, `${GEC} gün ve üzeri bekleyen`, `En eskisi ${enEski.yas} gün önce kabul edilmiş`, { gun: GEC + '-' })}
      ${kutu(durgun, '3 gündür işlem görmeyen', 'Son işlemi 3 gün veya daha eski', { durgun: 3 })}
      ${kutu(eksik, 'Adresi eksik', 'Adres boş ya da çok kısa', { eksik: true })}
      ${fark ? kutu(fark.yeni.length, 'Listeye yeni eklenen', `${trh(fark.eski.gun)} raporuna göre`, { kars: 'yeni' }) : ''}</div></div>
     <div class="iki"><div><h2>Mahallelere göre</h2><p class="not">Mahalle, adres metninden bulunur; yazım farkları birleştirilir.${belirsiz ? ` ${say(belirsiz.n)} adreste mahalle bulunamadı.` : ''}</p>
      ${cubuk([...(tumMahalle ? belli : belli.slice(0, 12)), ...(tumMahalle && belirsiz ? [belirsiz] : [])], x => ({ mah: x.ad }), x => x.ad || 'Mahalle bulunamadı')}
      ${mah.length > 12 ? `<button class="link" id="tumu">${tumMahalle ? 'İlk 12 mahalleyi göster' : `Tümünü göster (${mah.length})`}</button>` : ''}</div>
     <div><h2>Aynı alıcıya birden çok gönderi</h2><p class="not">${kisi.length ? `${say(kisi.length)} ad altında ${say(kisiGonderi)} gönderi var. Ad benzerliğine göredir, adresi kontrol edin.` : 'Bu raporda yok.'}</p>
      ${cubuk(kisi.slice(0, 12), x => ({ kisi: x.ad }), x => x.liste[0].ad)}</div>
     <div><h2>Son işleme göre</h2>${grup('islem', 'islem')}</div>
     <div><h2>Son işlemi yapan sicile göre</h2>${grup('sicil', 'sicil')}</div></div>`;
    if ($('tumu')) $('tumu').onclick = () => { tumMahalle = !tumMahalle; ciz(); };
  }

  const KOLON = [['barkod', 'Barkod'], ['alici', 'Alıcı ve adres'], ['mahalle', 'Mahalle'], ['yas', 'Bekleme'], ['islem', 'Son işlem'], ['sicil', 'Sicil']];
  const KARS = { yeni: 'Yeni eklenenler', devam: 'Hâlâ bekleyenler', cikan: 'Listeden çıkanlar' };
  function secenek(id, l, v, hepsi, bos) {
    const d = v == null ? '' : '=' + v, n = l.some(x => x.ad === v) || v == null ? l : [{ ad: v, n: 0 }, ...l];
    $(id).innerHTML = `<option value="">${hepsi}</option>` + n.map(x => `<option value="=${esc(x.ad)}">${esc(x.ad || bos)} (${say(x.n)})</option>`).join(''); $(id).value = d;
  }
  function cizListe() {
    const g = f => R.grupla(satirlar, f).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    secenek('f-mah', g(s => s.mahalle), suz.mah, 'Tüm mahalleler', 'Mahalle bulunamadı');
    secenek('f-islem', g(s => s.islem), suz.islem, 'Tüm işlemler', 'Belirtilmemiş'); secenek('f-sicil', g(s => s.sicil), suz.sicil, 'Tüm siciller', 'Belirtilmemiş');
    const gs = ['0-1', '2-3', '4-7', '3-', '5-', '8-']; if (suz.gun && !gs.includes(suz.gun)) gs.unshift(suz.gun);
    $('f-gun').innerHTML = '<option value="">Tüm günler</option>' + gs.map(v => `<option value="${v}">${gunYazi(v)}</option>`).join(''); $('f-gun').value = suz.gun;
    if ($('ara').value !== suz.ara) $('ara').value = suz.ara;
    const cip = [suz.kars && ['kars', KARS[suz.kars]], suz.kisi && ['kisi', satirlar.find(s => s.kisi === suz.kisi)?.ad || suz.kisi], suz.durgun && ['durgun', `${suz.durgun} gündür işlem görmeyen`], suz.eksik && ['eksik', 'Adresi eksik']].filter(Boolean);
    $('cipler').innerHTML = cip.map(([k, a]) => `<button class="cip" data-kaldir="${k}" aria-label="${esc(a)} süzgecini kaldır">${esc(a)} ×</button>`).join(' ');
    $('temizle').hidden = JSON.stringify(suz) === JSON.stringify(bosSuzgec());
    cizTablo();
  }
  let yazdiriliyor = false;
  function cizTablo() {
    const l = suzulmus(), son = Math.max(0, Math.ceil(l.length / SAYFA) - 1); sayfa = Math.min(sayfa, son);
    $('adet').textContent = `${say(l.length)} gönderi`; $('indir').disabled = !l.length;
    document.querySelector('#tablo thead tr').innerHTML = KOLON.map(([k, a]) => `<th aria-sort="${sira.k === k ? (sira.y > 0 ? 'ascending' : 'descending') : 'none'}"><button data-sira="${k}">${a}${sira.k === k ? (sira.y > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('');
    document.querySelector('#tablo tbody').innerHTML = (yazdiriliyor ? l : l.slice(sayfa * SAYFA, (sayfa + 1) * SAYFA)).map(s => `<tr><td>${esc(s.barkod)}</td><td class="ad"><b>${esc(s.alici)}</b><small>${esc(s.adres) || 'Adres yok'}</small></td><td data-l="Mahalle">${esc(s.mahalle) || '–'}</td><td data-l="Bekleme"><span class="gun ${s.yas >= GEC ? 'g' : ''}">${s.yas} gün</span><small>Kabul ${trh(s.kabul)}</small></td><td data-l="Son işlem">${esc(s.islem)}<small>${trh(s.tarih)} ${esc(s.saat)}</small></td><td data-l="Sicil">${esc(s.sicil)}</td></tr>`).join('') || `<tr><td colspan="6">Bu süzgeçlere uyan gönderi yok.</td></tr>`;
    $('sayfa').innerHTML = son && !yazdiriliyor ? `<button data-git="-1" ${sayfa ? '' : 'disabled'}>Önceki</button><span>${sayfa + 1} / ${son + 1}</span><button data-git="1" ${sayfa < son ? '' : 'disabled'}>Sonraki</button>` : '';
  }

  const raporAd = r => `${trh(r.gun)} – ${say(r.satirlar.length)} gönderi – ${r.dosya}`;
  function cizKars() {
    const d = $('karsilastir');
    if (raporlar.length < 2) { d.innerHTML = '<h2>Karşılaştırmak için ikinci bir rapor yükleyin</h2><p class="not">Yeni raporu yüklediğinizde hangi gönderilerin listeden çıktığını, hangilerinin hâlâ beklediğini burada görürsünüz.</p>'; return; }
    const sec = (id, ad, v, dis) => `<label for="${id}">${ad}<select id="${id}">${raporlar.filter(r => r.id !== dis).map(r => `<option value="${esc(r.id)}" ${r.id === v ? 'selected' : ''}>${esc(raporAd(r))}</option>`).join('')}</select></label>`;
    if (!fark) { eskiId = raporlar.find(r => r.id !== aktif.id).id; farkHesapla(); }
    const k = (a, m) => `<button data-e="${eylem({ kars: a })}"><b>${say(fark[a].length)}</b>${KARS[a]}<small class="not" style="display:block">${m}</small></button>`;
    const g = R.grupla(fark.devam, s => s.mahalle || 'Mahalle bulunamadı').slice(0, 12);
    d.innerHTML = `<div class="sec">${sec('k-eski', 'Önceki rapor', eskiId, aktif.id)}${sec('k-yeni', 'Yeni rapor', aktif.id)}</div>
     <div class="uc">${k('cikan', 'Öncekinde vardı, yenisinde yok')}${k('devam', 'İki raporda da var')}${k('yeni', 'Yalnızca yeni raporda var')}</div>
     <p class="not">Listeden çıkan gönderi büyük olasılıkla teslim edilmiş ya da başka yere gönderilmiştir; kesin sonucu rapor söylemez.</p>
     ${g.length ? `<div style="margin-top:36px"><h2>Hâlâ bekleyenler, mahalleye göre</h2>${cubuk(g, x => ({ kars: 'devam', mah: x.ad === 'Mahalle bulunamadı' ? '' : x.ad }))}</div>` : ''}`;
    $('k-eski').onchange = e => { eskiId = e.target.value; farkHesapla(); ciz(); };
    $('k-yeni').onchange = e => { ac(e.target.value); };
  }
  function cizRaporlar() {
    $('raporlar').innerHTML = `<h2>Yüklediğiniz raporlar</h2><p class="not">Raporlar yalnızca bu tarayıcıda saklanır. İçlerinde ad ve adres bulunduğu için ortak bilgisayarda işiniz bitince silin.</p>
     <div style="margin:16px 0">${raporlar.map(r => `<div class="kayit"><button data-ac="${esc(r.id)}"><b>${trh(r.gun)}</b>${r === aktif ? ' (açık)' : ''}<br><span class="not">${esc(r.dosya)}, ${say(r.satirlar.length)} gönderi</span></button><button data-sil="${esc(r.id)}">Sil</button></div>`).join('')}</div>
     <button id="hepsi">Tüm raporları sil</button>`;
    let emin = false;
    $('hepsi').onclick = async e => { if (!emin) { emin = true; e.target.textContent = 'Emin misiniz? Silmek için tekrar basın'; return; } raporlar = []; if (!await depo(s => s.clear())) uyar('Kayıtlar silinemedi. Tarayıcı ayarlarından site verilerini temizleyin.'); ac(null); };
  }

  function ciz() {
    const var_ = !!aktif; eylemler.length = 0;
    $('bos').hidden = var_; $('sekme').hidden = $('yukle').hidden = !var_;
    SEKMELER.forEach(s => $(s).hidden = !var_ || s !== sekme);
    document.querySelectorAll('#sekme button').forEach(b => b.setAttribute('aria-selected', b.dataset.s === sekme));
    if (!var_) { $('baslik').textContent = 'Gönderi raporu'; $('alt').textContent = 'Excel dosyanızı yükleyin, gerisini uygulama yapsın.'; return; }
    const m = R.grupla(satirlar, s => s.merkez).filter(x => x.ad);
    $('baslik').textContent = `${say(satirlar.length)} gönderi teslim bekliyor`;
    $('alt').textContent = [m.length === 1 ? m[0].ad : m.length ? `${m.length} merkez` : '', `${trh(aktif.gun)} raporu`, aktif.dosya].filter(Boolean).join(', ');
    ({ ozet: cizOzet, liste: cizListe, karsilastir: cizKars, raporlar: cizRaporlar })[sekme]();
  }

  // ---- Olaylar ----
  $('sec').onclick = $('yukle').onclick = () => $('dosya').click();
  $('dosya').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await yukle(f); };
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('surukle'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('surukle'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('surukle'); const f = [...e.dataTransfer.files]; if (f.length) yukle(f); });
  $('sekme').onclick = e => { const s = e.target.dataset.s; if (s) git(s); };
  addEventListener('hashchange', () => { const s = location.hash.slice(1); if (SEKMELER.includes(s)) { sekme = s; ciz(); } });
  document.querySelector('main').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.e) listele(eylemler[d.e]);
    else if (d.kaldir) { suz[d.kaldir] = bosSuzgec()[d.kaldir]; sayfa = 0; cizListe(); }
    else if (d.sira) { sira = { k: d.sira, y: sira.k === d.sira ? -sira.y : d.sira === 'yas' ? -1 : 1 }; sayfa = 0; cizTablo(); }
    else if (d.git) { sayfa += +d.git; cizTablo(); $('liste').scrollIntoView(); }
    else if (d.ac) { ac(d.ac); git('ozet'); }
    else if (d.sil) { raporlar = raporlar.filter(r => r.id !== d.sil); if (!await depo(s => s.delete(d.sil))) uyar('Rapor kalıcı olarak silinemedi.'); if (aktif.id === d.sil) ac(raporlar[0]?.id); else { if (eskiId === d.sil) { eskiId = null; } farkHesapla(); ciz(); } }
  });
  $('ara').oninput = e => { suz.ara = e.target.value; sayfa = 0; cizListe(); };
  $('f-gun').onchange = e => { suz.gun = e.target.value; sayfa = 0; cizListe(); };
  for (const k of ['mah', 'islem', 'sicil']) $('f-' + k).onchange = e => { suz[k] = e.target.value ? e.target.value.slice(1) : null; sayfa = 0; cizListe(); };
  $('temizle').onclick = () => { suz = bosSuzgec(); sayfa = 0; cizListe(); };

  // İndirme ve yazdırma: claude.ai içinde sayfa kısıtlıdır, orada onun indirme yolu kullanılır.
  const yayin = !!window.claude?.use; let indirici = null;
  if (yayin) window.claude.use('downloads').then(d => { indirici = d; $('indir').hidden = !d; }).catch(() => {});
  else $('indir').hidden = $('yazdir').hidden = false;
  $('indir').onclick = async () => {
    const data = new Blob([R.excel(suzulmus())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename = `gonderi-listesi-${trh(aktif.gun).replace(/\./g, '-')}.xlsx`;
    if (indirici) { try { await indirici.save({ filename, data }); } catch { uyar('Dosya indirilmedi.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  };
  $('yazdir').onclick = () => { yazdiriliyor = true; cizTablo(); print(); yazdiriliyor = false; cizTablo(); };

  (async () => {
    if (SEKMELER.includes(location.hash.slice(1))) sekme = location.hash.slice(1);
    const k = await depo(s => s.getAll(), 'readonly');
    if (Array.isArray(k) && k.length && !aktif) { raporlar = k; sirala(); ac(raporlar[0].id); }
  })();
}
