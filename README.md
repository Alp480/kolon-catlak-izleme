# Kolon Çatlak İzleme · Panel

TÜBİTAK 2204-A: *Manyetik Alan ve Hall Etkisi ile Yapısal Çatlak Hareketlerinin Düşük Maliyetli İzlenmesi*

Şifreli canlı izleme paneli: https://alp480.github.io/kolon-catlak-izleme/

## Güvenlik
- Veriler gizli (private) ThingSpeak kanalında durur; okumak için Read API Key gerekir.
- Read API Key bu repoda yalnızca **şifreyle kilitli** hâlde bulunur (`config.js` › `kilit`):
  PBKDF2-HMAC-SHA256 600 000 tur + 16 bayt rastgele tuz → AES-256-GCM (12 bayt IV, kanal numarası AAD olarak bağlı).
- Şifre tarayıcıda kalır, hiçbir sunucuya gönderilmez. Şifreleme tarayıcının Web Crypto API'si ile yapılır; dış kütüphane yoktur.
- Content-Security-Policy yalnızca bu sitenin betiklerine ve `api.thingspeak.com`'a izin verir; çerçeve içinde açılma engellenir.
- Yanlış şifrede giderek uzayan bekleme, 30 dakika işlem yapılmazsa otomatik çıkış, oturum en çok 8 saat.
- Kod herkese açıktır (bilinçli olarak); korunan şey verinin kendisidir. Write API Key hiçbir zaman sitede yoktur, yalnızca cihazdadır.

## Kurulum
1. ThingSpeak › Sharing › *Keep channel view private*.
2. `anahtar.html` sayfasında Read API Key + site şifresi → çıkan kilitli metni `config.js` içindeki `kilit` alanına koy.
