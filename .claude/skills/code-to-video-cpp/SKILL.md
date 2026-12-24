# Code to Video (C++)

**Kategori:** Video Üretimi, 3D Stil  
**Dil:** Python 3.9+  
**Repository:** github.com/petergpt/com-3d-styles

## Açıklama

C++ kullanarak 3D tarzlar ve film efektleri ile video oluşturmak için kapsamlı bir sistem. 630 numaralı stilden veya özel film projelerinden seçerek sinematik videolar üretir.

## Temel Kullanım

### 1. Stil Seçme

Görsel bir stil bulmak için:

```bash
python3 styles.py show 503              # Stil numarasıyla ara
python3 styles.py find "rain soaked"    # Açıklama ile ara
python3 styles.py code 503              # Seçilen stilin kodunu göster
```

### 2. Stil Çıkarma

Seçilen stili çalışmaya başlamadan önce çıkart:

```bash
python3 styles.py extract 503 ./study-503
```

### 3. Film Yapma

Tekniği kullanıcının hikayesine uyarla:
- En zor anı hareket halinde test et
- Render ve gözden geçir
- MP4 ve kaynak dosyasını teslim et

## Mevcut Filmler

### Sora in C++
```bash
cd films/sora-in-cpp
python3 tools/film.py --list
python3 tools/film.py train --frame 70
```

### Night Shift
```bash
cd films/night-shift
python3 tools/studio.py --list
python3 tools/studio.py 08 --list
python3 tools/studio.py 08 --preview 07
```

### Twelve Steps from the Sea
```bash
cd films/twelve-steps-from-the-sea
python3 tools/preview.py --list
```

### Parkour
```bash
cd films/parkour
python3 tools/print.py --list
```

## İş Akışı

1. **Stil Seç** - Numarası, adı veya açıklamasıyla
2. **Kod İncele** - `styles.py code` ile ilgili fonksiyonları bul
3. **Çıkar ve Adapte Et** - Kullanıcının hikayesine göre düzenle
4. **Test Et** - En zor anı hareket halinde test et
5. **Render Et** - Final MP4'ü üret
6. **Teslim Et** - MP4 ve kaynak dosyası

## Dikkat Edilecekler

- Katalog ve viewer'ı git'ten uzak tut
- Referans, karşılaştırma ve oluşturulan medyaları git'ten uzak tut
- Orijinal shot ID'lerini koru (başındaki sıfırlar dahil)
- Shared `common` ve `tools` klasörlerini film klasörleri yanında tut

## Referanslar

- [Film Index](films/README.md)
- [Repository Maintenance](docs/maintainers.md)
