"use strict";
if (window.top !== window.self) document.documentElement.innerHTML = '';
const $ = i => document.getElementById(i);
const KANAL = 3626359;
const ZAYIF = ['sifre', 'şifre', 'password', 'parola', '123456', 'qwerty', 'kolon', 'catlak', 'çatlak', 'tubitak', 'tübitak', 'izmir', 'bornova', 'thingspeak', 'admin'];

function puan(p) {
  if (!p) return 0;
  let havuz = 0;
  if (/[a-zçğıöşü]/.test(p)) havuz += 32;
  if (/[A-ZÇĞİÖŞÜ]/.test(p)) havuz += 32;
  if (/[0-9]/.test(p)) havuz += 10;
  if (/[^A-Za-z0-9çğıöşüÇĞİÖŞÜ]/.test(p)) havuz += 33;
  let bit = p.length * Math.log2(Math.max(havuz, 2));
  if (/(.)\1\1/.test(p)) bit -= 10;                       // aaa gibi tekrarlar
  if (ZAYIF.some(z => p.toLocaleLowerCase('tr').includes(z))) bit -= 25;
  return Math.max(0, bit);
}
$('p1').oninput = () => {
  const b = puan($('p1').value), y = Math.min(100, b / 80 * 100);
  $('gb').style.width = y + '%';
  $('gb').style.background = b < 50 ? 'var(--warn)' : b < 65 ? '#d97706' : 'var(--ok)';
  $('gy').textContent = !$('p1').value ? 'En az 12 karakter.' : b < 50 ? 'Zayıf' : b < 65 ? 'Orta (kabul, ama daha uzunu daha iyi)' : 'Güçlü';
};
$('b').onclick = async () => {
  const k = $('key').value.trim().toUpperCase(), p = $('p1').value, m = $('m');
  if (!/^[A-Z0-9]{16}$/.test(k)) { m.textContent = 'Read API Key 16 karakter olmalı (harf ve rakam).'; return; }
  if (p.length < 12) { m.textContent = 'Şifre en az 12 karakter olsun.'; return; }
  if (puan(p) < 50) { m.textContent = 'Şifre çok tahmin edilebilir. Daha uzun ya da karışık bir şifre seç.'; return; }
  if (p !== $('p2').value) { m.textContent = 'Şifreler aynı değil.'; return; }
  $('b').disabled = true; m.textContent = 'Kilitleniyor (birkaç saniye sürebilir)…';
  try {
    const z = await Kripto.kilitle(k, p, KANAL);
    const geri = await Kripto.ac(z, p, KANAL);          // kendini sınama
    if (geri !== k) throw new Error('sınama');
    $('out').value = JSON.stringify(z);
    $('key').value = ''; $('p1').value = ''; $('p2').value = ''; $('p1').oninput();
    m.textContent = 'Hazır ve sınandı. Aşağıdaki metni kopyala.';
  } catch (e) { m.textContent = 'Hata: ' + e.message; }
  $('b').disabled = false;
};
