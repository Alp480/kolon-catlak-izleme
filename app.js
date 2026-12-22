"use strict";
// Başka bir sitenin bu sayfayı çerçeve içinde göstermesini engelle (clickjacking)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('çerçeve'); }

const $ = i => document.getElementById(i);
const C = window.KOLON_AYAR || {};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = [
  { id: 'w', ad: 'Açıklık', b: 'µm', d: 1, c: 'var(--acc)' },
  { id: 'T2', ad: 'Köprü modeli sıcaklığı', b: '°C', d: 2, c: 'var(--acc2)' },
  { id: 'T', ad: 'Cihaz sıcaklığı', b: '°C', d: 2, c: 'var(--c3)' },
  { id: 'Va', ad: 'Ana 49E', b: 'mV', d: 1, c: 'var(--c6)' },
  { id: 'Vr', ad: 'Referans 49E', b: 'mV', d: 1, c: 'var(--c5)' },
  { id: 'h', ad: 'Isıtıcı', b: '%', d: 0, c: 'var(--c4)' },
  { id: 'dis', ad: 'Dış alan', b: 's', d: 0, c: 'var(--warn)' }];
const ARALIK = [[1, '1 saat'], [6, '6 saat'], [24, '24 saat'], [168, '7 gün'], [720, '30 gün']];
const BOSTA_DK = 30, OTURUM_SA = 8;
let KEY = null, saat = 24, veri = [], v7 = [], sekme = 'genel', zam = null, sonIs = Date.now();
let secili;
try { secili = new Set(JSON.parse(localStorage.getItem('kSeri') || '["w","T2"]').filter(x => S.some(s => s.id === x))); } catch { secili = new Set(['w', 'T2']); }
const sinir = { d24: 50, eg: 10, yas: 10 };
try { const z = JSON.parse(localStorage.getItem('kSinir') || '{}'); for (const k in sinir) if (Number.isFinite(z[k]) && z[k] > 0) sinir[k] = z[k]; } catch {}

const f = (x, d) => x == null || isNaN(x) ? '–' : Number(x).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const sayi = v => v === null || v === undefined || v === '' ? NaN : parseFloat(String(v).replace(',', '.'));
const zm = t => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const sure = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' dk' : m < 1440 ? (m / 60).toFixed(1).replace('.', ',') + ' sa' : (m / 1440).toFixed(1).replace('.', ',') + ' gün'; };

// ---------- giriş, deneme sınırı, oturum ----------
function hataDurum() { try { return JSON.parse(localStorage.getItem('kHata') || '{"n":0,"t":0}'); } catch { return { n: 0, t: 0 }; } }
function bekleme() { const h = hataDurum(); if (h.n < 3) return 0; const s = Math.min(300, 5 * 2 ** (h.n - 3)); return Math.max(0, h.t + s * 1000 - Date.now()); }
let sayac = null;
function kilitGoster() {
  clearInterval(sayac);
  const tik = () => { const b = bekleme(); $('gb').disabled = b > 0; if (b > 0) $('gm').textContent = 'Çok fazla yanlış deneme. ' + Math.ceil(b / 1000) + ' sn bekle.'; else { clearInterval(sayac); if ($('gm').textContent.startsWith('Çok')) $('gm').textContent = ''; } };
  tik(); sayac = setInterval(tik, 1000);
}
$('gf').onsubmit = async e => {
  e.preventDefault();
  if (bekleme() > 0) return kilitGoster();
  if (!C.kilit) { $('gm').textContent = 'Site henüz kurulmadı (kilitli anahtar eklenmedi).'; return; }
  $('gb').disabled = true; $('gm').textContent = 'Kontrol ediliyor…';
  try {
    KEY = await Kripto.ac(C.kilit, $('gp').value, C.kanal);
    localStorage.removeItem('kHata');
    if ($('ghat').checked) sessionStorage.setItem('kOturum', JSON.stringify({ k: KEY, bit: Date.now() + OTURUM_SA * 3600e3 }));
    $('gp').value = ''; $('gm').textContent = ''; $('giris').classList.add('hide'); basla();
  } catch (err) {
    KEY = null;
    const h = hataDurum(); h.n++; h.t = Date.now(); localStorage.setItem('kHata', JSON.stringify(h));
    $('gm').textContent = err.message === 'bicim' ? 'Kilitli anahtar bozuk ya da eski biçimde.' : 'Şifre yanlış.';
    $('gp').value = ''; $('gp').focus();
    if (bekleme() > 0) kilitGoster();
  }
  if (bekleme() === 0) $('gb').disabled = false;
};
function cikis(neden) {
  sessionStorage.removeItem('kOturum'); KEY = null; veri = []; v7 = []; clearInterval(zam);
  document.querySelectorAll('main [id]').forEach(el => { if (/^(g[A-Z]|uyarilar|dTab|cDis|cKes|vIst)/.test(el.id)) el.innerHTML = ''; });
  $('giris').classList.remove('hide'); $('gm').textContent = neden || ''; $('durum').textContent = '–'; $('gp').focus();
}
$('cikis').onclick = () => cikis('Çıkış yapıldı.');
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => sonIs = Date.now(), { passive: true }));
setInterval(() => { if (KEY && Date.now() - sonIs > BOSTA_DK * 60e3) cikis(BOSTA_DK + ' dakika işlem yapılmadığı için oturum kapandı.'); }, 30e3);

// ---------- veri ----------
function satir(e) { return { t: new Date(e.created_at).getTime(), w: sayi(e.field1) * 1000, T: sayi(e.field2), T2: sayi(e.field3), Va: sayi(e.field4), Vr: sayi(e.field5), dis: sayi(e.field6), h: sayi(e.field7), as: sayi(e.field8), st: typeof e.status === 'string' ? e.status.slice(0, 120) : '' }; }
async function getir(h) {
  const bit = new Date(), bas = new Date(bit - h * 3600e3), iso = d => d.toISOString().replace(/\.\d+Z$/, 'Z');
  const q = new URLSearchParams({ api_key: KEY, start: iso(bas), end: iso(bit) });
  if (h <= 120) { q.set('results', '8000'); q.set('status', 'true'); } else q.set('average', h <= 200 ? '10' : '60');
  const r = await fetch(`https://api.thingspeak.com/channels/${encodeURIComponent(C.kanal)}/feeds.json?` + q,
    { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' });
  if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error('anahtar');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (j === -1 || !j || !Array.isArray(j.feeds)) throw new Error('anahtar');
  return j.feeds.map(satir).filter(e => !isNaN(e.t));
}
async function yukle() {
  if (!KEY) return;
  $('yenile').disabled = true;
  try {
    const [a, b] = await Promise.all([getir(saat), saat === 168 ? null : getir(168)]);
    veri = a; v7 = b || a; ciz();
  } catch (e) {
    $('nokta').className = 'nokta kotu';
    $('durum').textContent = e.message === 'anahtar' ? 'Anahtar reddedildi (ThingSpeak Read API Key değişmiş olabilir).' : 'Veri alınamadı (' + e.message + '). Bir dakika sonra yeniden denenecek.';
  }
  $('yenile').disabled = false;
}

// ---------- hesaplar ----------
function fit(x, y) {
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { if (isNaN(x[i]) || isNaN(y[i])) continue; n++; sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; sxy += x[i] * y[i]; syy += y[i] * y[i]; }
  if (n < 3) return null; const D = n * sxx - sx * sx; if (Math.abs(D) < 1e-12) return null;
  const a = (n * sxy - sx * sy) / D, b = (sy - a * sx) / n;
  let ss = 0; for (let i = 0; i < x.length; i++) { if (isNaN(x[i]) || isNaN(y[i])) continue; ss += (y[i] - a * x[i] - b) ** 2; }
  const st = syy - sy * sy / n, se = Math.sqrt(ss / (n - 2) / (sxx - sx * sx / n));
  return { a, b, n, r2: st > 0 ? 1 - ss / st : 1, se };
}
function enYakin(d, t) { let i = -1, b = 1e99; d.forEach((e, k) => { const q = Math.abs(e.t - t); if (q < b && !isNaN(e.w)) { b = q; i = k; } }); return i < 0 || b > 30 * 60e3 ? null : d[i]; }
function son(d, k) { for (let i = d.length - 1; i >= 0; i--) if (!isNaN(d[i][k])) return d[i]; return null; }
function olaylar(d) { const o = []; let a = null; d.forEach(e => { if (e.dis > 0) { if (!a) a = { b: e.t, s: e.t, n: 0 }; a.s = e.t; a.n += e.dis; } else if (a && e.t - a.s > 3 * 60e3) { o.push(a); a = null; } }); if (a) o.push(a); return o; }
function kesinti(d) { const k = []; for (let i = 1; i < d.length; i++) if (d[i].t - d[i - 1].t > 5 * 60e3) k.push({ b: d[i - 1].t, s: d[i].t }); return k; }

// ---------- çizim ----------
function ciz() {
  const s = veri[veri.length - 1] || v7[v7.length - 1];
  if (!s) { $('durum').textContent = 'Bu aralıkta veri yok. Cihaz gönderdiğinde burada görünecek.'; $('nokta').className = 'nokta'; }
  else {
    const yas = (Date.now() - s.t) / 60000;
    $('nokta').className = 'nokta' + (yas < 5 ? ' canli' : yas > sinir.yas ? ' kotu' : '');
    $('durum').textContent = (yas < 5 ? 'Canlı' : 'Son veri ' + sure(Date.now() - s.t) + ' önce') + ' · ' + new Date(s.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + (s.st ? ' · ' + s.st : '');
  }
  genel(); if (sekme === 'grafik') grafikler(); if (sekme === 'deney') deney(); if (sekme === 'cihaz') cihaz(); if (sekme === 'veri') veriSek();
}
function genel() {
  const d = v7.length ? v7 : veri, u = [], simdiT = Date.now();
  // güncel değerler: en yeni noktası olan dizi (7 günlük veri ortalamalı olabilir)
  const dn = veri.length && (!v7.length || veri[veri.length - 1].t >= v7[v7.length - 1].t) ? veri : v7;
  const sw = son(dn, 'w'), sT2 = son(dn, 'T2'), sT = son(dn, 'T'), sl = dn[dn.length - 1];
  $('kW').innerHTML = sw ? f(sw.w, 1) + '<small>µm</small>' : '–'; $('kWa').textContent = sw ? '= ' + f(sw.w / 1000, 4) + ' mm' : '';
  const o = sw && enYakin(d, sw.t - 864e5), d24 = o ? sw.w - o.w : NaN;
  $('k24').innerHTML = isNaN(d24) ? '–' : (d24 > 0 ? '+' : '') + f(d24, 1) + '<small>µm</small>'; $('k24a').textContent = isNaN(d24) ? 'yeterli veri yok' : (d24 > 0 ? 'açılma' : 'kapanma');
  const ft = fit(d.map(e => e.t / 864e5), d.map(e => e.w)), ftOk = ft && ft.n > 30 && (d[d.length - 1].t - d[0].t) > 6 * 3600e3;
  $('kEg').innerHTML = ftOk ? (ft.a > 0 ? '+' : '') + f(ft.a, 2) + '<small>µm/gün</small>' : '–';
  $('kEga').textContent = ftOk ? '±' + f(ft.se * 2, 2) + ' (%95) · ' + ft.n + ' ölçüm' : 'en az 6 saat veri gerekir';
  $('kT2').innerHTML = sT2 ? f(sT2.T2, 1) + '<small>°C</small>' : '–'; $('kT').innerHTML = sT ? f(sT.T, 1) + '<small>°C</small>' : '–';
  const mm = k => { const v = (saat >= 24 ? veri : d).filter(e => e.t > simdiT - 864e5).map(e => e[k]).filter(x => !isNaN(x)); return v.length ? '24 sa: ' + f(Math.min(...v), 1) + ' … ' + f(Math.max(...v), 1) : ''; };
  $('kT2a').textContent = mm('T2'); $('kTa').textContent = mm('T');
  const ol = olaylar(d.filter(e => e.t > simdiT - 864e5)), simdi = sl && sl.dis > 0 && simdiT - sl.t < 5 * 60e3;
  $('kDis').textContent = simdi ? '⚠ Şu an var' : 'Yok'; $('kDisK').className = 'k' + (simdi ? ' uyari' : ''); $('kDisa').textContent = 'son 24 saatte ' + ol.length + ' olay';
  if (sl && (simdiT - sl.t) / 60000 > sinir.yas) u.push(['r', 'Cihazdan ' + sure(simdiT - sl.t) + ' boyunca veri gelmedi. Elektrik, WiFi ya da powerbank kontrol edilmeli.']);
  if (!isNaN(d24) && Math.abs(d24) > sinir.d24) u.push(['r', 'Son 24 saatte açıklık ' + f(d24, 1) + ' µm değişti (sınır ' + sinir.d24 + ' µm).']);
  const egUy = ftOk && Math.abs(ft.a) > sinir.eg; $('kEgK').className = 'k' + (egUy ? ' uyari' : '');
  if (egUy) u.push(['y', 'Açıklık eğilimi ' + f(ft.a, 2) + ' µm/gün (sınır ' + sinir.eg + '). Sıcaklıktan mı geldiği Grafikler › X–Y\'den kontrol edilebilir.']);
  if (simdi) u.push(['y', 'Şu an dış manyetik alan algılanıyor. Bu sırada ölçülen değerler işaretli, dikkatle yorumlanmalı.']);
  if (sl && sl.as >= 0 && simdiT - sl.t < 5 * 60e3) u.push(['g', 'Otomatik deney sürüyor (' + (sl.st || 'aşama ' + sl.as) + ').']);
  if (!u.length && sl) u.push(['g', 'Her şey normal.']);
  $('uyarilar').innerHTML = u.map(x => `<div class="u ${x[0]}">${esc(x[1])}</div>`).join('');
  cizgi($('gGenel'), d.filter(e => e.t > simdiT - 864e5), [S[0], S[1]]);
}
function grafikler() {
  $('seriler').innerHTML = S.map(s => `<label><input type="checkbox" data-s="${s.id}" ${secili.has(s.id) ? 'checked' : ''}><span class="sw" style="background:${s.c}"></span>${s.ad} (${s.b})</label>`).join('');
  $('seriler').querySelectorAll('input').forEach(i => i.onchange = () => { i.checked ? secili.add(i.dataset.s) : secili.delete(i.dataset.s); localStorage.setItem('kSeri', JSON.stringify([...secili])); grafikler(); });
  cizgi($('gZaman'), veri, S.filter(s => secili.has(s.id)));
  const xk = $('xyX').value, xs = S.find(s => s.id === xk);
  xy($('gXY'), veri.map(e => e[xk]), veri.map(e => e.w), xs);
}
function deney() {
  const g = []; let a = null;
  veri.forEach(e => { if (isNaN(e.as) || e.as < 0) { a = null; return; } if (!a || a.as !== e.as) { a = { as: e.as, r: [] }; g.push(a); } a.r.push(e); });
  $('dYok').classList.toggle('hide', g.length > 0); $('dVar').classList.toggle('hide', !g.length); if (!g.length) return;
  const ort = (r, k, sonK) => { const v = r.slice(sonK ? -Math.max(3, Math.round(r.length / 4)) : 0).map(e => e[k]).filter(x => !isNaN(x)); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : NaN; };
  const st = g.map(x => ({ ad: x.as === 0 ? 'başlangıç' : 'b' + x.as, t: x.r[0].t, s: x.r[x.r.length - 1].t - x.r[0].t, T2: ort(x.r, 'T2', 1), w: ort(x.r, 'w', 1), h: ort(x.r, 'h', 0) }));
  $('dTab').innerHTML = st.map(x => `<tr><td>${x.ad}</td><td>${zm(x.t)}</td><td>${sure(x.s)}</td><td>${f(x.T2, 2)}</td><td>${f(x.w, 1)}</td><td>${f(x.h, 0)}</td></tr>`).join('');
  xy($('gDeney'), st.map(x => x.T2), st.map(x => x.w), S[1], true);
  const ft = fit(st.map(x => x.T2), st.map(x => x.w));
  $('dOz').innerHTML = ft ? `Aşama sonu ortalamalarına göre eğim <b>${f(ft.a, 2)} µm/°C</b> (±${f(ft.se * 2, 2)}, R² ${f(ft.r2, 3)}). Alüminyum köprü modeli için beklenen yaklaşık −11,7 µm/°C.` : '';
}
function cihaz() {
  const sl = veri[veri.length - 1];
  $('cYas').textContent = sl ? sure(Date.now() - sl.t) + ' önce' : '–'; $('cYasa').textContent = sl ? new Date(sl.t).toLocaleString('tr-TR') : '';
  $('cN').textContent = veri.length; $('cNa').textContent = saat <= 120 ? 'her gönderim ayrı' : 'ortalamalı (' + (saat <= 200 ? 10 : 60) + ' dk)';
  const k = kesinti(veri); $('cBos').textContent = k.length; $('cBosa').textContent = k.length ? 'toplam ' + sure(k.reduce((p, c) => p + c.s - c.b, 0)) : 'kesinti yok';
  $('cSt').textContent = sl && sl.st ? sl.st : '–';
  cizgi($('gV'), veri, [S[3], S[4]]);
  const o = olaylar(veri);
  $('cDis').innerHTML = o.length ? o.slice(-50).reverse().map(x => `<tr><td>${zm(x.b)}</td><td>${sure(x.s - x.b + 60e3)}</td><td>${f(x.n, 0)}</td></tr>`).join('') : '<tr><td colspan="3" style="color:var(--mut)">Bu aralıkta olay yok</td></tr>';
  $('cKes').innerHTML = k.length ? k.slice(-50).reverse().map(x => `<tr><td>${zm(x.b)}</td><td>${zm(x.s)}</td><td>${sure(x.s - x.b)}</td></tr>`).join('') : '<tr><td colspan="3" style="color:var(--mut)">Kesinti yok</td></tr>';
}
function veriSek() {
  $('csvA').textContent = veri.length + ' satır · ' + ARALIK.find(a => a[0] === saat)[1];
  $('vIst').innerHTML = S.map(s => {
    const v = veri.map(e => e[s.id]).filter(x => !isNaN(x)); if (!v.length) return '';
    const m = v.reduce((p, c) => p + c, 0) / v.length, sd = Math.sqrt(v.reduce((p, c) => p + (c - m) ** 2, 0) / v.length);
    return `<tr><td>${s.ad} (${s.b})</td><td>${f(Math.min(...v), s.d)}</td><td>${f(m, s.d)}</td><td>${f(Math.max(...v), s.d)}</td><td>${f(sd, s.d + 1)}</td></tr>`;
  }).join('');
}
$('csv').onclick = () => {
  // Excel formül enjeksiyonuna karşı: = + - @ ile başlayan metinlerin önüne ' konur
  const hucre = x => { if (typeof x === 'number') return isNaN(x) ? '' : x; let s = String(x).replace(/"/g, '""'); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s + '"'; };
  const b = 'zaman,aciklik_um,govde_T,kopru_T,V_ana_mV,V_ref_mV,dis_alan_s,isitici_yuzde,deney_asama,durum\n' +
    veri.map(e => [new Date(e.t).toISOString(), e.w, e.T, e.T2, e.Va, e.Vr, e.dis, e.h, e.as, e.st].map(hucre).join(',')).join('\n');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + b], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = 'kolon_' + new Date().toISOString().slice(0, 16).replace(':', '') + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

// genel çizgi grafiği: 1–2 birim -> iki eksen, daha fazlası -> 0–100
function cizgi(el, d, ss) {
  const W = Math.max(320, el.clientWidth || 900), H = 290, T = 20, B = 26;
  if (!d.length || !ss.length) { el.innerHTML = '<div class="bos">' + (ss.length ? 'Bu aralıkta veri yok' : 'Bir ölçüm seç') + '</div>'; return; }
  const birim = [...new Set(ss.map(s => s.b))], norm = birim.length > 2, L = 48, R = birim.length === 2 && !norm ? 48 : 10;
  const x = d.map(e => e.t), x0 = x[0], x1 = Math.max(x[x.length - 1], x0 + 60e3), X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
  const ek = {};
  birim.forEach(b => { const v = ss.filter(s => s.b === b).flatMap(s => d.map(e => e[s.id])).filter(q => !isNaN(q)); let a = v.length ? Math.min(...v) : 0, z = v.length ? Math.max(...v) : 1; if (z - a < 1e-9) { a -= 1; z += 1; } const p = (z - a) * .08; ek[b] = { a: a - p, z: z + p }; });
  const ys = s => {
    if (norm) { const v = d.map(e => e[s.id]).filter(q => !isNaN(q)); let a = v.length ? Math.min(...v) : 0, z = v.length ? Math.max(...v) : 1; if (z - a < 1e-9) { a -= 1; z += 1; } return q => T + (1 - (q - a) / (z - a) * .9 - .05) * (H - T - B); }
    const e = ek[s.b]; return q => T + (1 - (q - e.a) / (e.z - e.a)) * (H - T - B);
  };
  let g = '';
  if (!norm) birim.forEach((b, bi) => {
    const e = ek[b], st = guzel((e.z - e.a) / 5), Y = q => T + (1 - (q - e.a) / (e.z - e.a)) * (H - T - B);
    for (let q = Math.ceil(e.a / st) * st; q <= e.z; q += st) { if (bi === 0) g += `<line x1="${L}" x2="${W - R}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--line)"/>`; g += `<text x="${bi ? W - R + 6 : L - 6}" y="${Y(q) + 4}" text-anchor="${bi ? 'start' : 'end'}">${f(q, st < 1 ? (st < .1 ? 2 : 1) : 0)}</text>`; }
    g += `<text x="${bi ? W - 4 : 4}" y="10" text-anchor="${bi ? 'end' : 'start'}">${b}</text>`;
  });
  else for (let q = 0; q <= 100; q += 25) { const Y = T + (1 - q / 100 * .9 - .05) * (H - T - B); g += `<line x1="${L}" x2="${W - R}" y1="${Y}" y2="${Y}" stroke="var(--line)"/><text x="${L - 6}" y="${Y + 4}" text-anchor="end">${q}</text>`; }
  const sa = (x1 - x0) / 3600e3, ta = sa <= 2 ? 15 * 60e3 : sa <= 8 ? 3600e3 : sa <= 30 ? 4 * 3600e3 : sa <= 200 ? 864e5 : 7 * 864e5;
  for (let t = Math.ceil(x0 / ta) * ta; t <= x1; t += ta) { const z = new Date(t); g += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${ta >= 864e5 ? z.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : z.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</text>`; }
  const bosluk = Math.max(15 * 60e3, (x1 - x0) / 60);
  ss.forEach(s => {
    const Y = ys(s); let p = '', a = false;
    d.forEach((e, i) => { const q = e[s.id]; if (isNaN(q) || (i && x[i] - x[i - 1] > bosluk)) { a = false; if (isNaN(q)) return; } p += (a ? 'L' : 'M') + X(x[i]).toFixed(1) + ' ' + Y(q).toFixed(1); a = true; });
    g += `<path d="${p}" fill="none" stroke="${s.c}" stroke-width="${s.id === 'dis' ? 1.2 : 2}" stroke-linejoin="round"/>`;
  });
  d.forEach(e => { if (e.dis > 0) g += `<rect x="${X(e.t) - 1}" y="${H - B - 4}" width="2.5" height="4" fill="var(--warn)"/>`; });
  g += `<line class="cz" y1="${T}" y2="${H - B}" stroke="var(--mut)" stroke-dasharray="3 3" visibility="hidden"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ss.map(s => s.ad).join(', ')} zamana göre">${g}</svg>`;
  const sv = el.firstChild, cz = sv.querySelector('.cz'), ip = $('ip');
  sv.onpointermove = ev => {
    const r = sv.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W; if (px < L || px > W - R) { ip.style.display = 'none'; return; }
    const t = x0 + (px - L) / (W - L - R) * (x1 - x0); let i = 0, b = 1e99; x.forEach((v, k) => { const q = Math.abs(v - t); if (q < b) { b = q; i = k; } });
    cz.setAttribute('x1', X(x[i])); cz.setAttribute('x2', X(x[i])); cz.setAttribute('visibility', 'visible');
    ip.innerHTML = esc(new Date(x[i]).toLocaleString('tr-TR')) + '<br>' + ss.map(s => `<span style="color:${s.c}">●</span> ${s.ad}: ${f(d[i][s.id], s.d)} ${s.b}`).join('<br>') + (d[i].dis > 0 ? '<br>⚠ dış alan' : '');
    ip.style.display = 'block'; ip.style.left = Math.min(ev.clientX + 12, innerWidth - 230) + 'px'; ip.style.top = (ev.clientY + 14) + 'px';
  };
  sv.onpointerleave = () => { ip.style.display = 'none'; cz.setAttribute('visibility', 'hidden'); };
}
function xy(el, xs, ys, xS, buyuk) {
  const W = Math.max(320, el.clientWidth || 900), H = 310, L = 52, R = 12, T = 20, B = 34, P = [];
  xs.forEach((q, i) => { if (!isNaN(q) && !isNaN(ys[i])) P.push([q, ys[i]]); });
  const oz = el.id === 'gXY' ? $('xyOz') : null;
  if (P.length < 2) { el.innerHTML = '<div class="bos">Yeterli veri yok</div>'; if (oz) oz.textContent = ''; return; }
  let a = Math.min(...P.map(p => p[0])), b = Math.max(...P.map(p => p[0])), c = Math.min(...P.map(p => p[1])), z = Math.max(...P.map(p => p[1]));
  if (b - a < 1e-6) { a -= .5; b += .5; } if (z - c < 1e-6) { c -= 1; z += 1; }
  const px = (b - a) * .06, py = (z - c) * .08; a -= px; b += px; c -= py; z += py;
  const X = q => L + (q - a) / (b - a) * (W - L - R), Y = q => T + (1 - (q - c) / (z - c)) * (H - T - B); let g = '';
  const sx = guzel((b - a) / 6), sy = guzel((z - c) / 5);
  for (let q = Math.ceil(c / sy) * sy; q <= z; q += sy) g += `<line x1="${L}" x2="${W - R}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(q) + 4}" text-anchor="end">${f(q, sy < 1 ? 1 : 0)}</text>`;
  for (let q = Math.ceil(a / sx) * sx; q <= b; q += sx) g += `<text x="${X(q)}" y="${H - 16}" text-anchor="middle">${f(q, sx < 1 ? 1 : 0)}</text>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 2}" text-anchor="middle">${xS.ad} (${xS.b})</text><text x="4" y="10">µm</text>`;
  const r = buyuk ? 5 : 2, op = buyuk ? 1 : Math.max(.15, Math.min(.6, 300 / P.length));
  P.forEach(p => g += `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${r}" fill="var(--acc)" fill-opacity="${op}"/>`);
  const ft = fit(P.map(p => p[0]), P.map(p => p[1]));
  if (ft) g += `<line x1="${X(a)}" y1="${Y(ft.a * a + ft.b)}" x2="${X(b)}" y2="${Y(ft.a * b + ft.b)}" stroke="var(--acc2)" stroke-width="2"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Açıklık – ${xS.ad} grafiği">${g}</svg>`;
  if (oz) oz.innerHTML = ft ? `Eğim <b>${f(ft.a, 2)} µm/°C</b> (±${f(ft.se * 2, 2)}, %95) · R² ${f(ft.r2, 3)} · ${ft.n} nokta. Eğim büyükse açıklık değişimi büyük ölçüde sıcaklıktan geliyordur.` : '';
}
function guzel(s) { if (!(s > 0)) return 1; const e = Math.pow(10, Math.floor(Math.log10(s))), m = s / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }

// ---------- arayüz ----------
$('aralik').innerHTML = ARALIK.map(a => `<button data-h="${a[0]}" aria-pressed="${a[0] === saat}">${a[1]}</button>`).join('');
$('aralik').querySelectorAll('button').forEach(b => b.onclick = () => { saat = +b.dataset.h; $('aralik').querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', c === b)); yukle(); });
$('xyX').onchange = () => grafikler();
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  sekme = b.dataset.t; document.querySelectorAll('nav button').forEach(c => c.setAttribute('aria-selected', c === b));
  document.querySelectorAll('main>section').forEach(s => s.classList.toggle('hide', s.id !== 't-' + sekme)); ciz();
});
$('sD24').value = sinir.d24; $('sEg').value = sinir.eg; $('sYas').value = sinir.yas;
$('sKay').onclick = () => { sinir.d24 = +$('sD24').value || 50; sinir.eg = +$('sEg').value || 10; sinir.yas = +$('sYas').value || 10; localStorage.setItem('kSinir', JSON.stringify(sinir)); genel(); };
$('yenile').onclick = yukle;
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => KEY && ciz(), 150); });
function basla() { sonIs = Date.now(); yukle(); clearInterval(zam); zam = setInterval(yukle, 60000); }

(() => {
  try {
    const o = JSON.parse(sessionStorage.getItem('kOturum') || 'null');
    if (o && o.bit > Date.now() && /^[A-Z0-9]{16}$/.test(o.k)) { KEY = o.k; $('giris').classList.add('hide'); basla(); return; }
    sessionStorage.removeItem('kOturum');
  } catch { sessionStorage.removeItem('kOturum'); }
  if (!C.kilit) $('gm').textContent = 'Site henüz kurulmadı (kilitli anahtar eklenmedi).';
  if (bekleme() > 0) kilitGoster();
  $('gp').focus();
})();
