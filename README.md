# FocusForge Pro — Deep Work & Study OS

Modern, ticari kalitede üretkenlik, ders çalışma ve yapay zeka destekli odaklanma uygulaması.

## Özellikler
- **Pomodoro & Derin Odak Zamanlayıcısı:** Odak / Kısa Mola / Uzun Mola modları, görev sabitleme, canlı SVG halka, masaüstü bildirimleri ve Zen Tam Ekran Modu (`F`).
- **Ortam Sesleri (Web Audio API):** Harici ses dosyası gerektirmeden sentezlenen Yağmur, Derin Brown, 14Hz Beta Odak ve Sıcak Kafe sesleri.
- **AI Stüdyosu (PDF + Groq AI):** Öğrencinin yüklediği PDF/TXT/MD ders notlarından otomatik **Bilgi Kartı**, **Ders Özeti** ve **Çoktan Seçmeli Quiz** üretimi (Groq API anahtarı yalnızca kullanıcının tarayıcı `localStorage` alanında saklanır; koda gömülmez).
- **Görevler, Bilgi Kartları & Alışkanlıklar:** Öncelikli görev takibi, 3D çevrilebilir kartlar, çalışma defteri ve 7 günlük seri ısı haritası.
- **XP, Seviye & Rozetler:** Odak dakikalarına göre XP/seviye ilerlemesi ve açılabilir başarı rozetleri.
- **4 Tema + Komut Paleti (`Ctrl+K`):** Obsidian, Midnight Indigo, Emerald Forest ve Warm Paper Light.
- **Tam Mobil & Tablet Uyumlu:** Masaüstü, tablet ve telefon ekranlarına uyumlu arayüz.

## Yerel Çalıştırma
```bash
python -m http.server 8000
```
Tarayıcıda `http://localhost:8000` adresini açın.

## Güvenlik Notu
Groq API anahtarları hiçbir zaman kaynak koda yazılmaz; yalnızca kullanıcının kendi tarayıcısında (`localStorage`) tutulur.
