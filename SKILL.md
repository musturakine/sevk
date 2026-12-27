---
name: sevk
description: '"Teslimsiz Gönderi Listesi" Excel raporlarını (.xls, .xlsx, .csv) okuyup özetler. Kullanıcı bir gönderi, sevk ya da teslimat raporu verdiğinde; bekleyen gönderileri, mahalle dağılımını, eksik adresleri sorduğunda veya iki raporu karşılaştırmak istediğinde kullan.'
---

# Gönderi raporu özeti

Barkod no ve kabul tarihi sütunları olan teslimsiz gönderi raporlarını inceler. Dosyayı elle ayrıştırma; `ozet.js` web uygulamasıyla aynı kodu kullanır, sayılar birbirini tutar.

## Adımlar

1. Bu becerinin dosyalarının bulunduğu klasörde (`rapor.js` ve `ozet.js` orada, `sevk` deposunda kök klasör) çalıştır:

   ```bash
   node ozet.js "<yeni rapor>"
   ```

   Karşılaştırma için önceki raporu ikinci sırada ver:

   ```bash
   node ozet.js "<yeni rapor>" "<önceki rapor>"
   ```

2. Sonucu kullanıcıya sade Türkçe ile, kısa anlat. Sıra: toplam gönderi ve rapor günü, 8 gün ve üzeri bekleyenler (en eskisi dahil), 3 gündür işlem görmeyenler, adresi eksik olanlar, en yoğun üç mahalle, varsa karşılaştırma.
3. "Bulunamayan sütunlar", "atlanan satır" ya da "UYARI" çıktıysa bunu da söyle.
4. Kullanıcı listeyi kendisi incelemek, süzmek veya Excel olarak indirmek isterse `gonderi-raporu.html` dosyasını tarayıcıda açıp raporu içine bırakmasını söyle.

## Sayıların anlamı

- **Bekleme günü:** kabul tarihinden rapor gününe kadar geçen gün. Rapor günü, dosyadaki en son işlem tarihidir; bugünün tarihi değildir.
- **8 gün sınırı** bu uygulamanın seçimidir, resmî bir kural gibi sunma. Değişirse `ozet.js` ve `uygulama.js` içindeki `GEC` birlikte değişmeli.
- **Mahalle** adres metninden tahmin edilir; bazıları belirsiz ya da yanlış olabilir.
- **Listeden çıkan** gönderi için "teslim edildi" deme; rapor bunu kanıtlamaz.

## Kişisel veri

Raporlarda ad, adres ve kısmi TCKN bulunur. Raporu veya içindeki kişisel bilgileri depoya ekleme, yayımlanan bir sayfaya koyma, dış servise gönderme. Kullanıcı istemedikçe ad ve adres yazma, barkod kullan.

## Kod değişirse

`node --test` ile testleri çalıştır, ardından `node paketle.js` ile `gonderi-raporu.html` dosyasını yenile.
