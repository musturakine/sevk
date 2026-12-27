# Gönderi raporu

"Teslimsiz Gönderi Listesi" Excel raporunu okuyup anlaşılır bir panoya çeviren uygulama.

**Kullanım:** `gonderi-raporu.html` dosyasını indirip çift tıklayın, Excel dosyasını (.xls, .xlsx, .csv) içine bırakın. İnternet ve kurulum gerekmez; veriler tarayıcıdan çıkmaz.

## Geliştirme

- `rapor.js`: Excel okuma, mahalle bulma, karşılaştırma
- `uygulama.js`, `index.html`: ekran
- `ozet.js`: raporu komut satırında özetler
- `SKILL.md`: Claude için kullanım talimatı
- `vendor/`: SheetJS 0.18.5 (Apache-2.0)
- `node --test`: testler
- `node paketle.js`: tek dosyalık `gonderi-raporu.html` üretir (kod değişince yeniden çalıştırın)

Gerçek raporlar kişisel veri içerir; depoya eklemeyin (`.gitignore` Excel dosyalarını dışlar).
