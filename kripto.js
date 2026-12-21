"use strict";
/* Kolon Çatlak İzleme · şifreleme
   PBKDF2-HMAC-SHA256 (600 000 tur, 16 bayt rastgele tuz) -> AES-256-GCM (12 bayt rastgele IV, 128 bit etiket).
   Ek doğrulama verisi (AAD) kanal numarasını bağlar: kilitli metin başka kanal için kullanılamaz.
   Hepsi tarayıcının kendi Web Crypto API'si ile yapılır; dışarıdan kütüphane yok. */
window.Kripto = (() => {
  const SURUM = 2, TUR = 600000, ENC = new TextEncoder(), DEC = new TextDecoder();
  const b64 = a => { let s = ''; new Uint8Array(a).forEach(x => s += String.fromCharCode(x)); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const ad = kanal => ENC.encode('kolon-catlak-izleme|v' + SURUM + '|' + kanal);

  async function turet(sifre, tuz, tur, kullanim) {
    const ham = await crypto.subtle.importKey('raw', ENC.encode(sifre.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: tur, hash: 'SHA-256' },
      ham, { name: 'AES-GCM', length: 256 }, false, [kullanim]);
  }

  async function kilitle(gizli, sifre, kanal) {
    const tuz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await turet(sifre, tuz, TUR, 'encrypt');
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ad(kanal), tagLength: 128 },
      k, ENC.encode(JSON.stringify({ k: gizli, t: Date.now() })));
    return { v: SURUM, alg: 'PBKDF2-SHA256/AES-256-GCM', kanal: Number(kanal), n: TUR, s: b64(tuz), i: b64(iv), c: b64(c) };
  }

  async function ac(z, sifre, kanal) {
    // düşük tur sayısına indirme (downgrade) ve bozuk biçim reddedilir
    if (!z || z.v !== SURUM || !(z.n >= TUR && z.n <= 5e6) || Number(z.kanal) !== Number(kanal)) throw new Error('bicim');
    const tuz = ub64(z.s), iv = ub64(z.i);
    if (tuz.length !== 16 || iv.length !== 12) throw new Error('bicim');
    const k = await turet(sifre, tuz, z.n, 'decrypt');
    const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: ad(kanal), tagLength: 128 }, k, ub64(z.c));
    const o = JSON.parse(DEC.decode(d));
    if (typeof o.k !== 'string' || !/^[A-Z0-9]{16}$/.test(o.k)) throw new Error('bicim');
    return o.k;
  }

  return { kilitle, ac, TUR };
})();
