/* Мини-приложение подписки. Без сборки: чистый JS, один файл.
   Структура: api → иконки/утилиты → каркас (вкладки, стек, шторка, тост) → экраны клиента → экраны админа. */
'use strict';
/* ---------------- платформа ----------------
   Один код — два места: мини-приложение в Telegram (tg) и наше Android-приложение (APK: мост window.LayerApp из Kotlin).
   Всё, что зависит от места (вход, «Назад», вибрация, ссылки, загрузки), — только через PF. В APK tg = null. */
/* Страница может жить не на нашем сервере, а на GitHub Pages (ksinox.github.io/layer — docs/BEACON.md): тогда сама страница
   и картинки интерфейса — с Pages, а данные (API, /media, /dl) — с сервера. Адрес сервера: последний удачный (localStorage),
   иначе вписанный при публикации (<meta name="api">), а если сервер не отвечает — из маяка. На сервере и в APK API_BASE = ''. */
const PAGES = /\.github\.io$/.test(location.hostname);
let API_BASE = '';
if (PAGES) { try { API_BASE = localStorage.getItem('apiBase') || ''; } catch (e) { /* без хранилища */ }
  if (!API_BASE) { const m = document.querySelector('meta[name="api"]'); API_BASE = m ? m.content.replace(/\/+$/, '') : ''; } }
const SRV = p => typeof p === 'string' && p[0] === '/' && p[1] !== '/' ? API_BASE + p : p;   // путь на сервере → полный адрес
const SRV_ORIGIN = () => API_BASE || location.origin;
const NATIVE = window.LayerApp || (/\/preview(\/|$)/.test(location.pathname) && /[?&]apk\b/.test(location.search) ? {   // превью в браузере: ?apk — экраны APK без эмулятора (мост-заглушка, VPN не включается)
  getToken: () => localStorage.getItem('apkTok') || '', setToken: t => localStorage.setItem('apkTok', t || ''), haptic() {}, setBase() {},
  openLink: u => window.open(u, '_blank'), download: u => window.open(u, '_blank'), connect() {}, disconnect() {}, setExcluded() {},
  info: () => '{"name":"LAYER TEAM","model":"Браузер"}', vpnState: () => '{"state":"off"}', apps: () => '[]', getExcluded: () => '[]',
  notifState: () => 'on', notifAsk() {}, inboxSeen() {}, takeOpen: () => '' } : null);
const APP = !!NATIVE;
const WIN = APP && NATIVE.platform === 'windows';   // LayerTeam.exe (WebView2): тот же мост, что в APK, плюс platform = 'windows'
const tg = !APP && window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData !== undefined ? window.Telegram.WebApp : null;
const PF = {
  /* заголовки входа: Telegram — подписанный initData, APK — токен телефона (выдаётся по коду из бота) */
  auth(h) { if (tg && tg.initData) h['X-Init-Data'] = tg.initData; else if (APP) { const t = PF.token(); if (t) h['X-App-Token'] = t; } },
  token() { try { return NATIVE.getToken() || ''; } catch (e) { return ''; } },
  uid() { return APP ? 'app' : (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || ''; },
  haptic(t) {
    if (APP) { try { NATIVE.haptic(t); } catch (e) { /* старый мост */ } return; }
    if (!tg || !tg.HapticFeedback) return;
    t === 'ok' ? tg.HapticFeedback.notificationOccurred('success') : t === 'err' ? tg.HapticFeedback.notificationOccurred('error')
      : t === 'sel' ? tg.HapticFeedback.selectionChanged() : tg.HapticFeedback.impactOccurred(t);
  },
  /* внешняя ссылка: браузер или приложение по ссылке (t.me откроет Telegram) */
  openLink(url) { if (APP) NATIVE.openLink(url); else if (tg && tg.openLink) tg.openLink(url); else window.open(url, '_blank'); },
  openTg(url) { if (APP) NATIVE.openLink(url); else if (tg && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank'); },
  canDl() { return APP || !tg || !!(tg.downloadFile && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')); },
  download(url, name) {
    if (APP) return NATIVE.download(new URL(SRV(url), location.href).href, name || '');
    if (tg) return tg.downloadFile({ url, file_name: name });
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  },
  /* «Назад»: в Telegram — кнопка в шапке (показываем, когда есть куда), в APK — системная «Назад» (всегда спрашивает backAct) */
  back(show) { if (tg && tg.BackButton) show ? tg.BackButton.show() : tg.BackButton.hide(); },
};
const QS = new URLSearchParams(location.search);
const DEV_AS = QS.get('as') || '';
/* Превью-версия (/preview/): правки смотрят здесь до выкладки. VIEW_AS — смотреть глазами демо-клиента. */
const PREVIEW = /\/preview(\/|$)/.test(location.pathname);
const PAGE_ROOT = PAGES ? location.pathname.replace(/preview\/.*$|[^/]*$/, '') : '/';   // корень сайта: '/' на сервере, '/layer/' на Pages
const VIEW_AS = PREVIEW && (() => { try { return localStorage.getItem('pvAs') === 'client'; } catch (e) { return false; } })();
/* На чём открыто приложение: от этого зависит самый короткий способ добавить ключ */
const PLATFORM = (() => {
  const q = new URLSearchParams(location.search).get('plat'); if (q === 'ios' || q === 'android') return q;   // запись видео под нужный телефон
  const p = APP ? (WIN ? 'desktop' : 'android') : (tg && tg.platform) || '', ua = navigator.userAgent || '';
  if (p === 'android' || p === 'ios') return p;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return 'desktop';
})();
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { me: null, tab: 'home', tariff: null, stack: [], users: null, userFilter: 'all', userQuery: '', guideSlug: 'connect' };

/* ---------------- api ---------------- */
/* Замер открытия: сколько шла страница, скрипт Telegram, app.js и первый запрос к серверу (с повторами).
   Отправляем, только если открытие было медленным (> 2,5 с) или с повторами — чтобы найти, где висит. Только время. */
const BOOT = { me: [], done: false };
function bootReport(err) {
  if (BOOT.done) return; BOOT.done = true;
  if (S.me && S.me.guest) return;   // APK до входа: /api/diag только со входом
  try {
    const nav = (performance.getEntriesByType('navigation') || [])[0] || {}, res = performance.getEntriesByType('resource') || [];
    const dur = re => { const x = res.find(e => re.test(e.name)); return x ? Math.round(x.duration) : null; };
    const total = Math.round(performance.now());
    if (!err && total < 2500 && BOOT.me.length <= 1) return;
    const d = { total, html: Math.round(nav.responseEnd || 0), dom: Math.round(nav.domContentLoadedEventEnd || 0),
      tgjs: dur(/telegram-web-app\.js/), appjs: dur(/app\.js/), css: dur(/app\.css/), me: BOOT.me, err: err ? String(err).slice(0, 120) : '',
      plat: PLATFORM, tgv: tg ? tg.version : '', net: navigator.connection ? navigator.connection.effectiveType : '', pv: PREVIEW ? 1 : 0 };
    fetch(SRV('/api/diag'), { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, (h => (PF.auth(h), h))({})), body: JSON.stringify(d) }).catch(() => {});
  } catch (e) { /* замер не важен */ }
}
async function api(path, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  PF.auth(headers);
  if (DEV_AS) headers['X-Dev-As'] = DEV_AS;
  if (VIEW_AS) headers['X-View-As'] = 'client';
  headers['X-Platform'] = PLATFORM;
  let body = opts.body;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  const method = opts.method || (body ? 'POST' : 'GET');
  /* Плохая мобильная связь: запрос может повиснуть на минуту. Чтение (GET) ждём 10 с и пробуем ещё раз — так
     зависшее соединение не держит экран на заглушках. Запись не повторяем: она могла дойти. */
  let r;
  const boot = path === '/api/me' && !BOOT.done;
  for (let a = 0; ; a++) {
    const ctl = method === 'GET' && window.AbortController ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), a ? 20000 : 10000) : 0, t0 = performance.now();
    try {
      r = await fetch(SRV(path), { method, headers, body, signal: ctl ? ctl.signal : undefined }); clearTimeout(tm);
      if (boot) BOOT.me.push([Math.round(performance.now() - t0), r.status]);
      break;
    } catch (e) {
      clearTimeout(tm);
      if (boot) BOOT.me.push([Math.round(performance.now() - t0), e.name === 'AbortError' ? 'timeout' : 'err']);
      if (!ctl || a >= 1) { beaconCheck(); throw new Error(navigator.onLine === false ? 'Нет интернета' : 'Нет связи с сервером — попробуйте ещё раз'); }
    }
  }
  let d = {};
  try { d = await r.json(); } catch (e) { /* не json */ }
  if (!r.ok || d.error) {
    const er = new Error(d.error === 'auth' ? (APP ? 'Войдите заново' : 'Откройте приложение из Telegram') : (d.error || 'Ошибка ' + r.status));
    er.auth = d.error === 'auth'; throw er;
  }
  return d;
}
/* ---------------- маяк: где сейчас наш сервер (подробно — docs/BEACON.md) ----------------
   Адрес сервера и статус лежат в файле b.json на GitHub, в трёх зеркалах (Pages, raw, jsDelivr): зашифрованы (AES-GCM —
   чтобы IP не лежал на виду) и подписаны (ECDSA P-256 — закрытый ключ только у владельца, scripts/beacon.py; чужой адрес
   не подсунуть). Читаем маяк, когда наш сервер не отвечает:
     · в маяке новый адрес → переезжаем сами (APK запоминает адрес, страница открывается с нового сервера — вход тот же);
     · адрес прежний или status=down → экран «Технические неполадки», проверяем раз в минуту; сервер ожил — открываемся заново.
   Маяк не прочитался совсем — значит, нет интернета у самого человека: экран неполадок не показываем.
   APK 0.2.2+ читает маяк нативно (NATIVE.beacon) — через обычную сеть телефона, мимо нашего VPN-туннеля. */
const BEACON = { urls: ["https://ksinox.github.io/layer/b.json", "https://raw.githubusercontent.com/Ksinox/layer/main/b.json", "https://cdn.jsdelivr.net/gh/Ksinox/layer@main/b.json"],
  pub: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAErFNUvUN/WKP1EnxXyFmR6RPGBk9ubxAE5pRpxA5Quwg80wbDs+of4IBqyW9mQvkhRYmTQipVDlMdSxH1BzjsPw==', key: 'wPEnetW77c/ufK8YPKylSg==', at: 0, busy: null };
const b64u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function beaconOpen(j) {   // подпись сходится → расшифровываем; иначе null (не наш файл)
  try {
    const iv = b64u8(j.iv), ct = b64u8(j.d), data = new Uint8Array(iv.length + ct.length); data.set(iv); data.set(ct, iv.length);
    const pk = await crypto.subtle.importKey('spki', b64u8(BEACON.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pk, b64u8(j.s), data)) return null;
    const k = await crypto.subtle.importKey('raw', b64u8(BEACON.key), 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, ct)));
  } catch (e) { return null; }
}
const fetchT = (u, ms) => { const c = window.AbortController ? new AbortController() : null, t = c ? setTimeout(() => c.abort(), ms) : 0;
  return fetch(u, { cache: 'no-store', signal: c ? c.signal : undefined }).finally(() => clearTimeout(t)); };
function beaconNative() {   // undefined — натив не умеет (старый APK), null — маяк недоступен
  return new Promise(res => {
    const t = setTimeout(() => res(undefined), 20000);
    PF._beacon = s => { clearTimeout(t); try { res(s ? JSON.parse(s) : null); } catch (e) { res(null); } };
    try { NATIVE.beacon(); } catch (e) { clearTimeout(t); res(undefined); }
  });
}
async function beaconRead() {
  let b;
  if (APP && NATIVE.beacon) b = await beaconNative();
  if (b === undefined) {   // браузер, Telegram, старый APK — читаем зеркала сами, берём самое свежее с верной подписью
    const got = await Promise.all(BEACON.urls.map(u => fetchT(u + '?nc=' + Date.now(), 9000)
      .then(r => r.ok ? r.json() : null).then(j => j && beaconOpen(j)).catch(() => null)));
    b = got.filter(x => x && x.t).sort((x, y) => y.t - x.t)[0] || null;
  }
  if (!b) return null;
  if (b.t < (+LS.get('bcT') || 0)) return null;   // старее уже виденного — кто-то подсунул прошлую копию
  LS.set('bcT', String(b.t));
  return b;
}
const apiBase = () => SRV_ORIGIN();
async function serverAlive(base) { try { return (await fetchT(base + '/app/public', 8000)).ok; } catch (e) { return false; } }
/* -> 'move' | 'down' | 'ok' | null (маяк не прочитан). Без force — не чаще раза в 45 с (зовётся из api() на каждую сетевую ошибку) */
function beaconCheck(force) {
  if (BEACON.busy) return BEACON.busy;
  if ((!force && Date.now() - BEACON.at < 45000) || navigator.onLine === false) return Promise.resolve(null);
  BEACON.at = Date.now();
  return (BEACON.busy = (async () => {
    try {
      const b = await beaconRead(); if (!b || !b.host) return null;
      const cur = apiBase(), host = String(b.host).replace(/\/+$/, '');
      if (b.status !== 'down' && host !== cur && /^https:\/\//.test(host)) { beaconMove(host); return 'move'; }
      if (b.status !== 'down' && await serverAlive(cur)) { outageOff(); return 'ok'; }
      outageOn(b.status === 'down' ? b.msg : ''); return 'down';
    } finally { BEACON.busy = null; }
  })());
}
function beaconMove(host) {   // переехали: APK запоминает новый адрес; страница — с нового сервера (в Telegram данные входа в #hash — сохраняем)
  if (PAGES) { try { localStorage.setItem('apiBase', host); } catch (e) { /* без хранилища */ } location.reload(); return; }   // на Pages страница та же — меняется только сервер данных
  if (APP) try { NATIVE.setBase(host); } catch (e) { /* старый мост */ }
  location.replace(host + location.pathname + location.search + location.hash);
}
/* Экран «Технические неполадки»: поверх всего, живой знак логотипа; текст — из маяка (beacon.py down "…") или стандартный */
let OUT = 0;
const outVis = () => { if (!document.hidden) beaconCheck(true); };
function outageOn(msg) {
  let el = $('#outage');
  if (!el) {
    el = document.createElement('div'); el.id = 'outage';
    el.innerHTML = '<div class="og-c"><div class="og-mk"><img src="brand/mark-lime-hd.png" alt=""></div><h2>Технические неполадки</h2><p class="og-m"></p></div>';
    document.body.appendChild(el); void el.offsetWidth; el.classList.add('on'); haptic('err');
  }
  $('.og-m', el).textContent = msg || 'Мы уже работаем над этим';
  if (!OUT) { OUT = setInterval(() => { if (!document.hidden) beaconCheck(true); }, 60000); document.addEventListener('visibilitychange', outVis); }
}
function outageOff() {   // сервер снова отвечает — открываем приложение заново со свежими данными
  if (!$('#outage')) return;
  clearInterval(OUT); OUT = 0; document.removeEventListener('visibilitychange', outVis);
  location.reload();
}
/* Последние ответы админских списков — на этом телефоне. При слабой связи экран сразу показывает их,
   свежие данные дорисовываются, как только придут. Ключ — по аккаунту Telegram. */
const memoKey = p => 'm1:' + (PF.uid() || DEV_AS || 0) + ':' + p;
function memoGet(p) { try { const s = localStorage.getItem(memoKey(p)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function memoSet(p, d) { try { localStorage.setItem(memoKey(p), JSON.stringify(d)); } catch (e) { /* без хранилища */ } }
function dropUsers() { S.users = null; try { localStorage.removeItem(memoKey('/api/admin/users')); } catch (e) { /* нет */ } }

/* ---------------- иконки (линейные, без эмодзи) ---------------- */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9"/><path d="m16 7 3 3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20.2c.8-3.900 3.600-6.100 7.200-6.100s6.400 2.200 7.200 6.100"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.900 2.100 6.500 5.500"/><path d="M16 4.800a3.500 3.500 0 0 1 0 6.400"/><path d="M18.500 14.800c1.700.800 2.700 2.600 3 5.200"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M5 15V6.500A2.500 2.500 0 0 1 7.500 4H15"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1.200"/><rect x="14" y="4" width="6" height="6" rx="1.200"/><rect x="4" y="14" width="6" height="6" rx="1.200"/><path d="M14 14h2.500v2.500H14zM20 14v6h-3"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  down: '<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 16V5"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  shield: '<path d="M12 3 5 6v5.500c0 4.300 2.900 7.700 7 9.500 4.100-1.800 7-5.200 7-9.500V6z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.800 3 2.800 15 0 18M12 3c-2.800 3-2.800 15 0 18"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0"/><path d="M12 18v3"/>',
  image: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.600"/><path d="m4.500 17 5-4.500 3.500 3 2.500-2 4 3.500"/>',
  trash: '<path d="M4.500 7h15"/><path d="M9 7V4.500h6V7"/><path d="M6.500 7 7.500 20h9l1-13"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  dn: '<path d="m6 10 6 6 6-6"/>',
  download: '<path d="M12 4v11"/><path d="m7 10.500 5 5 5-5"/><path d="M5 20h14"/>',
  send: '<path d="M21 3 10.500 13.500"/><path d="M21 3 14 20.500l-3.500-7L3.500 10z"/>',
  gift: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7.500h18V10H3zM12 7.500V20"/><path d="M12 7.500C10 3 5.500 4.500 7.500 7.500M12 7.500c2-4.500 6.500-3 4.500 0"/>',
  crown: '<path d="M4 18 2.800 7.500l5 4L12 5l4.200 6.500 5-4L20 18z"/><path d="M5 21h14"/>',
  power: '<path d="M12 3.500v8"/><path d="M6.500 6.800a8 8 0 1 0 11 0"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  mega: '<path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1Z"/><path d="M17 9.500a4 4 0 0 1 0 5"/>',
  server: '<rect x="4" y="4" width="16" height="6.500" rx="2"/><rect x="4" y="13.500" width="16" height="6.500" rx="2"/><path d="M8 7.300h.01M8 16.800h.01"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.500 6.500 4 4"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5.500v13M16 5.500v13" stroke-width="2.600"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.800h.01"/>',
  split: '<path d="M3 12h5"/><path d="M8 12c3.2 0 4-5.5 8-5.5h4"/><path d="M8 12c3.2 0 4 5.5 8 5.5h4"/><path d="m17.5 4 2.5 2.5-2.5 2.5"/><path d="m17.5 15 2.5 2.5-2.5 2.5"/>',
  wallet: '<rect x="3.500" y="6" width="17" height="13" rx="3"/><path d="M3.500 10h17"/><path d="M16 14.500h1.500"/>',
  book: '<path d="M5 4.500h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  windows: '<path d="M4 6.2 11 5.200v6.300H4z"/><path d="M13 4.900 20 4v7.500h-7z"/><path d="M4 12.500h7v6.300L4 17.800z"/><path d="M13 12.500h7V20l-7-.900z"/>',
  android: '<path d="M6 18v-7a6 6 0 0 1 12 0v7z"/><path d="m8 5.500-1.500-2.500"/><path d="m16 5.500 1.500-2.500"/><path d="M9.500 9.500h.01"/><path d="M14.500 9.500h.01"/><path d="M9 18v3"/><path d="M15 18v3"/>',
  apple: '<path d="M16.500 12.500c0-2.200 1.800-3.200 1.900-3.300-1-1.500-2.600-1.700-3.200-1.700-1.400-.100-2.600.800-3.300.800s-1.700-.800-2.900-.800c-1.500 0-2.900.900-3.600 2.200-1.600 2.700-.400 6.700 1.100 8.900.700 1.100 1.600 2.300 2.800 2.200 1.100 0 1.500-.700 2.900-.700s1.700.700 2.900.700 2-1.100 2.700-2.200c.500-.700.900-1.500 1.100-2.300-1.400-.600-2.400-2-2.400-3.800z"/><path d="M14.500 5.200c.600-.800 1-1.800.9-2.900-.900.100-2 .600-2.600 1.400-.600.700-1.100 1.700-.900 2.700 1 .100 2-.500 2.600-1.200z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/>',
  bolt: '<path d="M13 3 5 13.500h6L10 21l9-11h-6z"/>',
  chat: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v8a2.500 2.500 0 0 1-2.500 2.500H11l-5 4v-4A2.500 2.500 0 0 1 4 14.500z"/>',
  lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>',
  clip: '<path d="M20 11.500 12.500 19a5 5 0 0 1-7-7l8-8a3.300 3.300 0 0 1 4.700 4.700l-8 8a1.700 1.700 0 0 1-2.400-2.400l7.200-7.200"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 17.500h2"/>',
  alert: '<path d="M12 4 2.800 19.500h18.400z"/><path d="M12 10v4.500M12 17h.01"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.600 2H4.400z"/><path d="M10 20.500a2.100 2.100 0 0 0 4 0"/>',
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
/* значок сервера у названия: два блока стойки, огоньки мягко мигают по очереди; цвет — состояние подписки */
// знак логотипа: лаймовые ленты перекрашены в цвет статуса (brand/mark-*.png), свечение того же цвета
const MARK = { '184, 243, 60': 'lime', '255, 178, 63': 'amber', '255, 77, 94': 'red', '150, 150, 160': 'grey' };
const srvIc = g => `<i class="b-ic" style="--glow:${g}"><img src="brand/mark-${MARK[g] || 'lime'}.png" alt="" draggable="false"></i>`;
// название рядом со знаком: «LAYER TEAM» — фирменной надписью из логотипа (картинкой, в его шрифте), любое другое имя — текстом.
// Знак крупнее надписи: логотип всегда главный, текст — подпись к нему
const brandWm = n => String(n || '').trim().toUpperCase() === 'LAYER TEAM' ? `<img class="b-wm" src="brand/wordmark.png" alt="${esc(n)}" draggable="false">` : `<span class="b-wm">${esc(n)}</span>`;

/* флаги — простые SVG (эмодзи-флаги не используем) */
const FL = {
  h3: (a, b, c) => `<rect width="24" height="8" fill="${a}"/><rect y="8" width="24" height="8" fill="${b}"/><rect y="16" width="24" height="8" fill="${c}"/>`,
  v3: (a, b, c) => `<rect width="8" height="24" fill="${a}"/><rect x="8" width="8" height="24" fill="${b}"/><rect x="16" width="8" height="24" fill="${c}"/>`,
  cross: (bg, c, c2) => `<rect width="24" height="24" fill="${bg}"/><rect x="6.500" width="5" height="24" fill="${c}"/><rect y="9.500" width="24" height="5" fill="${c}"/>` + (c2 ? `<rect x="8" width="2" height="24" fill="${c2}"/><rect y="11" width="24" height="2" fill="${c2}"/>` : ''),
};
const FLAGS = {
  FI: FL.cross('#fff', '#002f6c'), SE: FL.cross('#006aa7', '#fecc02'), NO: FL.cross('#ba0c2f', '#fff', '#00205b'), DK: FL.cross('#c8102e', '#fff'),
  NL: FL.h3('#ae1c28', '#fff', '#21468b'), DE: FL.h3('#000', '#dd0000', '#ffce00'), RU: FL.h3('#fff', '#0039a6', '#d52b1e'),
  EE: FL.h3('#0072ce', '#000', '#fff'), LT: FL.h3('#fdb913', '#006a44', '#c1272d'), AT: FL.h3('#ed2939', '#fff', '#ed2939'),
  AM: FL.h3('#d90012', '#0033a0', '#f2a800'), LV: `<rect width="24" height="24" fill="#9e3039"/><rect y="9.600" width="24" height="4.800" fill="#fff"/>`,
  PL: `<rect width="24" height="12" fill="#fff"/><rect y="12" width="24" height="12" fill="#dc143c"/>`,
  FR: FL.v3('#0055a4', '#fff', '#ef4135'), IT: FL.v3('#009246', '#fff', '#ce2b37'),
  CH: `<rect width="24" height="24" fill="#d52b1e"/><rect x="10" y="5.500" width="4" height="13" fill="#fff"/><rect x="5.500" y="10" width="13" height="4" fill="#fff"/>`,
  CZ: `<rect width="24" height="12" fill="#fff"/><rect y="12" width="24" height="12" fill="#d7141a"/><path d="M0 0l12 12L0 24z" fill="#11457e"/>`,
};
let RN = null; try { RN = new Intl.DisplayNames(['ru'], { type: 'region' }); } catch (e) { /* старый браузер */ }
const countryName = sv => { let n = sv.country_name; try { if (RN && sv.country) n = RN.of(sv.country) || n; } catch (e) { /* неизвестный код */ } return n || 'не определена'; };
const flag = cc => FLAGS[cc] ? `<svg class="flag" viewBox="0 0 24 24">${FLAGS[cc]}</svg>` : `<span class="flag" style="display:grid;place-items:center;color:var(--dim)">${ic('globe', 'xs')}</span>`;

/* ---------------- утилиты ---------------- */
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const durW = ms => { const d = ms / 864e5; if (d >= 1) { const n = Math.round(d); return `${n} ${daysW(n)}`; } const h = Math.max(1, Math.round(ms / 36e5)); return `${h} ${plural(h, 'час', 'часа', 'часов')}`; };
const dLong = ms => { if (!ms) return 'без срока'; const d = new Date(ms); return `${d.getDate()} ${MONTHS[d.getMonth()]}` + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const dShort = ms => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}`; };
const dTime = ms => { const d = new Date(ms); return `${dShort(ms)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); };
const devW = n => plural(n, 'устройство', 'устройства', 'устройств');
const daysW = n => plural(n, 'день', 'дня', 'дней');
const rub = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
/* Цифры-барабаны: каждая цифра прокручивается к новому значению. key — «место» числа на экране:
   при повторной отрисовке с тем же key цифры крутятся от прошлого значения; fresh — всегда от нулей. */
const ROLL = {};
function roll(key, n, fresh) {
  const str = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const prev = (!fresh && ROLL[key]) || ''; ROLL[key] = str;
  const pd = prev.replace(/\D/g, ''), nd = str.replace(/\D/g, '').length; let di = 0;
  return `<span class="roll" aria-label="${str}">` + [...str].map(ch => {
    if (!/\d/.test(ch)) return `<span class="rs">${ch}</span>`;
    const fromCh = pd[pd.length - (nd - di)]; const from = fromCh === undefined ? 0 : +fromCh; const i = di++;
    return `<span class="rd"><span class="rc" data-to="${ch}" style="transform:translateY(-${from * 10}%);transition-delay:${(nd - 1 - i) * 45}ms">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></span>`;
  }).join('') + '</span>';
}
const rubR = (key, n, fresh) => roll(key, n, fresh) + ' ₽';
let rollT = 0;
new MutationObserver(() => { clearTimeout(rollT); rollT = setTimeout(() =>
  document.querySelectorAll('.rc:not(.go)').forEach(c => { c.getBoundingClientRect(); c.classList.add('go'); c.style.transform = `translateY(-${c.dataset.to * 10}%)`; }), 30);
}).observe(document.documentElement, { childList: true, subtree: true });
const bytes = n => n > 1e9 ? (n / 1073741824).toFixed(1) + ' ГБ' : n > 1e6 ? (n / 1048576).toFixed(0) + ' МБ' : n ? Math.round(n / 1024) + ' КБ' : '0';
const haptic = (t = 'light') => { try { PF.haptic(t); } catch (e) { /* нет */ } };
let toastT;
function toast(msg, icon) {
  const t = $('#toast'); t.innerHTML = (icon ? ic(icon, 's') : '') + esc(msg); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
const fail = e => { haptic('err'); toast(e.message || String(e), 'alert'); };
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  haptic('ok'); toast('Скопировано', 'check');
}
function tone(sub) { /* цвет состояния: свечение и кольцо */
  if (!sub || !sub.has_key) return '150, 150, 160';
  if (!sub.active) return '255, 77, 94';
  if (sub.unlim) return '184, 243, 60';
  if (sub.days_left <= 3) return '255, 178, 63';
  return '184, 243, 60';
}
function ring(left, total, big, glow, from, uw = daysW, extra = '') {   // from — «от Игоря» под цифрой (подарочный срок); uw — слово к числу (дни, часы); extra — строка под ним
  const size = big ? 236 : 40, sw = big ? 14 : 4, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const inf = left === null;
  const frac = inf ? 1 : total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return `<div class="ring ${big ? '' : 'mini'}" style="--glow:${glow}">
    <svg viewBox="0 0 ${size} ${size}"><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"/>
    <circle class="bar" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - frac)}"/></svg>
    <div class="mid num">${inf ? (big ? `<div class="big">∞</div><div class="unit">без срока</div>` : '<span class="inf">∞</span>') : big ? `<div class="big">${roll('ring', left, true)}</div><div class="unit">${uw(left)} осталось</div>${from ? `<div class="from">от ${esc(from)}</div>` : ''}${extra}` : left}</div></div>`;
}
const animateRings = root => requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll('.ring .bar').forEach(b => { b.style.strokeDashoffset = b.dataset.off; })));
const row = (icon, title, sub, right, act, extra = '') => `<${act ? 'button' : 'div'} class="row" ${act ? `data-act="${act}"` : ''} ${extra}>
  <span class="ic ${Array.isArray(icon) ? icon[1] : ''}">${ic(Array.isArray(icon) ? icon[0] : icon)}</span><span class="tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>
  ${right !== '' && right != null ? `<span class="val">${right}</span>` : ''}${act ? `<span class="chev">${ic('chev', 's')}</span>` : ''}</${act ? 'button' : 'div'}>`;

/* ---------------- каркас ---------------- */
/* У клиента нет вкладок: всё, что ему нужно, — на одном экране. У администратора внизу только его работа. */
const TABS = [
  { id: 'today', icon: 'home', label: 'Сегодня' }, { id: 'clients', icon: 'users', label: 'Клиенты' },
  { id: 'news', icon: 'mega', label: 'Рассылка' }, { id: 'chats', icon: 'chat', label: 'Чаты' }, { id: 'settings', icon: 'gear', label: 'Настройки' },
];
const isAdm = () => !!(S.me && S.me.user.is_admin);
function renderTabs() {
  const adm = isAdm();
  document.body.classList.toggle('solo', !adm);
  if (!adm) { $('#tabbar').innerHTML = ''; return; }
  const o = S.overview || {}, dot = { today: o.pending && o.pending.length, chats: o.support_unread };
  $('#tabbar').innerHTML = TABS.map(t => `<button class="${S.tab === t.id ? 'on' : ''}" data-act="tab" data-id="${t.id}" aria-label="${t.label}">${ic(t.icon)}<span>${t.label}</span>${dot[t.id] ? '<i class="dot"></i>' : ''}</button>`).join('');
}
const SCREENS = { home: el => scrHome(el), today: el => scrToday(el), clients: el => pgUsers(el), news: el => pgNews(el), chats: el => pgTickets(el), settings: el => pgHub(el) };
function go(tab, quiet) {
  if (!SCREENS[tab] || (tab === 'home') === isAdm()) tab = isAdm() ? 'today' : 'home';
  S.tab = tab; if (!quiet) haptic(); renderTabs(); dock('');
  $('#view').innerHTML = `<div class="screen${quiet ? ' quiet' : ''}" id="scr"><div class="pg"></div></div>`;
  SCREENS[tab]($('#scr .pg'));
  if (APP) appTab(tab);
  $('#glow').style.setProperty('--glow', isAdm() ? (tab === 'today' ? srvGlow() : '120, 130, 160') : clientGlow());
  $('#glow').style.opacity = tab === 'home' || tab === 'today' ? 1 : .45;
}
/* Кнопка внизу экрана: появляется, только когда от человека что-то нужно */
function dock(html) {
  let d = $('#dock'); if (!d) { d = document.createElement('div'); d.id = 'dock'; $('#app').appendChild(d); }
  d.innerHTML = html; document.body.classList.toggle('has-dock', !!html);
}
function push(render, title) {
  const el = document.createElement('div'); el.className = 'screen';
  el.innerHTML = `<div class="nav"><button class="round" data-act="pop" aria-label="Назад">${ic('back')}</button><span></span></div><div class="pg"></div>`;
  $('#stack').appendChild(el); S.stack.push({ el, render });
  render(el.querySelector('.pg')); syncBack(); haptic();
  return el;
}
function pop() {
  const top = S.stack.pop(); if (!top) return;
  top.el.classList.add('out'); setTimeout(() => top.el.remove(), 260); syncBack();
  const below = S.stack[S.stack.length - 1];
  if (below) below.render(below.el.querySelector('.pg')); else if (S.tab !== 'news') go(S.tab, true);
}
const repaint = () => { const t = S.stack[S.stack.length - 1]; if (t) t.render(t.el.querySelector('.pg')); else go(S.tab); };

/* ---------------- потянуть вниз — обновить (как в приложениях) ----------------
   Тянем экран вниз, когда он прокручен до верха: содержимое едет за пальцем с упругостью, сверху растёт кружок;
   дотянул до порога — щелчок вибрацией; отпустил — кружок крутится, данные экрана берутся заново (без кэша). */
const PTR = { on: false, busy: false, lock: '', armed: false, x0: 0, y0: 0, d: 0, sc: null, pg: null, ind: null };
const PTR_AT = 64, PTR_HOLD = 56;
function ptrBlocked() {
  return PTR.busy || SH.open || $('#guide').classList.contains('open') || !!$('#flow.open') || !!$('#intro.open') || !!$('#gsend.open') || $('#zoom').classList.contains('open');
}
function ptrInit() {
  const ind = document.createElement('div'); ind.id = 'ptr';
  ind.innerHTML = '<svg viewBox="0 0 36 36"><circle class="tr" cx="18" cy="18" r="13"/><circle class="arc" cx="18" cy="18" r="13"/></svg>';
  document.body.appendChild(ind); PTR.ind = ind;
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || ptrBlocked()) return;
    const t = S.stack[S.stack.length - 1], sc = t ? t.el : $('#scr');
    if (!sc || sc.scrollTop > 0 || !sc.contains(e.target)) return;
    for (let n = e.target; n && n !== sc; n = n.parentElement) if (n.scrollTop > 0) return;   // своя прокрутка внутри
    const pg = sc.querySelector('.pg'); if (!pg) return;
    const nav = sc.querySelector(':scope > .nav');
    ind.style.top = Math.round(nav ? nav.getBoundingClientRect().bottom : pg.getBoundingClientRect().top - 8) + 'px';
    Object.assign(PTR, { on: true, lock: '', armed: false, d: 0, sc, pg, x0: e.touches[0].clientX, y0: e.touches[0].clientY });
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!PTR.on) return;
    const dx = e.touches[0].clientX - PTR.x0, dy = e.touches[0].clientY - PTR.y0;
    if (!PTR.lock) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      PTR.lock = dy > 0 && Math.abs(dy) > Math.abs(dx) && PTR.sc.scrollTop <= 0 ? 'y' : 'no';
      if (PTR.lock === 'y') { PTR.pg.style.transition = 'none'; PTR.pg.style.position = 'relative'; ind.style.transition = 'none'; }
    }
    if (PTR.lock !== 'y') return;
    e.preventDefault();
    const d = Math.min(130, Math.max(0, dy) * .5);   // упругость: экран идёт вдвое медленнее пальца
    PTR.d = d; ptrDraw(d);
    if (d >= PTR_AT && !PTR.armed) { PTR.armed = true; haptic('light'); } else if (d < PTR_AT - 8) PTR.armed = false;
  }, { passive: false });
  const end = () => {
    if (!PTR.on) return; PTR.on = false;
    if (PTR.lock === 'y') PTR.armed ? ptrRun() : ptrBack();
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
}
/* ---------------- свайп от левого края — назад (как в iOS) ----------------
   Палец с самого края (24px) вправо: верхний экран едет за пальцем; дальше трети ширины или быстрый жест — экран
   уходит и открывается предыдущий, иначе возвращается на место. На Android край забирает системный жест «назад» —
   он и так приходит в backAct. */
const SWB = { on: false, lock: '', x0: 0, y0: 0, t0: 0, d: 0, el: null };
function swbInit() {
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || !S.stack.length || ptrBlocked()) return;   // «потянуть вниз» тоже ловит касание — он отпустит, когда жест окажется боковым
    const x = e.touches[0].clientX; if (x > 24) return;
    Object.assign(SWB, { on: true, lock: '', x0: x, y0: e.touches[0].clientY, t0: performance.now(), d: 0, el: S.stack[S.stack.length - 1].el });
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!SWB.on) return;
    const dx = e.touches[0].clientX - SWB.x0, dy = e.touches[0].clientY - SWB.y0;
    if (!SWB.lock) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      SWB.lock = dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'x' : 'no';
      if (SWB.lock === 'x') { SWB.el.style.animation = 'none'; SWB.el.style.transition = 'none'; PTR.on = false; }
    }
    if (SWB.lock !== 'x') return;
    e.preventDefault();
    SWB.d = Math.max(0, dx); SWB.el.style.transform = `translateX(${SWB.d}px)`;
  }, { passive: false });
  const end = () => {
    if (!SWB.on) return; SWB.on = false;
    if (SWB.lock !== 'x') return;
    const el = SWB.el, v = SWB.d / Math.max(1, performance.now() - SWB.t0);
    if (SWB.d > innerWidth / 3 || (v > .45 && SWB.d > 40)) {
      el.style.transition = 'transform .22s cubic-bezier(.2, .7, .3, 1)'; el.style.transform = 'translateX(100%)';
      setTimeout(() => { if (S.stack.length && S.stack[S.stack.length - 1].el === el) pop(); }, 210);
    } else {
      el.style.transition = 'transform .32s var(--ease)'; el.style.transform = '';
      setTimeout(() => { el.style.transition = ''; }, 340);
    }
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
}
function ptrDraw(d) {
  const p = Math.min(1, d / PTR_AT), ind = PTR.ind;
  PTR.pg.style.top = d ? d + 'px' : '';   // top, а не transform: иначе кнопка «+» (position: fixed внутри страницы) едет вместе со списком
  ind.style.opacity = Math.max(0, Math.min(1, (d - 8) / 28));
  ind.style.transform = `translateY(${d / 2 - 18}px) scale(${.7 + .3 * p}) rotate(${p * 300}deg)`;
  ind.querySelector('.arc').style.strokeDashoffset = 82 - 64 * p;
  ind.classList.toggle('ready', p >= 1);
}
async function ptrRun() {
  PTR.busy = true; const pg = PTR.pg, ind = PTR.ind;
  pg.style.transition = 'top .32s var(--ease)'; pg.style.top = PTR_HOLD + 'px';
  ind.style.transition = 'transform .32s var(--ease), opacity .2s'; ind.style.transform = `translateY(${PTR_HOLD / 2 - 18}px)`;
  ind.querySelector('.arc').style.strokeDashoffset = ''; ind.classList.add('run');
  const t0 = Date.now();
  try {
    try { Object.keys(localStorage).filter(k => k.startsWith('m1:')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* нет */ }
    S.users = null;
    await (S.me && S.me.guest ? (S.meSaved ? null : appGuest()) : reloadMe());   // гость «для примера» в превью — данные не трогаем
    const t = S.stack[S.stack.length - 1];
    if (t) await t.render(t.el.querySelector('.pg'));
    else if (SCREENS[S.tab]) await SCREENS[S.tab](pg);   // тот же экран, без анимации смены вкладки
  } catch (e) { fail(e); }
  await new Promise(r => setTimeout(r, Math.max(0, 650 - (Date.now() - t0))));   // кружок виден хотя бы мгновение
  haptic('sel'); ptrBack(); PTR.busy = false;
}
function ptrBack() {
  const pg = PTR.pg, ind = PTR.ind;
  if (pg) { pg.style.transition = 'top .4s var(--ease)'; pg.style.top = '0px'; setTimeout(() => { pg.style.transition = ''; pg.style.top = ''; pg.style.position = ''; }, 420); }
  ind.style.transition = 'transform .4s var(--ease), opacity .25s';
  ind.style.opacity = 0; ind.style.transform = 'translateY(-18px) scale(.6)';
  ind.classList.remove('ready'); setTimeout(() => ind.classList.remove('run'), 260);
}
function syncBack() { PF.back(!!(S.stack.length || $('#guide').classList.contains('open') || $('#flow.open') || $('#gsend.open'))); }
/* «Назад» (кнопка Telegram и системная в APK): закрыть верхнее. false — закрывать нечего (APK тогда сворачивается) */
function backAct() {
  if ($('#scan.open')) { scanClose(); return true; }
  if ($('#intro.open')) { introClose(); return true; }
  if ($('#gsend.open')) { gsClose(); return true; }
  if ($('#zoom').classList.contains('open')) { A['zoom-close'](); return true; }
  if ($('#sheet').classList.contains('open')) { sheetClose(); return true; }
  if ($('#guide').classList.contains('open')) { G.full ? amFull(false) : A['g-prev'](); return true; }
  if ($('#flow.open')) { flowBack(); return true; }
  if (S.stack.length) { pop(); return true; }
  if (APP && S.me && S.me.guest && S.noCode) { S.noCode = false; go('home', true); return true; }   // с главного экрана гостя — назад к коду
  if (S.loginSim) { appHomeBack(); return true; }   // превью APK: показанный для примера экран входа
  return false;
}
/* ---------------- шторка снизу ----------------
   Как в приложениях: тянется за полоску и шапку (пальцем и мышкой), встаёт на высоты «по содержимому», «половина», «весь экран»,
   резиново упирается сверху, смахивается вниз с той скоростью, с какой её бросили. Прокручивается только содержимое — полоска
   и шапка на месте; крупный заголовок при прокрутке сворачивается в маленький в шапке. Чем выше шторка, тем глубже уходит экран под ней. */
const SH = { open: false, h: 0, v: 0, H: 0, off: 0, full: 0, fit: 0, need: 0, det: [], raf: 0, drag: null, target: 0, moved: 0, ro: null };
const shP = () => $('#sheet-panel');
const clamp01 = x => Math.max(0, Math.min(1, x));
const hapticSel = () => { try { PF.haptic('sel'); } catch (e) { /* нет */ } };
const shMax = () => SH.det[SH.det.length - 1] || SH.fit;
const shNear = x => SH.det.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a, SH.det[0]);
function shMeasure() {
  const vv = window.visualViewport, p = shP(), head = p.querySelector('.sh-head'), body = p.querySelector('.sh-body');
  if (!head) return;
  SH.H = vv ? vv.height : innerHeight; SH.off = vv ? vv.offsetTop : 0;
  const top = ($('#sheet .sh-probe') || {}).offsetHeight || 0;
  SH.full = Math.round(SH.H - top - 10);
  p.style.height = (SH.full + 400) + 'px';                       // запас ниже экрана: при вытягивании вверх снизу не видно пустоты
  body.style.height = (SH.full - head.offsetHeight) + 'px';
  SH.need = head.offsetHeight + p.querySelector('.sh-in').offsetHeight;
  let fit = Math.min(SH.full, SH.need);
  if (fit > SH.full - 64) fit = SH.full;
  const d = [fit];
  if (fit < SH.full && fit >= SH.H * .42) d.push(SH.full);       // высокую шторку можно вытянуть на весь экран
  if (fit >= SH.H * .72) d.unshift(Math.round(SH.H * .5));       // и опустить до половины — сверху будет видно экран под ней
  SH.fit = fit; SH.det = d;
}
function shRender() {
  const h = SH.h, app = $('#app');
  shP().style.transform = `translate3d(0, ${(SH.off + SH.H - h).toFixed(1)}px, 0)`;
  // липкий низ (.sh-foot): низ прокрутки шторки на SH.full - h ниже экрана — держим кнопки у видимого края; при закрытии (ниже
  // первой высоты) отступ замирает, и кнопки уезжают вместе со шторкой
  if (SH.foot) SH.foot.style.bottom = Math.max(0, SH.full - Math.max(h, SH.det[0] || 0)).toFixed(1) + 'px';
  const from = SH.H * .55, deep = SH.full > from ? clamp01((h - from) / (SH.full - from)) : 0;
  $('#sheet .scrim').style.opacity = (clamp01(h / (SH.det[0] || SH.fit || 1)) * (.45 + .2 * deep)).toFixed(3);
  if (deep > .002) {
    app.style.transformOrigin = '50% 0'; app.style.overflow = 'hidden';
    app.style.transform = `translate3d(0, ${(deep * 10).toFixed(1)}px, 0) scale(${(1 - .055 * deep).toFixed(4)})`;
    app.style.borderRadius = (deep * 18).toFixed(1) + 'px';
  } else if (app.style.transform) app.style.transform = app.style.borderRadius = app.style.overflow = '';
}
/* пружина: продолжает движение с той скоростью, с какой отпустили палец, и мягко встаёт на место */
function shTo(target, v0, done, firm) {
  cancelAnimationFrame(SH.raf); SH.target = target;
  if (typeof v0 === 'number') SH.v = v0;
  const fin = () => { SH.h = Math.max(0, target); SH.v = 0; SH.raf = 0; shRender(); done && done(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return fin();
  const k = firm ? 420 : 250, c = 2 * Math.sqrt(k) * (firm ? 1 : .88);
  let last = performance.now();
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const n = Math.max(1, Math.ceil(dt / .004)), s = dt / n;
    for (let i = 0; i < n; i++) { SH.v += (-k * (SH.h - target) - c * SH.v) * s; SH.h += SH.v * s; }
    if ((target < 0 && SH.h <= 0) || (Math.abs(SH.h - target) < .5 && Math.abs(SH.v) < 10)) return fin();
    shRender(); SH.raf = requestAnimationFrame(step);
  };
  SH.raf = requestAnimationFrame(step);
}
function sheet(html) {
  const p = shP(), s = $('#sheet'), was = SH.open;
  if (!$('#sheet .sh-probe')) s.insertAdjacentHTML('afterbegin', '<i class="sh-probe"></i>');
  p.innerHTML = `<div class="sh-head"><div class="grab"></div><div class="sh-title"></div></div><div class="sh-body"><div class="sh-in">${html}</div></div>`;
  const h2 = p.querySelector('.sh-in h2');
  p.querySelector('.sh-title').textContent = h2 ? h2.textContent.trim() : '';
  p.querySelector('.sh-body').addEventListener('scroll', shScroll, { passive: true });
  SH.foot = p.querySelector('.sh-foot');   // главные кнопки окна прибиты к низу шторки (окно друзей: «Подарить неделю» + копировать)
  s.classList.add('open'); SH.open = true; SH.drag = null;
  if (!was) { SH.h = 0; SH.v = 0; }
  shMeasure(); shRender(); shTo(SH.fit);
  if (window.ResizeObserver) { SH.ro && SH.ro.disconnect(); SH.ro = new ResizeObserver(shRefit); SH.ro.observe(p.querySelector('.sh-in')); }
  haptic();
}
function sheetClose(v) {
  if (!SH.open) return;
  SH.open = false; SH.drag = null; SH.ro && SH.ro.disconnect();
  const a = document.activeElement; if (a && shP().contains(a)) a.blur();
  shTo(-24, typeof v === 'number' ? v : 0, () => {
    if (SH.open) return;
    $('#sheet').classList.remove('open', 'dragging'); gstStop();   // сцена подарка в шапке окна: рамка прячется и замирает (если её не забрала сцена отправки)
    const app = $('#app'); app.style.transform = app.style.borderRadius = app.style.overflow = '';
  }, true);
}
/* содержимое поменялось (появилась ошибка, открылся блок) или экран сменил высоту (клавиатура) — шторка подстраивается */
function shRefit() {
  if (!SH.open) return;
  const wasFit = Math.abs(SH.target - SH.fit) < 1, t = SH.target;
  shMeasure();
  if (SH.drag && SH.drag.active) return;
  const goal = wasFit ? SH.fit : shNear(t);
  if (Math.abs(goal - SH.h) > .5 || Math.abs(goal - SH.target) > .5) shTo(goal); else shRender();
  const a = document.activeElement; if (a && a.matches('input, textarea, [contenteditable]')) setTimeout(() => shReveal(a), 320);
}
function shReveal(el) {   // поле ввода целиком в видимой части шторки (над клавиатурой)
  const b = shP().querySelector('.sh-body'); if (!SH.open || !b || !el || !b.contains(el)) return;
  const r = el.getBoundingClientRect(), bottom = SH.off + SH.H - 12, top = b.getBoundingClientRect().top + 8;
  if (r.bottom > bottom) b.scrollTop += r.bottom - bottom; else if (r.top < top) b.scrollTop -= top - r.top;
}
function shScroll() {
  const p = shP(), b = p.querySelector('.sh-body'); if (!b) return;
  const h2 = b.querySelector('h2'), lim = h2 ? h2.offsetTop + h2.offsetHeight : 36;
  p.querySelector('.sh-head').style.setProperty('--t', clamp01((b.scrollTop - lim + 24) / 24).toFixed(3));
}
/* жесты: за шапку — всегда; по содержимому — вниз, когда оно прокручено к началу, и вверх, пока шторка не на максимуме */
function shStart(x, y, t, mouse) {
  if (!SH.open || t.closest('textarea, select, [contenteditable="true"], input[type=range]' + (mouse ? ', input' : ''))) return;
  SH.drag = { x0: x, y0: y, mouse, head: !!t.closest('.sh-head'), b: shP().querySelector('.sh-body'), decided: false, active: false, pts: [] };
}
function shMove(x, y) {
  const d = SH.drag; if (!d) return false;
  if (!d.decided) {
    const dx = x - d.x0, dy = y - d.y0;
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return false;
    d.decided = true;
    if (Math.abs(dx) > Math.abs(dy)) { SH.drag = null; return false; }          // горизонтальная лента — пусть листается
    const canScroll = d.b.scrollHeight > d.b.clientHeight + 1;
    if (!(d.head || (dy > 0 && d.b.scrollTop <= 0) || (dy < 0 && (SH.h < shMax() - 1 || !canScroll)))) { SH.drag = null; return false; }
    d.active = true; d.y0 = y; d.h0 = SH.h; cancelAnimationFrame(SH.raf); SH.raf = 0; SH.v = 0;
    $('#sheet').classList.add('dragging');
  }
  if (!d.active) return false;
  const max = shMax(); let h = d.h0 - (y - d.y0);
  if (h > max) h = max + (1 - 1 / ((h - max) * .55 / SH.H + 1)) * SH.H;   // выше максимума — тянется туго, как резинка
  SH.h = Math.max(0, h); shRender();
  const now = performance.now(); d.pts.push([now, SH.h]);
  while (d.pts.length > 2 && now - d.pts[0][0] > 100) d.pts.shift();
  return true;
}
function shEnd() {
  const d = SH.drag; SH.drag = null;
  if (!d || !d.active) return;
  $('#sheet').classList.remove('dragging'); SH.moved = performance.now();
  const p = d.pts, a = p[0], z = p[p.length - 1];
  const v = p.length > 1 && z[0] > a[0] && SH.moved - z[0] < 90 ? (z[1] - a[1]) / (z[0] - a[0]) * 1000 : 0;   // px/с, вверх — плюс
  const minD = SH.det[0], proj = SH.h + v * .2;
  if (proj < minD * .6 || (v < -1100 && SH.h < minD)) { haptic(); return sheetClose(v); }
  const goal = shNear(Math.min(proj, shMax()));
  if (goal !== shNear(d.h0)) hapticSel();
  shTo(goal, v);
}
(() => {
  const p = shP();
  p.addEventListener('touchstart', e => { if (e.touches.length === 1) shStart(e.touches[0].clientX, e.touches[0].clientY, e.target, false); else SH.drag = null; }, { passive: true });
  p.addEventListener('touchmove', e => { if (SH.drag && shMove(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  p.addEventListener('touchend', shEnd, { passive: true });
  p.addEventListener('touchcancel', shEnd, { passive: true });
  p.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) shStart(e.clientX, e.clientY, e.target, true); });
  addEventListener('pointermove', e => {
    const d = SH.drag; if (e.pointerType !== 'mouse' || !d || !d.mouse) return;
    if (!(e.buttons & 1)) return void shEnd();   // кнопку отпустили там, где мы этого не видели (над рамкой подарка, за окном)
    if (!shMove(e.clientX, e.clientY)) return;
    e.preventDefault();
    if (!d.cap) { d.cap = 1; try { p.setPointerCapture(e.pointerId); } catch (er) { /* нет */ } }   // захват — только когда тянем: клики по кнопкам шторки не ломаются
  });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && SH.drag && SH.drag.mouse) shEnd(); });
  p.addEventListener('lostpointercapture', e => { if (e.pointerType === 'mouse' && SH.drag && SH.drag.mouse) shEnd(); });
  // отпустили после перетаскивания над кнопкой — это не нажатие
  document.addEventListener('click', e => { if (performance.now() - SH.moved < 350 && e.target.closest('#sheet')) { e.preventDefault(); e.stopPropagation(); } }, true);
  // колёсико мыши: если содержимое не влезло, сначала шторка поднимается до следующей высоты, потом прокрутка
  p.addEventListener('wheel', e => {
    if (!SH.open || SH.drag || e.deltaY <= 0 || SH.need <= SH.target + 1) return;
    const up = SH.det.find(x => x > SH.target + 1); if (up) { e.preventDefault(); hapticSel(); shTo(up); }
  }, { passive: false });
  // начали вводить текст: если поле внизу за краем экрана — шторка поднимается, чтобы его было видно
  p.addEventListener('focusin', e => {
    if (!SH.open || !e.target.matches('input, textarea, [contenteditable]')) return;
    if (e.target.getBoundingClientRect().bottom > SH.off + SH.H - 8 && SH.target < shMax() - 1) shTo(shMax());
    setTimeout(() => shReveal(e.target), 320);
  });
  const vv = window.visualViewport; if (vv) vv.addEventListener('resize', shRefit); addEventListener('resize', shRefit);
})();
async function busy(btn, fn) {
  if (!btn || btn.disabled) return; const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try { await fn(); } catch (e) { fail(e); } finally { btn.disabled = false; btn.innerHTML = old; }
}
async function reloadMe() {
  S.me = await api('/api/me'); renderTabs();
  /* бейджи вкладок админа — в фоне: экран не ждёт лишний круг до сервера */
  if (S.me.user.is_admin) api('/api/admin/overview').then(ov => { S.overview = ov; renderTabs(); }).catch(() => { /* нет */ });
}

/* Файл туннелирования: скачиваем прямо из приложения; где Telegram этого не умеет — присылаем в чат */
/* умеет ли этот Telegram скачивать файл прямо из приложения (в браузере без Telegram — обычная загрузка) */
const canDl = () => PF.canDl();
const dlFile = (url, name) => PF.download(url, name);
async function splitGet() {
  if (!canDl()) {
    await api('/api/split/send', { method: 'POST' });
    toast('Файл отправлен в чат бота', 'send');
    return 'chat';
  }
  const d = await api('/api/split/link', { method: 'POST' });
  dlFile(d.url, d.name);
  toast('Файл скачивается', 'download');
  return 'dl';
}
const SPLIT_AFTER = { dl: 'Файл скачан на устройство. Загрузите его в AmneziaVPN — как, показано в инструкции.', chat: 'Файл уже в чате бота. Нажмите на него там и откройте в AmneziaVPN.' };
function splitCard() {
  const { sub, split } = S.me, g = S.me.guides.find(x => x.slug === 'split');
  if (!split.has_file || !(sub.active || S.me.user.is_admin)) return '';
  return `<div class="cap">Банки без VPN</div>
    <div class="filecard"><div class="fc-head"><span class="fc-ic">${ic('split')}</span>
        <div class="fc-t"><b>Список раздельного туннелирования</b><span>${split.ver ? `версия ${split.ver} · ` : ''}${split.updated ? 'обновлён ' + dShort(split.updated * 1000) : 'список сайтов для AmneziaVPN'}</span></div>
        ${split.seen ? '' : '<span class="badge" id="split-new">новый</span>'}</div>
      <button class="pill sm" data-act="split-send">${ic('download', 's')}Скачать</button>
      ${g && g.steps ? `<button class="lnk more-l" data-act="guide" data-slug="split">Инструкция</button>` : ''}</div>`;
}

/* ---------------- клиент ---------------- */
/* Экран зависит от состояния человека. Подсказки — только когда он делает что-то впервые.
   Сервер знает, когда каждое устройство последний раз было в сети, — по этому приложение понимает, что VPN уже работает. */
const KINDS = { phone: { ic: 'phone', t: 'Телефон', here: 'этом телефоне', acc: 'телефон' }, computer: { ic: 'monitor', t: 'Компьютер', here: 'этом компьютере', acc: 'компьютер' },
  tablet: { ic: 'phone', t: 'Планшет', here: 'этом планшете', acc: 'планшет' } };
const HERE = PLATFORM === 'desktop' ? 'computer' : 'phone';
const devIc = d => (KINDS[d.kind] || KINDS.phone).ic;
const LS = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* без хранилища */ } } };
const myDev = () => +LS.get('myDev') || 0;
const ONLINE_MS = 5 * 60 * 1000;
const devSt = d => d.last && Date.now() - d.last < ONLINE_MS ? 'on' : d.used ? 'was' : 'new';
function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 60) return `${Math.max(1, m)} мин назад`;
  const d = new Date(ms), t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === new Date().toDateString()) return 'сегодня в ' + t;
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return 'вчера в ' + t;
  return dLong(ms);
}
const devLine = d => ({ on: '<i class="dot-s on"></i>в сети', was: '<i class="dot-s"></i>в сети ' + ago(d.last), new: '<i class="dot-s new"></i>ещё не подключено' })[devSt(d)];
const guideHas = slug => { const g = S.me.guides.find(x => x.slug === slug); return !!(g && g.steps); };
// компьютер — сразу установщик последней версии под эту систему; Android без Google Play — сразу APK под версию Android
const AMZ_OS = /Mac/i.test(navigator.userAgent) ? 'mac' : /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? 'linux' : 'windows';
const AMZ_AND = (+((navigator.userAgent.match(/Android (\d+)/) || [])[1]) || 11) >= 11 ? 'android11' : 'android9';
const amzUrl = os => SRV_ORIGIN() + '/dl/amnezia/' + os;
const STORE = {
  android: { url: 'https://play.google.com/store/apps/details?id=org.amnezia.vpn', t: 'Установить из Google Play', alt: [amzUrl(AMZ_AND), 'Нет Google Play? Скачать файлом'] },
  ios: { url: 'https://apps.apple.com/app/amneziavpn/id1600529900', t: 'Установить из App Store' },
  desktop: { url: amzUrl(AMZ_OS), t: 'Скачать AmneziaVPN' },
};

function cState() {
  const { sub, pending } = S.me;
  if (!sub.has_key) return pending ? 'pending' : 'new';
  if (sub.credit_until > Date.now()) return 'credit';   // «Я перевёл» — VPN уже работает, оплату проверяем
  if (sub.grace_until > Date.now()) return 'grace';     // срок кончился, льготные 48 ч — VPN работает
  if (sub.exp && sub.exp < Date.now()) return 'expired';
  if (!sub.active) return 'off';
  if (!sub.devices.some(d => d.used)) return 'fresh';
  return 'ok';
}
function clientGlow() {
  const st = cState(), sub = S.me.sub;
  if (st === 'expired' || st === 'off' || st === 'grace') return '255, 77, 94';
  if (st === 'new' || st === 'pending') return '150, 150, 160';
  if (st === 'credit') return '184, 243, 60';
  if (!sub.unlim && sub.days_left <= 7) return '255, 178, 63';
  return '184, 243, 60';
}
const tiersAll = () => [...new Set(S.me.tariffs.map(t => t.devices || 1))].sort((a, b) => a - b);
const tierList = n => S.me.tariffs.filter(t => (t.devices || 1) === n && t.days > 0).sort((a, b) => a.days - b.days);
const monthFrom = () => { const l = tierList(tiersAll()[0]); return l.length ? Math.min(...l.map(t => Math.round(t.price / t.days * 30))) : 0; };

function scrHome(el) {
  const { server, pending } = S.me, st = cState(), sub = S.me.sub;
  document.body.classList.toggle('ap-start', st === 'new' && appStartOn());
  if (st === 'ok' && !REDUCED) setTimeout(gxWarm, 700);
  const top = `<div class="nav"><div class="brand">${srvIc(clientGlow())}${brandWm(server.name)}</div><span class="nav-r"><span class="chip">${flag(server.country)}${esc(countryName(server))}</span>${ntOn() ? bellHtml() : ''}</span></div>`;
  if (st === 'new') return APP ? appHomeNew(el, top) : homeNew(el, top);
  if (st === 'pending') return homePending(el, top);
  el.innerHTML = top + heroBlock(st) + renewCta(st) + giftCta(st) + alertCard(st) + gpBlock() + devicesBlock(st) + extrasBlock(st);   // без плашек-статусов (решение владельца)
  animateRings(el); crTick(st);
  const soon = st === 'ok' && !sub.unlim && sub.days_left <= 7;
  if (st === 'fresh') dock(`<button class="pill" data-act="flow-start">${ic('bolt', 's')}Подключить VPN</button>`);
  else if (pending) dock('');
  else if (st === 'expired' || st === 'grace' || soon) dock(renewBtn());
  else if (st === 'off') dock(`<button class="pill dark" data-act="support">${ic('chat', 's')}Написать в поддержку</button>`);
  if (APP) appHome(el, st);   // APK: вместо «Подключить VPN» по инструкции — одна кнопка «Включить VPN»
  if (st === 'ok') giftNudge();
}

/* Главное для клиента — сколько дней осталось: большое кольцо, как было. Под ним — работает ли VPN прямо сейчас. */
function heroBlock(st) {
  const { sub, pending } = S.me, g = clientGlow();
  if (st === 'credit' || st === 'grace') {   // VPN работает сверх оплаченного: «в долг» до проверки или льготные 48 ч
    const cr = st === 'credit', n = cr ? sub.days_left + ((pending && pending.days) || 0) : Math.max(1, Math.ceil((sub.grace_until - Date.now()) / 36e5));
    const clock = cr ? `<div class="cr">${ic('clock', 'xs')}<span class="cr-t">${crLeft()}</span></div>` : '';   // маленькие часы до проверки — на кольце
    return `<div class="hero" style="--glow:${g}"><span class="halo h3"></span><span class="halo h2"></span><span class="halo h1"></span>
      <div class="ring-w">${ring(n, cr ? n : 48, true, g, '', cr ? daysW : hoursW, clock)}</div></div>
    <div class="status"><b>${cr ? 'Проверяем оплату' : 'Подписка закончилась'}</b><span>${cr ? (pending ? `${esc(pending.title)} · ${rub(pending.amount)}` : '') : dLong(sub.exp)}</span></div>`;
  }
  const left = sub.unlim ? null : st === 'expired' || st === 'off' ? 0 : sub.days_left;
  let title, hint;
  if (st === 'expired') { title = S.me.user.gift_from ? 'Подарочная неделя закончилась' : 'Подписка закончилась'; hint = dLong(sub.exp); }
  else if (st === 'off') { title = 'Доступ приостановлен'; hint = ''; }
  else if (sub.unlim) { title = 'Доступ без срока'; hint = ''; }
  else if (S.me.user.gift_from) { title = 'Неделя в подарок'; hint = `от ${esc(S.me.user.gift_from)} · до ${dLong(sub.exp)}`; }
  else if (GP() && GP().from) { title = sub.days_left <= 7 ? 'Скоро закончится' : 'Подписка в подарок'; hint = 'Оплачено до ' + dLong(sub.exp); }
  else if (S.me.gift && S.me.gift.free) { title = 'Бесплатно за друзей'; hint = 'Пока с вами ' + S.me.gift.paid + ' ' + plural(S.me.gift.paid, 'друг', 'друга', 'друзей') + ' с подпиской'; }
  else if (sub.days_left <= 7) { title = 'Скоро закончится'; hint = 'Оплачено до ' + dLong(sub.exp); }
  else { title = 'Подписка активна'; hint = 'Оплачено до ' + dLong(sub.exp); }
  // проблема со списком сайтов — прямо на кольце, чтобы её нельзя было не заметить
  const iss = st === 'ok' ? splitIssue() : '';
  const flag = iss ? `<button class="ring-flag ${iss === 'new' ? 'warn' : 'dng'}" data-act="split-open">${ic('alert', 's')}${({ block: 'Скачайте новый список', load: 'Загрузите список в AmneziaVPN', new: 'Вышел новый список' })[iss]}</button>` : '';
  return `<div class="hero" style="--glow:${g}"><span class="halo h3"></span><span class="halo h2"></span><span class="halo h1"></span>
      <div class="ring-w">${ring(left, sub.total_days, true, g, (st === 'ok' || st === 'fresh') && !sub.unlim && GP() ? GP().from : '')}${flag}</div></div>
    <div class="status"><b>${title}</b><span>${hint}</span></div>`;
}
const hoursW = n => plural(n, 'час', 'часа', 'часов');
/* «в долг»: сколько осталось до проверки — часы:минуты на кольце, тикают раз в 20 с */
const crLeft = () => { const m = Math.max(0, Math.floor(((S.me.sub.credit_until || 0) - Date.now()) / 6e4)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
function crTick(st) {
  clearInterval(S.crT); if (st !== 'credit') return;
  S.crT = setInterval(() => { const t = $('.cr-t'); if (!t) return clearInterval(S.crT); t.textContent = crLeft(); }, 20000);
}
const renewBtn = (cls = '') => { const l = tierList(S.me.sub.max_devices), m = l.length ? Math.min(...l.map(t => Math.round(t.price / t.days * 30))) : 0;   // «от» — самая выгодная цена месяца (обычно у самого длинного срока), правило владельца
  return `<button class="pill ${cls}" data-act="renew">${S.me.user.gift_from ? 'Оформить подписку' : 'Продлить'}${m ? ' от ' + rub(m) + '/мес' : ''}</button>`; };
// APK в льготе: внизу — кнопка VPN (он ещё работает), «Продлить» — под кругом
const renewCta = st => APP && st === 'grace' && appVpnOk() ? `<div class="renew-cta">${renewBtn()}</div>` : '';
/* Понятные названия вместо адресов: online.sberbank.ru → Сбербанк */
const SITES = { sberbank: 'Сбербанк', sber: 'Сбербанк', gosuslugi: 'Госуслуги', ozon: 'Ozon', wildberries: 'Wildberries', wb: 'Wildberries', tinkoff: 'Т-Банк',
  tbank: 'Т-Банк', vtb: 'ВТБ', alfabank: 'Альфа-Банк', gazprombank: 'Газпромбанк', raiffeisen: 'Райффайзенбанк', sovcombank: 'Совкомбанк', pochtabank: 'Почта Банк',
  rshb: 'Россельхозбанк', psbank: 'ПСБ', mkb: 'МКБ', open: 'Открытие', nalog: 'Налоговая', avito: 'Авито', yandex: 'Яндекс', ya: 'Яндекс', vk: 'ВКонтакте',
  mts: 'МТС', megafon: 'МегаФон', beeline: 'Билайн', rzd: 'РЖД', kinopoisk: 'Кинопоиск', dzen: 'Дзен', rutube: 'Rutube', mos: 'mos.ru', mail: 'Mail.ru', imgsmail: 'Mail.ru', ok: 'Одноклассники',
  okcdn: 'Одноклассники', userapi: 'ВКонтакте', vkuser: 'ВКонтакте', vkontakte: 'ВКонтакте', ozone: 'Ozon', wbbasket: 'Wildberries', yastatic: 'Яндекс', '2gis': '2ГИС', hh: 'hh.ru' };
function siteName(h) {   // «api.vk.com (87.240.1.2)» → ВКонтакте; голый IP — '' (по нему не понять, что за сайт)
  h = String(h).split(' (')[0].trim().toLowerCase(); if (!h || /^[\d.]+$/.test(h)) return '';
  const p = h.replace(/^www\./, '').split('.'), base = p.length > 1 ? p[p.length - 2] : p[0]; return SITES[base] || p.slice(-2).join('.');
}
function siteList(items, n = 3) {   // адреса или {host, hits} → названия по убыванию отказов
  const sc = new Map();
  items.forEach(it => { const nm = siteName(it.host || it); if (nm) sc.set(nm, (sc.get(nm) || 0) + (it.hits || 1)); });
  return [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]).join(', ');
}
/* Список сайтов для банков: 'block' — сервер видел, что банки шли через VPN; 'new' — вышел новый список; '' — всё в порядке */
function splitIssue() {
  const { sub, split } = S.me;
  if (APP || !split.has_file || !sub.active) return '';   // в APK список сайтов не нужен: мимо VPN идут целые приложения
  if (!sub.split_ever && !(+LS.get('splitAt') > 0)) return '';   // раздельное туннелирование не настраивал — не напоминаем
  if (sub.block && sub.block.length) {
    if (sub.block_dl) return 'load';   // скачал, а сайты всё равно идут через VPN — значит, не загрузил файл в AmneziaVPN
    if (+LS.get('splitAt') < sub.block_last * 1000) return 'block';
  }
  return split.seen ? '' : 'new';
}
/* Работает ли VPN — по данным сервера: когда каждый ключ последний раз был в сети */

/* Одна подсказка за раз — самая важная. Если всё в порядке, её нет. */
function alertCard(st) {
  const { sub, pending, split } = S.me;
  const card = (cls, icon, title, text, acts) => `<div class="alert ${cls}"><span class="ic">${ic(icon)}</span><div class="tx"><b>${title}</b>${text ? `<span>${text}</span>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
  // подписка уже идёт — значит, это продление или доплата; первая оплата сюда не попадает (там свой экран ожидания)
  if (st === 'credit') return '';   // «Проверяем оплату» — уже под кругом
  if (pending) return st === 'expired' || st === 'off' || st === 'grace'
    ? card('', 'clock', 'Проверяем оплату', `${esc(pending.title)} · ${rub(pending.amount)}`)
    : card('', 'clock', pending.upgrade ? 'Проверяем доплату' : 'Проверяем продление', `${esc(pending.title)} · ${rub(pending.amount)}`);
  if (st !== 'ok') return '';
  const splitActs = `<button class="pill xs" data-act="split-send">${ic('download', 's')}Скачать список</button><button class="lnk" data-act="split-open">Зачем?</button>`;
  const iss = splitIssue();
  if (iss === 'load')
    return card('dng', 'split', 'Загрузите список в AmneziaVPN', `Не открылись: ${esc(siteList(sub.block) || 'российские сайты')}`,
      `<button class="pill xs" data-act="split-how">${ic('play', 's')}Как загрузить</button><button class="lnk" data-act="split-send">Скачать заново</button>`);
  if (iss === 'block')
    return card('dng', 'split', 'Скачайте новый список', `Не открылись: ${esc(siteList(sub.block) || 'российские сайты')}`, splitActs);
  if (iss === 'new')
    return card('warn', 'split', 'Вышел новый список сайтов', split.ver ? `версия ${split.ver}` : '', splitActs);
  if (!myDev()) {   // приложение открыли на устройстве, которое ещё не подключено
    const wait = sub.devices.find(d => devSt(d) === 'new' && (d.kind === HERE || !d.kind));
    if (wait) return card('', devIc(wait), `«${esc(wait.name)}» ещё не подключено`, '', `<button class="pill xs" data-act="flow-start" data-id="${wait.id}">Подключить здесь</button>`);
    const used = sub.devices.filter(d => d.used);
    if (used.length && used.every(d => KINDS[d.kind]) && !sub.devices.some(d => d.kind === HERE))
      return card('', KINDS[HERE].ic, `Подключить этот ${KINDS[HERE].acc}?`, '', `<button class="pill xs" data-act="dev-add" data-kind="${HERE}">Подключить</button>`);
  }
  return '';
}

function devRows(st) {
  const { sub } = S.me, devs = sub.devices, me = myDev(), live = st !== 'expired' && st !== 'off';
  const rows = devs.map(d => `<${live ? 'button' : 'div'} class="row dev" ${live ? `data-act="dev-open" data-id="${d.id}"` : ''}>
      <span class="ic ${devSt(d) === 'on' ? 'acc' : ''}">${ic(devIc(d))}</span>
      <span class="tx"><b>${esc(d.name)}${d.id === me ? '<span class="tag">это устройство</span>' : ''}</b><small>${devLine(d)}</small></span>${live ? `<span class="chev">${ic('chev', 's')}</span>` : ''}</${live ? 'button' : 'div'}>`).join('');
  const free = sub.max_devices - devs.length;
  const add = live ? `<button class="row" data-act="dev-add"><span class="ic acc">${ic('plus')}</span><span class="tx"><b>Добавить устройство</b>${free > 0 ? `<small>можно ещё ${free}</small>` : ''}</span></button>` : '';
  return `<div class="cap">${sub.max_devices > 1 ? `Устройства · ${devs.length} из ${sub.max_devices}` : 'Устройство'}</div><div class="group ${live ? '' : 'dim'}">${rows}${add}</div>`;
}
const devicesBlock = st => devRows(st);

function extrasBlock(st) {
  const { split, sub } = S.me, live = st === 'ok' || st === 'fresh';
  const guides = S.me.guides.filter(x => x.steps && x.public);
  const iss = st === 'ok' ? splitIssue() : '', sOk = !iss && (sub.split_done || +LS.get('splitAt') > 0);
  const splitRow = APP ? (live && !WIN ? appSplitRow() : '') : live && split.has_file && st === 'ok' ? `<button class="row" data-act="split-open"><span class="ic ${sOk ? 'acc glow-ic' : iss ? 'warn' : ''}">${ic('split')}</span>
      <span class="tx"><b class="wrap">Раздельное туннелирование</b>${sOk && split.ver ? `<small>версия ${split.ver}</small>` : ''}</span>${sOk ? `<span class="val ok-v">${ic('check', 's')}</span>` : iss ? `<span class="val warn-v">${ic('alert', 's')}</span>` : ''}<span class="chev">${ic('chev', 's')}</span></button>` : '';
  // продлить заранее можно всегда, но кнопкой внизу это становится, только когда срок подходит к концу
  const early = live && !sub.own && !sub.unlim && sub.days_left > 7 && !S.me.pending;
  const stRow = typeof sitesRow === 'function' ? sitesRow(st) : '';   // «Сайты мимо VPN» (sites.js): свой список по аккаунту
  return `${splitRow || stRow ? `<div class="cap">Настройка</div><div class="group">${splitRow}${stRow}</div>` : ''}
    ${giftBlock(st)}
    ${sub.own ? '' : `<div class="cap">Подписка</div><div class="group">
      ${early ? row('layers', 'Продлить заранее', '', '', 'renew') : ''}
      ${row('wallet', 'Оплаты', '', '', 'history')}</div>`}
    <div class="cap">Помощь</div><div class="group">
      ${row(['chat', S.me.support_unread ? 'acc' : ''], 'Написать в поддержку', '', S.me.support_unread ? `<span class="badge">${S.me.support_unread}</span>` : '', 'support')}
      ${row('book', 'Инструкции', '', '', 'guides-open')}</div>
    ${!APP && PLATFORM === 'android' ? `<div class="cap">Приложение</div><div class="group">${row(['android', 'andr'], 'Приложение для Android', '', '', 'apk-me')}</div>` : ''}
    ${!APP && PLATFORM === 'desktop' && ON_WIN ? `<div class="cap">Приложение</div><div class="group">${row(['windows', 'winc'], 'Приложение для Windows', '', '', 'win-me')}</div>` : ''}
    ${APP ? tgRow() + appOutRow() : ''}`;
}

/* ---------------- подарок другу ----------------
   Клиент дарит неделю VPN. Прогресс как в игре: четыре места для друзей, в конце награда — VPN бесплатно. */
function giftBlock(st) {
  const g = S.me.gift, sub = S.me.sub;
  if (!g || !g.on || st !== 'ok' || sub.own || sub.unlim || S.me.user.gift_from) return '';
  const head = g.free ? 'VPN для вас бесплатный' : 'Подарите неделю VPN';
  const sm = g.free ? `пока с вами ${g.paid} ${plural(g.paid, 'друг', 'друга', 'друзей')} с подпиской` : `+${g.first} ${daysW(g.first)} вам за друга с подпиской`;
  return `<div class="cap">Подарок другу</div><button class="gift" data-act="gift-open">
    <span class="gf-head"><span class="gf-ic">${ic('gift')}</span><span class="gf-tx"><b>${head}</b><small>${sm}</small></span><span class="chev">${ic('chev', 's')}</span></span>
    ${giftTrack(g)}</button>`;
}
function giftTrack(g) {
  const fr = g.friends.filter(f => f.active).sort((a, b) => (b.paid - a.paid) || (a.since - b.since));
  const slots = Array.from({ length: g.goal }, (_, i) => fr[i]), nx = slots.findIndex(f => !f);
  const dots = slots.map((f, i) => `<span class="gf-slot ${f ? (f.paid ? 'paid' : 'trial') : i === nx ? 'next' : ''}" style="--i:${i}">${f ? esc(f.name.slice(0, 1).toUpperCase()) : ic('plus', 'xs')}</span>`).join('');
  const left = Math.max(0, g.goal - g.paid);
  const cap = g.free ? '' : `ещё ${left} — и VPN бесплатно`;
  // линия соединяет друзей с подпиской; дошла до короны — VPN бесплатный
  return `<span class="gf-track" style="--fill:${g.paid >= g.goal ? 1 : Math.max(0, g.paid - 1) / g.goal}"><span class="gf-line"><i></i></span>${dots}<span class="gf-goal ${g.free ? 'on' : ''}">${ic('crown')}</span></span>${cap ? `<span class="gf-cap">${cap}</span>` : ''}`;
}
function giftSheet() {
  const g = S.me.gift;
  const st = f => !f.active ? (f.paid ? 'подписка закончилась' : 'подарочная неделя закончилась') : f.paid ? 'с подпиской · считается' : 'на подарочной неделе · до ' + dLong(f.exp);
  sheet(`<h2>${g.free ? 'VPN для вас бесплатный' : 'Подарите неделю VPN'}</h2>
    ${gstHtml('box')}
    <div class="group">
      ${row(['gift', 'acc'], `+${g.first} ${daysW(g.first)} вам`, 'когда друг впервые оформит подписку')}
      ${row(['plus', 'acc'], `+${g.month} ${daysW(g.month)} за каждый месяц`, 'который друг оплатит дальше')}
      ${row(['crown', 'acc'], 'VPN бесплатно', `пока с вами ${g.goal} ${plural(g.goal, 'друг', 'друга', 'друзей')} с подпиской`)}</div>
    <div class="gift gf-in">${giftTrack(g)}</div>
    ${g.friends.length ? `<div class="cap">Ваши друзья</div><div class="group">${g.friends.map(f => `<div class="row">${avatar(f.name, f.since, f.active ? '' : 'off')}<span class="tx"><b>${esc(f.name)}</b><small>${st(f)}</small></span>${f.paid && f.active ? `<span class="badge">${ic('check', 'xs')}</span>` : ''}</div>`).join('')}</div>` : ''}
    ${g.bonus ? `<p class="gf-cap">Уже получено за друзей: ${g.bonus} ${daysW(g.bonus)}</p>` : ''}
    <div class="cta-wrap${g.can ? ' sh-foot' : ''}">${g.can ? `<div class="cta-ic"><button class="pill" data-act="gift-give">${ic('gift', 's')}Подарить неделю</button>
      <button class="cpb icb" data-act="gift-copy" aria-label="Скопировать ссылку" title="Скопировать ссылку">${ic('copy')}${ic('check')}</button>${g.save && canDl() ? `<button class="icb" data-act="gift-save" aria-label="Сохранить открытку" title="Сохранить открытку">${ic('download')}</button>` : ''}</div>` : `<div class="note">${esc(g.why)}</div>`}</div>`);
  gstMount();
}
/* «Подарить близкому»: человек сам видит, что может подарить неделю своим (кнопка у круга дней и один раз — после первого
   включения VPN, когда всё заработало). Окно: одна строка и «Отправить» — меню телефона (Max, WhatsApp, SMS…). */
const giftCta = st => st === 'ok' && giftCan() ? `<div class="gift-cta"><button class="pill dark gift-btn" data-act="gift-quick"><i class="gb-ic">${ic('gift', 's')}</i>Подарить другу</button></div>` : '';   // под кругом и строкой VPN
const giftCan = () => { const g = S.me && S.me.gift; return !!(g && g.on && g.can && (isAdm() || (!S.me.sub.own && !S.me.sub.unlim && !S.me.user.gift_from))); };   // админ тоже дарит (владелец 06.12): приглашённый считается его, бонусы ему не начисляются
/* Окно «Подарить близкому» — одна карта-подарок в двух исполнениях (gift.html?card=1 в рамке, та же карта, что получит друг):
   «Неделя» — стальная, бесплатная → «Отправить»; «VIP» — чёрный металл с лаймовой гравировкой, номинал 1/3/6/12 месяцев
   (S.me.giftpay.tariffs) листается свайпом или колесом по карте и стрелками, под картой — цена → «Оплатить» (обычный путь подарочного срока).
   Исполнение переключают два значка (подарок / корона). Окно не перерисовывается: меняются карта и подписи. */
const GQ = { vip: false, i: 0 };
const gqList = () => gpCan() ? [...gpTariffs()].sort((a, b) => a.days - b.days) : [];
const gqMonths = t => Math.max(1, Math.round(t.days / 30));
function giftQuick() {
  const g = S.me.gift; if (!giftCan()) return giftSheet();
  const l = gqList(); GQ.vip = false; GQ.i = Math.max(0, l.findIndex(t => t.days >= 85 && t.days <= 95));
  sheet(`<div class="gq gq-card">${gstHtml('card')}
    ${l.length ? `<div class="gp-sw gq-sw" data-to="0"><i class="gp-th"></i><button class="on" data-act="gq-kind" data-k="week" aria-pressed="true" aria-label="Неделя">${ic('gift')}</button><button data-act="gq-kind" data-k="vip" aria-pressed="false" aria-label="VIP">${ic('crown')}</button></div>` : ''}
    <h2>Подарить другу</h2>
    <div class="gq-week"><p class="gq-t">Друг или близкий получит неделю VPN бесплатно</p>
      ${g.first ? `<p class="gq-b">+${g.first} ${daysW(g.first)} вам, когда он оформит подписку</p>` : ''}</div>
    <div class="gq-vip"><button class="icb" data-act="gq-step" data-d="-1" aria-label="Меньше">${ic('chev', 's')}</button><span class="gq-nom"><b></b><small class="num"></small></span><button class="icb" data-act="gq-step" data-d="1" aria-label="Больше">${ic('chev', 's')}</button></div>
    <div class="cta-wrap"><button class="pill gq-go" data-act="gift-send">${ic('send', 's')}Отправить</button></div>
    ${g.friends.length ? `<button class="lnk gq-more" data-act="gift-open">Мои друзья · ${g.friends.length}</button>` : ''}</div>`);
  gstMount('card');
}
function gqPaint(tell) {   // подписи и кнопка под картой; tell — сообщить карте новый номинал (она перебьёт гравировку)
  const root = $('#sheet .gq-card'), l = gqList(); if (!root) return;
  const t = l[Math.max(0, Math.min(l.length - 1, GQ.i))], vip = GQ.vip && !!t, sw = $('.gq-sw', root), go = $('.gq-go', root);
  root.classList.toggle('vip', vip);
  if (sw) { sw.classList.toggle('on-gift', vip); sw.querySelectorAll('button').forEach(b => { const on = (b.dataset.k === 'vip') === vip; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
  if (vip) { const m = gqMonths(t); $('.gq-nom b', root).textContent = `${m} ${monthsW(m)}`; $('.gq-nom small', root).textContent = rub(t.price);
    go.dataset.act = 'gq-pay'; go.innerHTML = `${ic('gift', 's')}Оплатить ${rub(t.price)}`; }
  else { go.dataset.act = 'gift-send'; go.innerHTML = `${ic('send', 's')}Отправить`; }
  if (tell && GX.host && GX.ok) gxSay('card:' + (vip ? gqMonths(t) : 0));
}
function gqStep(d) { const l = gqList(); if (!GQ.vip || !l.length) return; const i = Math.max(0, Math.min(l.length - 1, GQ.i + d)); if (i === GQ.i) return haptic('light'); GQ.i = i; hapticSel(); gqPaint(true); }
/* «Отправить» / «Подарить неделю»: сначала сцена упаковки и показ страницы получателя (gsOpen), отправка — её кнопкой.
   Движение выключено (REDUCED) — без сцены, сразу отправка. via — прежний путь кнопки: giftSendNow (меню телефона) или giftShare (Telegram) */
function giftSend(el, via = giftSendNow) {
  if (REDUCED) return via(el);
  const g = S.me.gift;
  gsOpen({ url: g.page, send: b => via(b), copy: () => copy(g.page || g.link) });
}
function giftSendNow(el) {   // меню телефона, где оно есть (iPhone, браузер, APK 0.2.4+); в Telegram на Android — окно выбора чата Telegram
  const g = S.me.gift, text = 'Дарю тебе неделю LAYER TEAM бесплатно — открой ссылку:\n' + (g.page || g.link);   // страница подарка: открывается в браузере, Telegram другу не нужен
  if (navigator.share || (APP && NATIVE.share)) { api('/api/gift/sent', { method: 'POST' }).catch(() => {}); sendText(text); setTimeout(() => SH.open && sheetClose(), 600); return; }
  giftShare(el);
}
/* после первого включения VPN, когда сервер ответил (рукопожатие), — один раз через полминуты предложить подарить */
function giftWowArm() {
  if (LS.get('giftWow')) return;
  setTimeout(() => {
    const v = appJ('vpnState', {});
    if (v.state !== 'on' || !(v.hs > 0) || !giftCan() || isAdm() || S.stack.length || SH.open || $('#flow.open') || $('#intro.open') || !appHere()) return;
    LS.set('giftWow', '1'); LS.set('giftAsked', '1'); haptic('light'); giftQuick();
  }, 25000);
}
function giftNudge() {   // один раз: VPN работает уже сутки — самое время подарить неделю тому, кому он тоже нужен
  const g = S.me.gift; if (!g || !g.can || S.me.sub.own || S.me.sub.unlim || S.me.user.gift_from || g.friends.length) return;
  const since = +LS.get('okSince'); if (!since) { LS.set('okSince', Date.now()); return; }
  if (LS.get('giftAsked') || Date.now() - since < 864e5) return;
  LS.set('giftAsked', '1');
  setTimeout(() => { if (!S.stack.length && !SH.open && !$('#flow.open') && !$('#intro.open')) giftQuick(); }, 1400);
}
const giftShare = el => busy(el, async () => {
  const r = await api('/api/gift/share', { method: 'POST' });
  if (r.id && tg && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')) {
    tg.shareMessage(r.id, sent => { if (sent) { haptic('ok'); toast('Подарок отправлен', 'check'); } });
    return;
  }
  if (!r.share) throw new Error('Ссылка пока недоступна — попробуйте позже');
  PF.openTg(r.share);
});

/* ---------------- подарок в 3D: одна сцена и одна рамка на всё — страница получателя gift.html ----------------
   Коробка, карта, материалы и свет живут в одном месте — в gift.html. Приложение держит ОДНУ рамку (iframe, gift.html?app=1) на всю сессию:
   она создаётся в фоне на главном экране (gxWarm), один раз загружает three.js, рисует текстуры и холсты карт, собирает шейдеры — и замирает
   (не рисует). Дальше рамка не пересоздаётся и не перезагружается: режимы переключаются командами (gxMode → «mode:{…}»):
   • card / box — окно «Подарить близкому» / «Подарите неделю VPN»: рамка лежит во весь экран поверх окна, видно только место подарка
     (clip-path идёт за .gst; страница получает «slot:x:y:w:h» и ставит подарок туда же);
   • pack — «Отправить»: место раскрывается на весь экран, коробка и карта с того же места уходят в упаковку («packed»);
   • look — «так увидит друг»: рамка становится экраном телефона — свёрстана в z раз крупнее (zoom внутри) и уменьшена снаружи, поэтому
     макро-наезд камеры — это возврат к 1:1, а не растягивание картинки: текст и кнопки остаются резкими.
   Страница в рамке ничего не учитывает (/seen) и не заводит (/claim). WebGL-контекст один; скрытая рамка не рисует. Интро и сцена значков
   берут контекст себе — перед ними рамку убираем совсем (gxDrop), потом она готовится заново.
   Пока страница не ответила (нет связи, 3D нет) — прежний значок подарка с ореолом. */
const giftUrl = (url, mode) => { try { const u = new URL(url, location.href); if (!/^\/gift\/[\w-]+$/.test(u.pathname)) return '';
  if (PREVIEW) return SRV_ORIGIN() + u.pathname + '?' + mode + '=1&pv=1';   // превью: страница подарка — тоже из превью; с сервера (на GitHub Pages — API_BASE), в dev-туннеле — тот же адрес
  return location.protocol === 'https:' && u.protocol !== 'https:' ? '' : u.origin + u.pathname + '?' + mode + '=1'; } catch (e) { return ''; } };
const giftFrame = (src, cls) => { const fr = document.createElement('iframe'); fr.className = cls; fr.title = 'Подарок'; fr.setAttribute('allowtransparency', 'true'); fr.src = src; return fr; };
const frameDrop = fr => { if (!fr) return; try { fr.src = 'about:blank'; } catch (e) { /* нет */ } fr.remove(); };
const GX = { box: null, cam: null, frm: null, fr: null, url: '', t0: 0, ok: false, fail: false, host: null, hmode: '', key: '', raf: 0, iv: 0, wt: 0, k: 1, z: 1, fw: 0, fh: 0 };
function gxMake(u, keep) {
  // рамка от другого подарка (в превью сменили клиента) или так и не ответила (не было связи) — собираем заново; keep — годится любая готовая
  if (GX.fr && !$('#gsend.open') && ((!keep && u && GX.url !== u) || (!GX.ok && Date.now() - GX.t0 > 20000))) gxDrop();
  if (GX.fr) return true; if (GX.fail || !u) return false;
  const box = document.createElement('div'); box.className = 'gx'; box.innerHTML = '<div class="gx-cam"><div class="gx-fr"></div></div>';
  const fr = giftFrame(u, 'gx-if'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; box.firstChild.firstChild.appendChild(fr); document.body.appendChild(box);
  Object.assign(GX, { box, cam: box.firstChild, frm: box.firstChild.firstChild, fr, url: u, t0: Date.now(), ok: false, key: '' }); return true;
}
function gxDrop() { gstStop(); if (!GX.fr) return; frameDrop(GX.fr); GX.box.remove(); Object.assign(GX, { box: null, cam: null, frm: null, fr: null, ok: false, host: null, key: '' }); }
function gxWarm() {   // рамка готовится в фоне, пока человек на главном экране
  clearTimeout(GX.wt); if (GX.fail || !S.me || !giftCan() || (GX.fr && GX.ok && GX.url === giftUrl(S.me.gift.page, 'app'))) return;
  if (SH.open || $('#intro.open') || $('#gsend.open') || IW.w) return void (GX.wt = setTimeout(gxWarm, 1500));   // занято (окно, интро — у них свой 3D) — чуть позже
  gxMake(giftUrl(S.me.gift.page, 'app'));
}
/* команда странице в рамке: свой адрес — прямым вызовом (место подарка идёт за окном кадр в кадр), чужой (превью на другом адресе) — сообщением */
function gxSay(s) {
  const w = GX.fr && GX.ok && GX.fr.contentWindow; if (!w) return;
  try { if (typeof w.__gx === 'function') return void w.__gx(s); } catch (e) { /* другой адрес */ }
  try { w.postMessage('gift-look:' + s, '*'); } catch (e) { /* нет */ }
}
const gxMode = (m, o) => gxSay('mode:' + JSON.stringify(Object.assign({ m }, o)));
const gstHtml = (mode = 'box') => `<div class="gst ${mode}"><div class="gst-born" aria-hidden="true"><svg viewBox="0 0 ${mode === 'card' ? '170 108' : '112 112'}"><rect x="2" y="2" width="${mode === 'card' ? 166 : 108}" height="${mode === 'card' ? 104 : 108}" rx="${mode === 'card' ? 11 : 14}" pathLength="100"/></svg>${Array.from({ length: 16 }, (_, k) => { const a = k / 16 * 6.283 + (k % 3) * .4, r = 90 + (k * 37) % 70; return `<i style="--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * .7).toFixed(0)}px;--d:${(k * .09).toFixed(2)}s"></i>`; }).join('')}</div></div>`;
function gstStop() {   // окно подарка закрылось: рамка прячется и замирает (не уничтожается)
  clearInterval(GX.iv); cancelAnimationFrame(GX.raf); GX.iv = GX.raf = 0; if (!GX.host) return;
  GX.host.classList.remove('on', 'pre'); GX.host = null; GX.key = GX.ck = '';
  if (GX.box) { GX.box.className = 'gx'; GX.box.style.clipPath = ''; } gxSay('pause');
}
function gstMount(mode = 'box') {
  gstStop(); const host = $('#sheet .gst'), g = S.me.gift, u = host && g ? giftUrl(g.page, 'app') : '';
  if (!u || $('#intro.open') || $('#gsend.open') || IW.w) return;   // WebGL-контекст в приложении один
  if (!gxMake(u)) return; GX.host = host; GX.hmode = mode;
  if (GX.ok) gstGo();   // рамка готова — подарок на месте сразу; нет — «рождение» с искрами, пока она не ответит («ready»)
  GX.iv = setInterval(() => { if (!host.isConnected || !$('#sheet').classList.contains('open')) gstStop(); }, 300);
}
function gstGo() {
  const host = GX.host; if (!host || !GX.ok) return;
  const follow = () => { if (GX.host !== host || !GX.box) return; const r = host.getBoundingClientRect(), key = [r.left, r.top, r.width, r.height].map(v => v.toFixed(1)).join(':');
    const ft = SH.foot && SH.foot.isConnected ? SH.foot.getBoundingClientRect().top : 1e5, cb = Math.min(r.bottom, ft), ck = key + ':' + cb.toFixed(1);   // липкие кнопки внизу шторки — поверх подарка
    if (ck !== GX.ck) { GX.ck = ck; GX.box.style.clipPath = `inset(${r.top.toFixed(1)}px ${(GX.box.clientWidth - r.right).toFixed(1)}px ${Math.max(0, GX.box.clientHeight - cb).toFixed(1)}px ${r.left.toFixed(1)}px)`; }
    if (key !== GX.key) { GX.key = key; gxSay('slot:' + key); }
    GX.raf = requestAnimationFrame(follow); };
  cancelAnimationFrame(GX.raf); gxPhone(false); follow(); gxMode(GX.hmode, { vip: 0, play: 1 }); GX.box.className = 'gx slot on'; host.classList.add('on', 'pre');
  if (GX.hmode === 'card') gqPaint(true);
}

/* ---------------- отправка подарка: «упаковать и отдать» + «так его увидит получатель» ----------------
   «Отправить» в окне подарка открывает сцену на весь экран в той же рамке: место подарка раскрывается, коробка и карта уходят в упаковку
   (режим pack), потом коробка улетает, титр — и рамка возвращается экраном телефона со страницей получателя (режим look).
   Меню телефона (navigator.share / NATIVE.share) требует нажатия, поэтому финальное «Отправить» — отдельная кнопка здесь, и отправка
   вызывается прямо в её обработчике. o: {url, send(el), copy(el)?, wait?, vip? (месяцев — золотая карта), d? (данные показа подарочного срока)} */
const GS = { o: null, on: false, packed: false, shown: false, lready: false, capEnd: false, t: 0, t2: 0, t3: 0 };
function gsOpen(o) {
  gsClose();
  // рамку у окна подарка забираем как есть: подарок остаётся на экране и с того же места уходит в упаковку
  clearInterval(GX.iv); cancelAnimationFrame(GX.raf); GX.iv = GX.raf = 0; if (GX.host) GX.host.classList.remove('on', 'pre'); GX.host = null; GX.key = GX.ck = '';
  if (SH.open) sheetClose();
  let el = $('#gsend'), bk = $('#gsbk'); if (!el) { el = document.createElement('div'); el.id = 'gsend'; document.body.appendChild(el); }
  if (!bk) { bk = document.createElement('div'); bk.id = 'gsbk'; document.body.appendChild(bk); }
  el.innerHTML = `<div class="gs-st gq-ic"><span class="gq-halo"></span>${ic('gift')}</div><div class="gs-vg"></div>
    <button class="gs-x" data-act="gs-close" aria-label="Закрыть">${ic('x')}</button>
    <div class="gs-bar"><div class="cta-ic"><button class="pill" data-act="gs-go"${o.wait ? ' disabled' : ''}>${ic('send', 's')}Отправить</button>
      ${o.copy ? `<button class="cpb icb" data-act="gs-copy" aria-label="Скопировать" title="Скопировать">${ic('copy')}${ic('check')}</button>` : ''}</div></div>`;
  el.className = 'open plain'; Object.assign(GS, { o, on: false, packed: false, shown: false, lready: false, capEnd: false });
  haptic(); syncBack();
  if (!$('#intro.open') && !IW.w) gxMake(giftUrl(o.url, 'app'), true);   // рамки ещё нет (прогрев не успел или дарят только срок) — создаём; упаковка начнётся по «ready»
  if (GX.fr && GX.ok) gsPack(); else if (GX.box) GX.box.className = 'gx';
  GS.t2 = setTimeout(() => gsPacked(o), GX.fr ? 9000 : 500);   // сцена не ответила — остаётся значок подарка, кнопка всё равно появляется
}
function gsPack() {   // упаковка: рамка — на весь экран (под кнопками сцены), подарок едет в середину свободного места над кнопкой
  const el = $('#gsend.open'); if (!el || GS.on || !GX.ok || !GS.o) return; GS.on = true;
  const b = $('.gs-bar', el).getBoundingClientRect(); gxPhone(false); GX.box.style.clipPath = ''; GX.box.className = 'gx stage on';
  gxMode('pack', { vip: GS.o.vip || 0, area: [0, 0, GX.box.clientWidth, Math.round(b.top) || GX.box.clientHeight - 96], play: 1 });
  el.classList.remove('plain'); el.classList.add('w3');
}
function gsPacked(o) { const el = $('#gsend.open'); if (!el || GS.o !== o || GS.packed) return; clearTimeout(GS.t2); GS.packed = true; el.classList.add('rdy'); haptic('ok'); gsStep(); }
/* подарок упакован: коробка уходит → титр слово за словом; под титром та же рамка становится экраном телефона и готовит страницу получателя
   (режим look: сцена встаёт в начало и замирает); титр кончился и страница готова — рамка появляется, сцена стартует сразу */
function gsStep() {
  const el = $('#gsend.open'), o = GS.o; if (!el || GS.shown || !GS.packed || !GS.on || !GX.box) return; GS.shown = true;
  GS.t = setTimeout(() => { if (GS.o !== o || !GX.box) return; GX.box.classList.add('out');
    const c = document.createElement('div'); c.className = 'gs-cap'; c.innerHTML = 'Как увидят этот | подарок *по* *ссылке*'.split(' ').map((w, k) => w === '|' ? '<br>' : `<span class="${w[0] === '*' ? 'acc' : ''}" style="--k:${k}">${w.replace(/\*/g, '')}</span>`).join(' '); el.appendChild(c);
    GS.t3 = setTimeout(() => { if (GS.o !== o || !GX.box) return; GX.box.className = 'gx stage phone on'; gxPhone(true); gxMode('look', { z: GX.z, vip: o.vip || 0, d: o.d || null }); }, 560);
    GS.t = setTimeout(() => { if (GS.o !== o) return; GS.capEnd = true; gsShow(); setTimeout(() => { if (GS.o === o) { GS.lready = true; gsShow(); } }, 5000); }, REDUCED ? 900 : 2100); }, 1100);
}
function gsShow() {   // титр досмотрен и сцена получателя готова — показать рамку и запустить
  const el = $('#gsend.open'), c = el && $('.gs-cap', el); if (!el || !GS.capEnd || !GS.lready || !GX.box || el.classList.contains('ph')) return;
  if (c) { c.classList.add('out'); setTimeout(() => c.remove(), 500); } el.classList.add('ph'); GX.box.classList.add('ph'); haptic('light');
  gxSay('play');
}
/* «камера» показа: рамка — как экран под макрообъективом. Наезд на кнопку «Открыть подарок», отлёт на раскрытие, снова макро на поле
   с именем и на «Получить», отлёт на развязку; края кадра темнеют — фокус на том, что нажимают. Фазы присылает страница подарка
   («cam:open|name|get|wide»).
   Резкость. Страница в рамке свёрстана в GX.z раз крупнее настоящей (zoom внутри), в покое рамка уменьшена до k/z. Макро увеличивает её
   ровно в z/k раз — до 1:1: ни в один момент рамка не показана крупнее, чем нарисована, а в макро каждый её пиксель — пиксель экрана.
   Камера — только сдвиг и масштаб (в целых пикселях), без перспективы и поворотов: под перспективой браузер рисует слой в пониженном
   разрешении и растягивает (то самое «мыло»), и бесконечный дрейф держит его таким всё время. */
function gsCam(ph) {
  const cam = GX.cam, el = $('#gsend.open'); if (!cam || !el || !GX.box.classList.contains('phone')) return;
  const P = { open: [.5, .8], name: [.5, .765], get: [.5, .8] }[ph];   // точка экрана телефона, которая встаёт в середину кадра: кнопка — в нижней трети, над ней подарок или карта
  if (!P || REDUCED) { cam.style.transform = ''; el.classList.remove('macro'); return; }
  const m = GX.z / GX.k;
  cam.style.transform = `translate3d(${Math.round((.5 - P[0]) * GX.fw * m)}px, ${Math.round((.47 - P[1]) * GX.fh * m)}px, 0) scale(${m})`;
  el.classList.add('macro');
}
/* рамка — экран телефона: страница внутри свёрстана на настоящую ширину экрана (390), но в z раз крупнее, и уменьшена целиком до места в сцене.
   Размеры и место рамки — целые (ширина и высота чётные): в макро она встаёт пиксель в пиксель */
function gxPhone(on, keep) {
  const f = GX.frm, c = GX.cam; if (!f) return;
  if (!on) { f.style.cssText = ''; c.style.transform = c.style.transformOrigin = ''; return; }
  const LW = 390, LH = 800, MS = 2.1, cw = c.clientWidth, ch = c.clientHeight, h = Math.max(200, Math.min(ch, (cw - 56) * LH / LW)), k = h / LH;
  const z = keep ? GX.z : Math.max(1, Math.round(LW * k * MS / 2) * 2 / LW), w2 = Math.round(LW * z / 2), h2 = Math.round(LH * z / 2), ox = Math.round(cw / 2), oy = Math.round(ch / 2);
  Object.assign(GX, { k, z, fw: LW * k, fh: h });
  c.style.transformOrigin = `${ox}px ${oy}px`;
  f.style.left = ox + 'px'; f.style.top = oy + 'px'; f.style.width = w2 * 2 + 'px'; f.style.height = h2 * 2 + 'px'; f.style.margin = `${-h2}px 0 0 ${-w2}px`;
  f.style.transform = `scale(${(k / z).toFixed(7)})`; f.style.borderRadius = (38 * z).toFixed(1) + 'px'; f.style.setProperty('--u', (z / k).toFixed(3) + 'px');
}
function gsClose() {
  clearTimeout(GS.t); clearTimeout(GS.t2); clearTimeout(GS.t3); const was = GS.on;
  Object.assign(GS, { o: null, on: false, packed: false, shown: false, lready: false, capEnd: false });
  const el = $('#gsend'), bk = $('#gsbk'); if (bk) bk.remove();
  if (el && el.classList.contains('open')) { el.className = ''; el.innerHTML = ''; syncBack(); }
  if (GX.box && !GX.host) { GX.box.className = 'gx'; gxPhone(false); if (was) gxMode('card', { vip: 0 }); }   // рамка остаётся: встаёт в положение окна подарка и замирает
}
window.addEventListener('message', e => {   // от страницы подарка в рамке
  if (typeof e.data !== 'string' || e.data.indexOf('gift-look:') !== 0 || !GX.fr || e.source !== GX.fr.contentWindow) return; const m = e.data.slice(10), el = $('#gsend.open');
  if (m.indexOf('ready') === 0) { const first = !GX.ok; GX.ok = true;
    if (first) { if (GX.host) gstGo(); else if (el && !GS.on) gsPack(); }
    if (m === 'ready:look' && el && GS.shown) { GS.lready = true; gsShow(); } return; }
  if (m === 'fail') { GX.fail = true; gxDrop(); if (el) gsPacked(GS.o); return; }   // 3D нет — остаётся значок подарка
  if (m === 'lost') { const h = GX.host, hm = GX.hmode; if (el) gsClose(); gxDrop(); if (h && h.isConnected && SH.open) gstMount(hm); else gxWarm(); return; }   // система забрала 3D-контекст — рамка собирается заново
  if (GX.host) { if (m === 'step:1' || m === 'step:-1') gqStep(+m.slice(5)); else if (m === 'hit') haptic('light'); return; }
  if (!el) return;
  if (m === 'packed') gsPacked(GS.o); else if (m === 'pk:touch' || m === 'pk:clap') haptic(m === 'pk:clap' ? 'medium' : 'light'); else if (m.indexOf('cam:') === 0) gsCam(m.slice(4));
});
window.addEventListener('resize', () => { if ($('#gsend.open') && GX.box && GX.box.classList.contains('phone')) gxPhone(true, true); });

/* ---------------- подарочный срок (core.giftpay_*) ----------------
   Клиент оплачивает другому человеку 1, 3 или 12 месяцев: в окне тарифа переключатель «себе / в подарок» (значки человек и подарок).
   Владелец подтвердил оплату — подарок на главной: «Отправить» → меню телефона, текст «Вам подарили подписку на N месяцев!» и свой
   комментарий. Получатель — без Telegram (страница /gift/<код>); у него на круге «от Игоря». Подаренному можно продлить срок отсюда же.
   С 15 декабря по 8 января (season = 'ny') — новогодний слой ny.js в окне подарка. */
const GP = () => (S.me && S.me.giftpay) || null;
const gpCan = () => { const g = GP(); return !!(g && g.on && g.tariffs && g.tariffs.length) && !S.me.guest; };
const gpList = () => (GP() && GP().list) || [];
const gpNY = () => !!(GP() && GP().season === 'ny');
const gpTariffs = () => GP().tariffs.map(id => S.me.tariffs.find(t => t.id === id)).filter(Boolean);
const monthsW = n => plural(n, 'месяц', 'месяца', 'месяцев');
const gpM = x => `${x.months} ${monthsW(x.months)}`;
/* бегунок переключателя едет из прежнего положения: шторка перерисовывается целиком, поэтому рисуем «как было» и сдвигаем кадром позже */
const gpFlipNow = () => { const sw = $('#sheet .gp-sw'); S.gpFlip = null; if (sw) requestAnimationFrame(() => requestAnimationFrame(() => sw.classList.toggle('on-gift', sw.dataset.to === '1'))); };
const gpSwitch = on => `<div class="gp-sw ${(S.gpFlip == null ? on : S.gpFlip) ? 'on-gift' : ''}" data-to="${on ? 1 : 0}"><i class="gp-th"></i>
  <button class="${on ? '' : 'on'}" data-act="gp-mode" data-m="self" aria-pressed="${!on}" aria-label="Себе">${ic('user')}</button>
  <button class="${on ? 'on' : ''}" data-act="gp-mode" data-m="gift" aria-pressed="${on}" aria-label="В подарок">${ic('gift')}</button></div>`;
const gpHead = (title, on) => gpCan() ? `<div class="gp-head"><h2>${title}</h2>${gpSwitch(on)}</div>` : `<h2>${title}</h2>`;
function gpPlanSheet(burst) {
  const list = gpTariffs(); if (!list.length) { S.gpMode = 'self'; return planSheet(S.planKind || 'buy'); }
  const to = S.gpTo ? gpList().find(x => x.state === 'claimed' && x.to === S.gpTo) : null;
  if (!list.find(t => t.id === S.gpT)) S.gpT = (list.find(t => t.days >= 85 && t.days <= 95) || list[0]).id;
  const cur = list.find(t => t.id === S.gpT), base = Math.max(...list.map(t => t.price / t.days));
  sheet(`${gpHead(to ? 'Продлить подарок' : 'В подарок', true)}
    ${to ? `<p class="sub">${esc(to.name)}${to.exp ? ' · до ' + dLong(to.exp) : ''}</p>` : ''}
    <div class="gp-tl ${burst ? 'in' : ''}">${[...list].reverse().map((t, i) => { const save = Math.round((1 - t.price / t.days / base) * 100), pm = Math.round(t.price / t.days * 30);
      return `<button class="tariff ${t.id === cur.id ? 'on' : ''}" style="--i:${i}" data-act="gp-pick" data-id="${t.id}"><span class="radio">${ic('check', 'xs')}</span>
        <span class="t"><b>${esc(t.title)}${save >= 3 ? `<span class="badge">−${save}%</span>` : ''}</b><small>${t.days} ${daysW(t.days)}</small></span>
        <span class="p num"><b>${rub(t.price)}</b>${t.days > 45 ? `<small>${rub(pm)} / мес</small>` : ''}</span></button>`; }).join('')}</div>
    <div class="cta-wrap"><button class="pill" data-act="gp-pay">${ic('gift', 's')}Оплатить ${rub(cur.price)}</button></div>`);
  if (gpNY()) nyAttach(burst ? () => $('#sheet .gp-sw [data-m=gift]') : null);
}
function gpRenew(to) { S.gpMode = 'gift'; S.gpTo = to || ''; gpPlanSheet(); }
/* подарки дарителя на главной: на проверке → «Отправить» → ждёт получателя → получатель со своим кругом дней (нажать — продлить) */
function gpBlock() {
  const l = gpList(); if (!l.length) return '';
  const r = x => {
    if (x.state === 'pending') return row(['clock', ''], x.name ? `${esc(x.name)} · ${gpM(x)}` : `${gpM(x)} в подарок`, 'на проверке');
    if (x.state === 'ready') return `<button class="row gp-ready" data-act="gp-open" data-id="${x.id}"><span class="ic acc gp-ic">${ic('gift')}</span>
      <span class="tx"><b>${gpM(x)} в подарок</b></span><span class="gp-go">${ic('send', 's')}Отправить</span></button>`;
    if (x.state === 'sent') return row(['send', 'acc'], `${gpM(x)} в подарок`, 'ждёт получателя', '', 'gp-open', `data-id="${x.id}"`);
    if (x.state === 'back') return row(['gift', ''], `${gpM(x)} в подарок`, 'вернулся к вам');
    const left = x.active ? Math.max(0, Math.ceil((x.exp - Date.now()) / 864e5)) : 0;
    return `<button class="row" data-act="gp-who" data-to="${esc(x.to)}">${avatar(x.name, x.claimed)}<span class="tx"><b>${esc(x.name)}</b>
      <small>${x.active ? 'до ' + dLong(x.exp) : 'подписка закончилась'}</small></span>
      <span class="gp-rg">${ring(left, Math.max(left, x.total || x.days || 30), false, x.active ? (left <= 3 ? '255, 178, 63' : '184, 243, 60') : '255, 77, 94')}</span><span class="chev">${ic('chev', 's')}</span></button>`;
  };
  return `<div class="cap">Подарки</div><div class="group gp-list">${l.map(r).join('')}</div>`;
}
/* отправить подарок: сообщение как в мессенджере — первая строка готова, дальше свой комментарий (не обязателен) */
function gpSendSheet(id) {
  const x = gpList().find(v => v.id === id); if (!x) return;
  sheet(`<div class="gq gp-s"><div class="gq-ic"><span class="gq-halo"></span>${ic('gift')}</div><h2>${gpM(x)} в подарок</h2>
    <label class="gp-msg"><b>Вам подарили подписку на ${gpM(x)}!</b>
      <textarea id="gp-note" rows="2" maxlength="300" placeholder="Комментарий" aria-label="Комментарий">${esc(x.note || '')}</textarea>
      <span class="gp-url">${esc((x.link || '').replace(/^https?:\/\//, ''))}</span></label>
    <div class="cta-wrap"><div class="cta-ic"><button class="pill" data-act="gp-send" data-id="${id}">${ic('send', 's')}Отправить</button>
      <button class="cpb icb" data-act="gp-copy" data-id="${id}" aria-label="Скопировать" title="Скопировать">${ic('copy')}${ic('check')}</button></div></div></div>`);
  const ta = $('#gp-note'); if (ta) { const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; }; ta.oninput = fit; fit(); }
  if (gpNY()) nyAttach();
}
const gpMsg = (x, note) => `Вам подарили подписку на ${gpM(x)}!` + (note.trim() ? '\n\n' + note.trim() : '') + '\n\n' + x.link;
const gpSend = el => busy(el, async () => {
  const id = +el.dataset.id, x = gpList().find(v => v.id === id), note = ($('#gp-note') || {}).value || '';
  const native = !!(navigator.share || (APP && NATIVE.share)), tgS = !native && !!(tg && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0'));
  const r = await api('/api/giftpay/send', { body: { id, note, tg: tgS ? 1 : 0 } });
  nyBurst(el);
  if (r.id && tgS) tg.shareMessage(r.id, sent => { if (sent) { haptic('ok'); toast('Подарок отправлен', 'check'); } });
  else sendText(r.text + '\n\n' + r.link);
  if (x) { x.note = note; if (x.state === 'ready') x.state = 'sent'; }
  setTimeout(() => reloadMe().then(() => { if (!SH.open && !S.stack.length) go('home', true); }).catch(() => {}), 1500);
});
/* то же для подарочного срока: пока идёт упаковка, сервер готовит сообщение; «Отправить» в сцене — уже с готовым текстом, сразу в меню телефона */
function gpSendScene(el) {
  const id = +el.dataset.id, x = gpList().find(v => v.id === id); if (!x) return;
  if (REDUCED) return gpSend(el);
  const note = ($('#gp-note') || {}).value || '';
  const native = !!(navigator.share || (APP && NATIVE.share)), tgS = !native && !!(tg && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0'));
  let r = null;
  const o = { url: x.link, wait: true, vip: x.months, d: { paid: true, months: x.months, note: note.trim(), from: x.sign || '' }, copy: () => copy(gpMsg(x, note)),
    send: () => { if (!r) return;
      if (r.id && tgS) tg.shareMessage(r.id, sent => { if (sent) { haptic('ok'); toast('Подарок отправлен', 'check'); } });
      else sendText(r.text + '\n\n' + r.link);
      x.note = note; if (x.state === 'ready') x.state = 'sent';
      setTimeout(() => reloadMe().then(() => { if (!SH.open && !S.stack.length) go('home', true); }).catch(() => {}), 1500); } };
  gsOpen(o);
  api('/api/giftpay/send', { body: { id, note, tg: tgS ? 1 : 0 } }).then(d => { r = d; const b = GS.o === o && $('#gsend [data-act=gs-go]'); if (b) b.disabled = false; })
    .catch(e => { if (GS.o === o) gsClose(); toast((e && e.message) || 'Не получилось — попробуйте ещё раз'); });
}
function gpOpen(to) {   // ?open=giftpay — из уведомления: «подарок готов» или «продлить подарок»
  if (!GP()) return;
  if (to && gpList().some(x => x.state === 'claimed' && x.to === to)) return gpRenew(to);
  const x = gpList().find(v => v.state === 'ready') || gpList().find(v => v.state === 'sent');
  if (x) gpSendSheet(x.id);
}
/* новогодний слой (ny.js — грузим только в сезон и только когда нужен) живёт в шапке шторки, пока там окно подарка */
const NY_V = '8182d3f1';   // первые 8 знаков md5 ny.js
const nyLoad = () => S.nyP || (S.nyP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'ny.js?v=' + NY_V; s.async = true;
  s.onload = () => (window.NY ? res() : rej()); s.onerror = () => { S.nyP = null; rej(); }; document.head.appendChild(s); }));
function nyAttach(burstEl) {
  const p = shP();
  if (S.ny) { p.prepend(S.ny.host); nyWatch(); if (burstEl) nyBurst(burstEl); return; }
  nyLoad().then(() => {
    if (!$('#sheet').classList.contains('open') || S.ny) return;
    const host = document.createElement('div'); host.className = 'ny-wrap'; shP().prepend(host);
    try { S.ny = { host, inst: window.NY.mount(host, { mode: 'sheet' }) }; } catch (e) { host.remove(); return; }
    nyWatch(); if (burstEl) nyBurst(burstEl);
  }).catch(() => {});
}
function nyWatch() { clearInterval(S.nyW); S.nyW = setInterval(() => { if (S.ny && (!S.ny.host.isConnected || !$('#sheet').classList.contains('open'))) nyDetach(); }, 400); }
function nyDetach() { clearInterval(S.nyW); if (!S.ny) return; try { S.ny.inst.destroy(); } catch (e) { /* уже */ } S.ny.host.remove(); S.ny = null; }
function nyBurst(el) {
  if (typeof el === 'function') el = el();
  if (!S.ny || !el || !S.ny.inst.burst) return;
  const a = el.getBoundingClientRect(), b = S.ny.host.getBoundingClientRect();
  try { S.ny.inst.burst(a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top); } catch (e) { /* нет */ }
}
/* владельцу: включить подарочный срок для всех, новогодний режим (авто по датам / вкл / выкл) и его даты, кто кому дарил */
const gpDM = v => { const m = String(v || '').match(/^(?:\d{4}-)?(\d{2})-(\d{2})$/); return m ? `${m[2]}.${m[1]}` : ''; };
const gpMD = v => { const m = String(v || '').trim().match(/^(\d{1,2})[.\/\- ](\d{1,2})$/); return m ? `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
async function pgGiftPayAdmin(el) {
  el.innerHTML = `<div class="skel" style="height:200px"></div><div class="skel"></div>`;
  let d; try { d = await api('/api/admin/giftpay'); } catch (e) { return fail(e); }
  S.gpA = d;
  const st = { ready: 'ещё не отправлен', sent: 'отправлен, ждёт', claimed: 'получен', back: 'не открыли — дни вернулись' };
  el.innerHTML = `<h1 class="large">Подарочный срок</h1>
    <div class="group"><button class="row" data-act="gpa-on"><span class="ic ${d.on ? 'acc' : ''}">${ic('gift')}</span><span class="tx"><b>Для всех клиентов</b></span><span class="switch ${d.on ? 'on' : ''}"></span></button></div>
    <div class="cap">Новый год${d.season ? ' · сейчас идёт' : ''}</div>
    <div class="seg">${[['auto', 'По датам'], ['on', 'Включён'], ['off', 'Выключен']].map(([k, t]) => `<button class="${d.ny_mode === k ? 'on' : ''}" data-act="gpa-mode" data-m="${k}">${t}</button>`).join('')}</div>
    <div class="gpa-dates"><span><label class="f">С</label><input class="field num" id="gpa-from" inputmode="decimal" maxlength="5" placeholder="15.12" value="${gpDM(d.ny_from)}"></span>
      <span><label class="f">По</label><input class="field num" id="gpa-to" inputmode="decimal" maxlength="5" placeholder="08.01" value="${gpDM(d.ny_to)}"></span></div>
    <div class="cta-wrap"><button class="pill dark" data-act="gpa-save">Сохранить даты</button></div>
    <div class="cap">Подарки</div>${d.gifts.length ? `<div class="group">${d.gifts.map(x => row(['gift', x.state === 'claimed' ? 'acc' : ''],
      `${esc(x.from)} → ${esc(x.name || '…')} · ${x.months} ${monthsW(x.months)}`, `${st[x.state] || ''} · ${dLong(x.created * 1000)}${x.demo ? ' · демо' : ''}`,
      '', x.key ? 'a-user' : '', x.key ? `data-key="${esc(x.key)}"` : '')).join('')}</div>` : '<div class="note">Пока никто не дарил.</div>'}`;
}

/* Не купил: что это и сколько стоит, одна кнопка */
function homeNew(el, top) {
  const multi = tiersAll().length > 1, from = monthFrom();
  el.innerHTML = top + `<div class="hero sm"><span class="halo h2"></span><span class="halo h1"></span><span class="hero-lg mk-sh"><img src="brand/mark-lime-hd.png" alt="" draggable="false"></span></div>
    <h1 class="large center">VPN, с которым работают банки</h1>
    <div class="group">
      ${row(['bolt', 'acc'], 'Подключение за пару минут', 'приложение AmneziaVPN и одна кнопка')}
      ${row(['split', 'acc'], 'Банки без отключения VPN', 'российские сайты идут напрямую')}
      ${row(['globe', 'acc'], 'Сервер: ' + esc(countryName(S.me.server)), 'свой сервер, не общий бесплатный')}
      ${multi ? row(['users', 'acc'], 'Ключ на каждое устройство', 'телефон, ноутбук, близкие — на одном тарифе') : ''}
    </div>
    ${from ? `<p class="price-l">от <b class="num">${rub(from)}</b> в месяц</p>` : ''}${gpBlock()}`;
  dock(`<button class="pill" data-act="buy">Подключить VPN</button>`);
}

/* Оплата на проверке: пока ждёт — пусть поставит приложение, тогда после оплаты останется одна кнопка */
function homePending(el, top) {
  const { pending } = S.me, s = STORE[PLATFORM], inst = LS.get('inst') === '1';
  const head = `<div class="stat"><div class="st-head"><span class="orb wait">${ic('clock')}</span><div class="st-tx"><b>Проверяем оплату</b><span>${esc(pending.title)} · ${rub(pending.amount)}</span></div></div></div>`;
  if (APP) { el.innerHTML = top + head + `<div class="cap">Помощь</div><div class="group">${row('chat', 'Написать в поддержку', '', '', 'support')}</div>` + tgRow(); return; }   // в APK VPN встроен — ставить нечего
  el.innerHTML = top + head + `
    <div class="cap">Пока ждёте</div>
    <div class="prep"><img src="amnezia.png?v=1" alt="Значок AmneziaVPN" width="52" height="52"><div class="tx"><b>${inst ? 'AmneziaVPN установлена' : 'Установите AmneziaVPN'}</b></div>${inst ? `<span class="val ok-v">${ic('check', 's')}</span>` : ''}</div>
    ${inst ? '' : `<button class="pill dark sm" style="margin-top:10px" data-act="inst" data-url="${s.url}">${ic('down', 's')}${s.t}</button>`}
    <div class="cap">Помощь</div><div class="group">${row('chat', 'Написать в поддержку', '', '', 'support')}</div>`;
}

/* Что это за список — самыми простыми словами: зачем он, что будет без него, как поставить */
function splitSheet(got) {
  const { split, sub } = S.me, iss = splitIssue();
  const guide = `<button class="pill dark sm" style="margin-top:10px" data-act="split-how">${ic('play', 's')}Как загрузить</button>`;
  if (got) return guideOpen('am-split');
  const now = iss === 'block' ? `<div class="alert dng" style="margin:0 0 6px"><span class="ic">${ic('alert')}</span><div class="tx"><b>Не открылись через VPN</b><span>${esc(siteList(sub.block) || 'Российские сайты')}</span></div></div>`
    : iss === 'new' ? `<div class="alert warn" style="margin:0 0 6px"><span class="ic">${ic('alert')}</span><div class="tx"><b>Вышел новый список</b></div></div>` : '';
  sheet(`<h2>Список сайтов без VPN</h2>${now}
    <div class="why">
      <div class="why-i"><span class="n">${ic('globe', 's')}</span><div><b>Банки и Госуслуги — напрямую</b></div></div>
      <div class="why-i"><span class="n dng">${ic('lock', 's')}</span><div><b>Без списка — не пускают</b></div></div>
      <div class="why-i"><span class="n ok">${ic('check', 's')}</span><div><b>VPN не выключаете</b></div></div></div>
    <div class="group">${row('file', esc(split.name || 'Список сайтов'), (split.ver ? `версия ${split.ver} · ` : '') + 'обновлён ' + dShort(split.updated * 1000), iss ? '<span class="badge">новый</span>' : 'скачан')}</div>
    <div class="cta-wrap"><button class="pill" data-act="split-send">${ic('download', 's')}Скачать список</button>${guide}</div>`);
}

/* ---------- устройство: его ключ без лишних вопросов ---------- */
S.keys = {};
async function getKey(id) { if (!S.keys[id]) S.keys[id] = await api('/api/key?device=' + id); return S.keys[id]; }
/* iPhone: у AmneziaVPN нет ссылки для открытия (ни URL-схемы, ни Universal Link — только файлы .vpn/.conf/.backup), а Telegram
   по downloadFile открывает лишь «Сохранить в Файлы». Поэтому ключ отдаём файлом .vpn в меню «Поделиться» прямо по нажатию:
   человек выбирает AmneziaVPN, тот показывает «Новое соединение» → «Подключиться». Меню открывается только сразу по нажатию
   (без ожидания сети) — файл готовим заранее. Нет меню с файлом — наша страница ключа в браузере, там та же одна кнопка.
   .backup (сервер + сайты) сюда не годится: AmneziaVPN спрашивает «Все текущие настройки будут сброшены» и заменяет серверы. */
const IOS_KEYSHARE = PLATFORM === 'ios' && !APP;
const KF = {};
const canShareFile = () => { try { return !!(window.File && navigator.canShare && navigator.canShare({ files: [new File(['vpn://'], 'k.vpn', { type: 'text/plain' })] })); } catch (e) { return false; } };
function keyFilePrep(id) { return KF[id] ? Promise.resolve(KF[id]) : getKey(id).then(k => (KF[id] = new File([k.link], amKeyName(), { type: 'text/plain' }))); }
async function keyShare(id) {   // 'shared' — выбрали приложение; 'page' — открыли нашу страницу ключа; '' — передумали
  const f = KF[id];
  if (f && canShareFile()) {
    try { await navigator.share({ files: [f] }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return ''; }
  }
  const k = await getKey(id);
  if (!k.open) throw new Error('Не получилось — возьмите файл ключа');
  PF.openLink(k.open); return 'page';
}
function keyTiles(d, here) {
  const t = (act, icon, label, extra = '') => `<button class="act" data-act="${act}" data-dev="${d.id}" ${extra}>${ic(icon)}<span>${label}</span></button>`;
  const main = !here || APP ? '' : PLATFORM === 'android' ? `<button class="act main" data-act="k-open" data-dev="${d.id}">${ic('bolt', 's')}<span>Открыть в AmneziaVPN</span></button>`
    : PLATFORM === 'ios' ? (keyFilePrep(d.id).catch(() => {}), `<button class="act main" data-act="k-share" data-dev="${d.id}">${ic('bolt', 's')}<span>Добавить в AmneziaVPN</span></button>`)
    : `<button class="act main" data-act="k-copy" data-dev="${d.id}">${ic('copy', 's')}<span>Скопировать ключ</span></button>`;
  return `<div class="acts4">${main}${here && PLATFORM === 'desktop' ? '' : t('k-copy', 'copy', 'Скопировать')}${t('k-qr', 'qr', 'QR-код')}${t('k-file', 'download', 'Файл ключа', 'data-fmt="file"')}${t('k-chat', 'send', 'Прислать в чат')}</div>`;
}
/* Код устройства (владелец 05.12): первым делом — шесть цифр. Их вводят в нашем приложении (APK, LayerTeam.exe), и оно входит
   сразу этим устройством. Под кодом — ссылки на приложения: нажал — ссылка скопирована, отправил себе на то устройство.
   AmneziaVPN (ключ, QR) — вторым планом ниже. Код одноразовый, живёт сутки; окно каждый раз спрашивает актуальный (сервер
   выдаёт новый, если старый введён или скоро истечёт). В самом приложении у своего устройства кода нет — оно уже вошло. */
S.dcode = {};
const dvcOn = d => !(APP && d.id === myDev());
function dvcHtml(c) {
  if (!c) return `<div class="skel" style="height:86px"></div><div class="skel" style="height:56px"></div>`;
  const s = String(c.code || ''), dg = (s.slice(0, 3) + ' ' + s.slice(3)).split('').map((ch, k) => ch === ' ' ? '<em></em>' : `<i style="--i:${k}">${ch}</i>`).join('');
  const app = (url, logo, name) => url ? `<button class="dvc-app" data-act="dl-copy" data-url="${esc(url)}" data-what="${name}">${logo}<span>${name}</span><span class="dvc-cp">${ic('copy', 's')}${ic('check', 's')}</span></button>` : '';
  return `<div class="dvc-code"><small>Код для приложения</small><b class="num">${dg}</b><button class="ict-b" data-act="copy" data-text="${s}" aria-label="Скопировать код">${ic('copy')}</button></div>
    <div class="dvc-apps">${app(c.apk, ANDR, 'Android')}${app(c.win, WINL, 'Windows')}</div>`;
}
function dvcLoad(id, get) {   // get — свой запрос (админ: код устройства клиента)
  (get ? get() : api('/api/dev/code?device=' + id)).then(c => {
    const old = S.dcode[id]; S.dcode[id] = c;
    const box = $('#sheet .dvc'); if (!box || +box.dataset.dev !== id || (old && old.code === c.code && box.querySelector('.dvc-code'))) return;
    box.innerHTML = dvcHtml(c);
  }).catch(e => { const box = $('#sheet .dvc'); if (box && +box.dataset.dev === id) box.innerHTML = `<p class="note">${esc(e.message || 'Нет связи')}</p>`; });
}
function devOpen(id, other) {
  const d = S.me.sub.devices.find(x => x.id === id); if (!d) return; S.dev = d;
  const ds = devSt(d), mine = d.id === myDev();
  const code = dvcOn(d);
  const head = `<div class="dv-head"><span class="dv-ic ${ds}">${ic(devIc(d))}</span><div class="tx"><h2>${esc(d.name)}</h2><small>${devLine(d)}${mine ? ' · это устройство' : ''}</small></div>
    <button class="round" data-act="dev-rename" aria-label="Переименовать">${ic('edit', 's')}</button></div>`
    + (code ? `<div class="dvc" data-dev="${d.id}">${dvcHtml(S.dcode[d.id])}</div><div class="cap">AmneziaVPN</div>` : '');
  if (code) dvcLoad(d.id);
  const del = S.me.sub.devices.length > 1 ? `<button class="lnk dng-l" data-act="dev-del">Удалить устройство</button>` : '';
  if (ds === 'new') {
    const elsewhere = other || (KINDS[d.kind] && d.kind !== HERE);
    sheet(head + (elsewhere
      ? `${keyTiles(d, false)}
         <button class="pill dark sm" style="margin-top:10px" data-act="flow-start" data-id="${d.id}">${ic(KINDS[HERE].ic, 's')}Подключить на ${KINDS[HERE].here}</button>
         <div class="dv-foot">${del}</div>`
      : `<p class="sub">Где подключаем?</p><div class="group">
          ${row([KINDS[HERE].ic, 'acc'], 'На ' + KINDS[HERE].here, '', '', 'flow-start', `data-id="${d.id}"`)}
          ${row('send', 'На другом устройстве', '', '', 'dev-other', `data-id="${d.id}"`)}</div>
         <div class="dv-foot">${del}</div>`));
    return;
  }
  sheet(head + `${keyTiles(d, mine || d.kind === HERE || !d.kind)}<div class="dv-foot">${del}</div>`);
}

/* ---------- добавить устройство: проверяем тариф, при нехватке — сразу доплата ---------- */
function addDevice(kind) {
  const { sub } = S.me;
  if (sub.devices.length < sub.max_devices || isAdm()) {
    S.newKind = KINDS[kind] ? kind : (sub.devices.some(d => d.kind === HERE) ? (HERE === 'phone' ? 'computer' : 'phone') : HERE);
    S.newName = '';
    return addDraw();
  }
  if (sub.own) return sheet(`<h2>Все устройства заняты</h2><p class="sub">${sub.max_devices} из ${sub.max_devices}</p>
    <div class="cta-wrap"><button class="pill" data-act="support">${ic('chat', 's')}Написать</button></div>`);
  api('/api/upgrade').then(d => {
    if (!d.options.length) return sheet(`<h2>Все устройства заняты</h2><p class="sub">${sub.max_devices} из ${sub.max_devices}</p>
      <div class="cta-wrap"><button class="pill dark" data-act="sheet-close">Понятно</button></div>`);
    S.up = d.options; S.upPick = d.options[0].tariff_id; upDraw();
  }).catch(fail);
}
function addDraw() {
  const k = S.newKind;
  sheet(`<h2>Новое устройство</h2>
    <div class="seg kind">${Object.entries(KINDS).map(([id, v]) => `<button class="${id === k ? 'on' : ''}" data-act="kind-pick" data-k="${id}">${ic(v.ic, 's')}${v.t}</button>`).join('')}</div>
    <label class="f">Название, чтобы не перепутать</label><input class="field" id="dv-name" maxlength="40" value="${esc(S.newName || KINDS[k].t)}" placeholder="Например: Телефон мамы">
    <div class="cta-wrap"><button class="pill" data-act="dev-add-go">Добавить</button></div>`);
}
function upDraw() {
  const { sub } = S.me, q = S.up, cur = q.find(x => x.tariff_id === S.upPick) || q[0];
  sheet(`<h2>Все устройства заняты</h2><p class="sub">${sub.max_devices} из ${sub.max_devices} · доплата за ${cur.days_left} ${daysW(cur.days_left)}</p>
    ${q.map(x => `<button class="tariff ${x.tariff_id === cur.tariff_id ? 'on' : ''}" data-act="up-pick" data-id="${x.tariff_id}"><span class="radio">${ic('check', 'xs')}</span>
      <span class="t"><b>До ${x.devices} ${devW(x.devices)}</b><small>можно добавить ещё ${x.devices - sub.devices.length}</small></span><span class="p num"><b>+${rub(x.amount)}</b></span></button>`).join('')}
    <div class="cta-wrap"><button class="pill" data-act="up-pay">Доплатить ${rub(cur.amount)}</button>
    <button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">${sub.devices.length > 1 ? 'Нет, удалю старое устройство' : 'Не сейчас'}</button></div>`);
}

/* ---------- тариф: покупка и продление в одной шторке ---------- */
function convNote(cur) {
  const sub = S.me.sub; if (!cur || !sub.active || !sub.rate || sub.max_devices === S.planDev || !sub.exp) return '';
  const left = (sub.exp - Date.now()) / 864e5, nl = left * sub.rate / (cur.price / cur.days);
  return left > .5 ? `<div class="note">${Math.round(left)} ${daysW(Math.round(left))} → ${Math.round(nl)} ${daysW(Math.round(nl))} на новом тарифе</div>` : '';
}
function planSheet(kind) {
  const { sub } = S.me, tiers = tiersAll();
  if (!tiers.length) return toast('Тарифов пока нет — напишите в поддержку', 'info');
  S.planKind = kind;
  if (S.gpMode === 'gift' && gpCan()) return gpPlanSheet();   // переключатель «в подарок»
  if (!tiers.includes(S.planDev)) S.planDev = tiers.includes(sub.max_devices) ? sub.max_devices : tiers[0];
  const list = tierList(S.planDev);   // якорь — первая строка: сроки от года к месяцу, выбраны 3 месяца (или свой срок, если он длиннее)
  if (!list.find(t => t.id === S.tariff)) { const want = Math.max(90, sub.period_days || 0);
    S.tariff = (list.find(t => t.days === want) || list.find(t => t.days >= 85) || list[list.length - 1]).id; }
  const cur = list.find(t => t.id === S.tariff), base = Math.max(...list.map(t => t.price / t.days)), tooMany = sub.devices.length > S.planDev;
  sheet(`${gpHead(kind === 'buy' ? 'Выберите тариф' : 'Продление', false)}
    ${kind !== 'buy' && sub.active && sub.exp > Date.now() ? `<p class="sub">сейчас до ${dLong(sub.exp)}</p>` : ''}
    ${tiers.length > 1 ? `<div class="seg">${tiers.map(n => `<button class="${n === S.planDev ? 'on' : ''}" data-act="plan-dev" data-n="${n}">${n === 1 ? '1 устройство' : 'До ' + n + ' ' + devW(n)}</button>`).join('')}</div>` : ''}
    ${[...list].reverse().map(t => { const save = Math.round((1 - t.price / t.days / base) * 100), pm = Math.round(t.price / t.days * 30);
      return `<button class="tariff ${t.id === S.tariff ? 'on' : ''}" data-act="pick" data-id="${t.id}"><span class="radio">${ic('check', 'xs')}</span>
        <span class="t"><b>${esc(t.title)}${save >= 3 ? `<span class="badge">−${save}%</span>` : ''}</b><small>${t.days} ${daysW(t.days)}</small></span>
        <span class="p num"><b>${rub(t.price)}</b>${t.days > 45 ? `<small>${rub(pm)} / мес</small>` : ''}</span></button>`; }).join('')}
    ${tooMany ? `<div class="note">Сначала удалите лишние устройства: сейчас ${sub.devices.length}</div>` : convNote(cur)}
    <div class="cta-wrap"><button class="pill" data-act="plan-pay" ${tooMany || !cur ? 'disabled' : ''}>Оплатить ${cur ? rub(cur.price) : ''}</button></div>`);
}
/* Оплата переводом по номеру телефона. Банк получателя показан его значком — его узнают, не читая;
   номер крупно, у номера и суммы — кнопки-значки «скопировать». */
const OZON_MARK = '<svg class="bk-svg" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#005bff"/><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.6" cy="20" r="3.5"/><path d="M13 16.5h5.6L13 23.5h5.6"/><circle cx="24.1" cy="20" r="3.5"/><path d="M29.6 23.5v-4.2a2.8 2.8 0 0 1 5.6 0v4.2"/></g></svg>';
// банк, куда приходят деньги: [код в СБП, название, цвет значка, буква, цвет буквы]
const PAY_TO = [['100000000111', 'Сбербанк', '#21a038', 'С'], ['100000000004', 'Т-Банк', '#ffdd2d', 'Т', '#16171a'], ['100000000005', 'ВТБ', '#0a2973', 'ВТБ'],
  ['100000000008', 'Альфа-Банк', '#ef3124', 'А'], ['100000000273', 'Озон Банк', '#005bff', 'O'], ['100000000001', 'Газпромбанк', '#1f3f8f', 'Г'],
  ['100000000007', 'Райффайзен', '#fee600', 'Р', '#16171a'], ['100000000013', 'Совкомбанк', '#0b3d8c', 'С'], ['100000000150', 'Яндекс Банк', '#fc3f1d', 'Я'],
  ['100000000010', 'ПСБ', '#f26722', 'П'], ['100000000017', 'МТС Банк', '#e30611', 'М'], ['100000000016', 'Почта Банк', '#22409a', 'П'],
  ['100000000020', 'Россельхозбанк', '#007a3d', 'Р'], ['100000000018', 'ОТП Банк', '#52ae30', 'О'], ['100000000259', 'WB Банк', '#cb11ab', 'WB']];
const payToName = id => (PAY_TO.find(x => x[0] === id) || [])[1] || '';
const bankMark = b => b[0] === '100000000273' ? OZON_MARK : `<span class="bk-mark ${b[3].length > 1 ? 'sm' : ''}" style="--bk:${b[2]};--bk-ink:${b[4] || '#fff'}">${b[3]}</span>`;
const fmtPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9)}` : (p || ''); };
// строка со значением и кнопкой-значком «скопировать»; после нажатия значок на миг становится галочкой
const cpBtn = (text, what, cls = '') => `<button class="cpb ${cls}" data-act="copy" data-text="${esc(text)}" aria-label="Скопировать ${what}" title="Скопировать ${what}">${ic('copy')}${ic('check')}</button>`;
const cpField = (label, show, text, cls = '') => `<div class="cpf ${cls}"><span class="cpf-t"><small>${label}</small><b class="num">${show}</b></span>${text ? cpBtn(text, label.toLowerCase()) : ''}</div>`;
function cpFlash(el) { if (!el || !el.classList.contains('cpb')) return; el.classList.add('ok'); clearTimeout(el._ok); el._ok = setTimeout(() => el.classList.remove('ok'), 1500); }
let payFile = null, payCtx = null;
function payOpen(o) {
  const t = S.me.tariffs.find(x => x.id === o.tariffId); if (!t) return; payFile = null; payCtx = o;
  const amount = o.amount || t.price, pay = S.me.pay || {}, bank = PAY_TO.find(x => x[0] === pay.bank), det = S.me.pay_details || '';
  // номер из старых реквизитов текстом — пока в настройках не заполнено поле «Номер»
  const oldPhone = pay.phone ? '' : ((det.match(/\+?\d[\d\s()\-]{9,}\d/) || [''])[0]).replace(/[^\d+]/g, '');
  // старые реквизиты текстом (их пока видит рабочая версия) не дублируем, если там тот же номер
  const extra = pay.phone && !det.replace(/\D/g, '').includes(pay.phone.slice(1)) ? det : '';
  const req = pay.phone ? `<div class="reqs">
      ${bank ? `<div class="rq-bank">${bankMark(bank)}<span><b>${esc(bank[1])}</b><small>перевод по номеру телефона</small></span></div>` : ''}
      ${cpField('Номер телефона', esc(fmtPhone(pay.phone)), '+' + pay.phone, 'big')}
      ${pay.name ? cpField('Получатель', esc(pay.name), '') : ''}
      ${cpField('Сумма', rub(amount), String(Math.round(amount)))}</div>
    ${extra ? `<div class="note" style="margin-top:10px">${esc(extra)}</div>` : ''}`
    : `<div class="note">${esc(det) || 'Реквизиты пока не указаны — напишите в поддержку.'}</div>
    ${oldPhone ? `<div class="reqs" style="margin-top:10px">${cpField('Номер телефона', esc(fmtPhone(oldPhone)), oldPhone, 'big')}</div>` : ''}`;
  const gto = o.gift && o.to ? gpList().find(x => x.state === 'claimed' && x.to === o.to) : null;
  sheet(`<h2>${rub(amount)}</h2><p class="sub">${o.gift ? `${ic('gift', 'xs')} ${esc(t.title)}${gto ? ' · ' + esc(gto.name) : ''}` : o.upgrade ? `Тариф до ${t.devices} ${devW(t.devices)} · срок не меняется` : `${esc(t.title)} · ${t.days} ${daysW(t.days)} · ${(t.devices || 1) === 1 ? '1 устройство' : 'до ' + t.devices + ' ' + devW(t.devices)}`}</p>
    <div class="cap" style="margin-top:6px">1 · Переведите ${rub(amount)} по номеру телефона</div>
    ${req}
    <div class="cap">2 · Прикрепите скриншот перевода</div>
    <button class="drop" data-act="pay-file" id="pay-drop">${ic('image')}<span>Выбрать скриншот</span></button>
    <input type="file" id="pay-input" accept="image/*" hidden>
    <div class="cta-wrap"><button class="pill" id="pay-send" data-act="pay-send" disabled>${S.me.credit_ok && !o.gift && !o.upgrade ? 'Я перевёл' : 'Отправить на проверку'}</button></div>`);
  $('#pay-input').onchange = e => { payFile = e.target.files[0] || null; const d = $('#pay-drop');
    if (payFile) { d.classList.add('has'); d.innerHTML = `<img src="${URL.createObjectURL(payFile)}" alt=""><span>Скриншот выбран<br><small style="color:var(--dim)">нажмите, чтобы заменить</small></span>`; $('#pay-send').disabled = false; haptic(); } };
}
async function paySend(btn) {
  await busy(btn, async () => {
    const fd = new FormData(); fd.append('tariff_id', payCtx.tariffId); fd.append('screenshot', payFile); if (payCtx.upgrade) fd.append('upgrade', '1');
    if (payCtx.gift) { fd.append('gift', '1'); if (payCtx.to) fd.append('gift_to', payCtx.to); }   // подарочный срок другому человеку
    await api('/api/pay', { body: fd }); await reloadMe(); sheetClose(); haptic('ok');
    if (!(S.me.sub.credit_until > Date.now())) toast('Отправлено на проверку', 'check');   // VPN включился сразу — это видно по кругу, без надписи
    go('home', true);
  });
}

/* ---------- первое подключение: на весь экран, выйти можно с любого шага ---------- */
const F = { dev: 0, step: '', t: 0, base: 0, tried: false, inst: false, split: false, ok: false, until: 0 };
function flowStart(id) {
  const devs = S.me.sub.devices;
  const d = id ? devs.find(x => x.id === id)
    : devs.find(x => x.id === myDev() && devSt(x) === 'new') || devs.find(x => devSt(x) === 'new' && (x.kind === HERE || !x.kind)) || devs.find(x => devSt(x) === 'new');
  if (!d) return addDevice(HERE);
  sheetClose();
  // Про установку AmneziaVPN не спрашиваем, если она тут уже точно есть: ставили, пока ждали оплату; по этому ключу уже шёл трафик;
  // или VPN уже работал на устройстве того же типа (старые устройства без типа считаем своими — это обычно тот же телефон).
  const has = LS.get('inst') === '1' || d.used || !!myDev() || devs.some(x => x.used && (x.kind === HERE || !x.kind));
  Object.assign(F, { dev: d.id, base: d.last || 0, tried: false, inst: false, split: false, ok: false, noApp: has, gk: 0, gb: 0 });
  flowGo('key');
}
const flowSteps = () => ['key'];   // раздельное туннелирование — по желанию, в своём разделе на главной (клиенту было «слишком сложно»)
function flowGo(step) {
  F.step = step; clearTimeout(F.t);
  if (step === 'app') F.noApp = false;
  let f = $('#flow'); if (!f) { f = document.createElement('div'); f.id = 'flow'; document.body.appendChild(f); }
  const steps = flowSteps(), i = steps.indexOf(step), s = STORE[PLATFORM];
  let body = '', foot = '';
  if (step === 'app') {
    body = `<img class="appicon" src="amnezia.png?v=1" alt="Значок AmneziaVPN" width="84" height="84"><h2>Нужна AmneziaVPN</h2>
`;
    foot = `<button class="pill ${F.inst ? 'dark' : ''}" data-act="inst" data-url="${s.url}" data-flow="1">${ic('down', 's')}${s.t}</button>
      <button class="pill ${F.inst ? '' : 'dark'}" data-act="flow-go" data-s="key">${F.inst ? 'Установил — дальше' : 'Уже установлена'}</button>
      ${s.alt ? `<button class="lnk" data-act="link" data-url="${s.alt[0]}">${s.alt[1]}</button>` : ''}
      ${PLATFORM === 'ios' && guideHas('appstore') ? `<button class="lnk" data-act="guide" data-slug="appstore">Не находится в App Store?</button>` : ''}`;
  } else if (step === 'key') {
    body = `<span class="wz-ic">${ic('key')}</span><h2>Добавьте VPN</h2>
      ${F.tried ? '<div class="wait-line"><span class="spin"></span><span>Ждём, когда VPN включится</span></div>' : ''}`;
    foot = '';
  } else if (step === 'banks') {
    body = `<span class="wz-ic ${F.ok ? 'ok' : ''}">${ic(F.ok ? 'check' : 'split')}</span><h2>${F.ok ? 'VPN работает. Последний шаг' : 'Список сайтов без VPN'}</h2>`;
    foot = '';
  } else {
    body = `<span class="wz-ic ok">${ic('check')}</span><h2>${F.ok ? 'VPN работает' : 'Готово'}</h2>`;
    foot = `<button class="pill" data-act="flow-close">Хорошо</button>${S.me.split.has_file ? `<button class="lnk" data-act="split-how">Банки без выключения VPN</button>` : ''}`;
    if (F.split) api('/api/split/done', { method: 'POST' }).catch(() => {});
  }
  f.innerHTML = `<div class="fl-top"><div class="fl-dash">${step === 'done' ? '' : steps.map((x, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="round" data-act="flow-close" aria-label="Закрыть">${ic('x', 's')}</button></div>
    <div class="fl-body" key="${step}">${body}</div><div class="fl-foot">${foot}</div>`;
  f.classList.add('open'); syncBack();
  // на шаг — сразу пошаговая инструкция: шаг 1 с кнопкой («Скопировать ваш ключ» / «Скачать список»), дальше «Дальше»
  if (step === 'key' && !F.gk) { F.gk = 1; guideOpen('am-key', 0, null, { dev: F.dev }); }
  if (step === 'banks' && !F.gb) { F.gb = 1; guideOpen('am-split', 0, null, { dev: F.dev, start: F.split ? 2 : 0 }); }
  if (step === 'key' && F.tried) flowPoll();
}
function flowTried() { if (!$('#flow.open') || F.step !== 'key') return; if (!F.tried) { F.tried = true; F.until = Date.now() + 4 * 60 * 1000; flowGo('key'); } }
/* Ждём, когда сервер увидит трафик по ключу, — и сами переходим дальше, без кнопки «Добавил» */
function flowPoll() {
  clearTimeout(F.t);
  F.t = setTimeout(async () => {
    if (!$('#flow.open') || F.step !== 'key' || Date.now() > F.until) return;
    try {
      const me = await api('/api/me'), d = me.sub.devices.find(x => x.id === F.dev);
      if (d && d.used && d.last > F.base) { S.me = me; F.ok = true; LS.set('myDev', F.dev); haptic('ok'); if ($('#guide').classList.contains('open') && AM_KEYG.includes(G.slug)) { const e = G.steps.findIndex(x => x.end); if (e >= 0) { G.i = e; for (let k = 0; k < e; k++) G.done[k] = 1; guideStep(true); return; } guideClose(); }
        return flowGo(flowSteps().includes('banks') ? 'banks' : 'done'); }
    } catch (e) { /* сеть моргнула — попробуем ещё */ }
    flowPoll();
  }, 3000);
}
function flowBack() { const st = flowSteps(), i = st.indexOf(F.step); if (i > 0) { haptic(); flowGo(st[i - 1]); } else flowClose(); }
function flowClose() { clearTimeout(F.t); const f = $('#flow'); if (f) f.classList.remove('open'); syncBack(); reloadMe().then(() => { if (!S.stack.length) go(S.tab, true); }).catch(() => {}); }
const wzDone = () => {};   /* старый мастер подключения больше не используется */

/* ---------------- клиент: история ---------------- */
const EV_ICON = { payment: ['wallet', 'acc'], bonus: ['gift', 'acc'], server_move: ['server', 'acc'], rejected: ['x', 'dng'], admin_extend: ['plus', 'acc'], toggle: ['power', ''], own_on: ['gift', 'acc'], own_off: ['clock', ''], own_del: ['trash', 'dng'], linked: ['send', 'acc'], split_remind: ['split', 'warn'], split_fixed: ['check', 'acc'], gift: ['gift', 'acc'], gift_sent: ['send', 'acc'], ref_bonus: ['gift', 'acc'], ref_free: ['crown', 'acc'] };
function evRows(events) {
  return events.map(e => row(EV_ICON[e.kind] || 'info', esc(e.title), esc([e.note, dTime(e.ts * 1000)].filter(Boolean).join(' · ')),
    (e.days ? `<span class="ev-days num">+${e.days} дн.</span>` : '') + (e.amount && e.kind === 'payment' ? `<div class="num" style="font-size:12.5px">${rub(e.amount)}</div>` : ''))).join('');
}
async function scrHistory(el) {
  el.innerHTML = `<h1 class="large">Оплаты</h1><div class="skel"></div><div class="skel"></div>`;
  try {
    const { events } = await api('/api/history');
    el.innerHTML = `<h1 class="large">Оплаты</h1>` + (events.length ? `<div class="group">${evRows(events)}</div>`
      : `<div class="empty">${ic('clock')}<b>Пока пусто</b>Здесь появятся оплаты и начисленные дни</div>`);
  } catch (e) { fail(e); }
}

/* ---------------- поддержка: переписка ---------------- */
/* Как в мессенджере: шапка с собеседником, пузыри с временем и галочками «прочитано», поле ввода прижато к низу экрана. */
const hhmm = ts => { const d = new Date(ts * 1000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function dayName(ts) {
  const d = new Date(ts * 1000), t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return diff === 0 ? 'Сегодня' : diff === 1 ? 'Вчера' : dLong(ts * 1000);
}
const TICK1 = '<svg class="tk" viewBox="0 0 16 11" aria-hidden="true"><path d="M1.5 5.8 5 9.2 14.5 1.5"/></svg>';
const TICK2 = '<svg class="tk two" viewBox="0 0 21 11" aria-hidden="true"><path d="M1.5 5.8 5 9.2 14.5 1.5M9.6 8.7l.5.5L19.5 1.5"/></svg>';
const AV_TONES = ['184, 243, 60', '120, 170, 255', '255, 140, 170', '255, 190, 80', '140, 230, 200', '190, 150, 255'];
function avatar(name, id, cls = '') {
  const ini = String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
  return `<span class="av ${cls}" style="--av:${AV_TONES[Math.abs(+id || 0) % AV_TONES.length]}">${esc(ini)}</span>`;
}
const supAv = (cls = '') => `<span class="av sup ${cls}">${ic('chat', 's')}</span>`;
const linkify = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<span class="lnk-in" data-act="link" data-url="${u}">${u}</span>`);

function msgHtml(m, mine, pos, o, fresh) {
  const meta = `<span class="mt num">${hhmm(m.ts)}${mine ? (m.seen ? TICK2 : TICK1) : ''}</span>`, sp = '<span class="mt-sp"></span>';
  let body;
  if (m.kind === 'image') body = `<div class="bub media${m.text ? ' capt' : ''}"><img src="${SRV('/media/' + esc(m.file))}" alt="" loading="lazy" data-act="zoom" data-src="${SRV('/media/' + esc(m.file))}">${m.text ? `<div class="tx">${linkify(m.text)}${sp}</div>` : ''}${meta}</div>`;
  else if (m.kind === 'file') body = `<div class="bub card"><button class="m-att" data-act="link" data-url="${SRV_ORIGIN()}/media/${esc(m.file)}"><span class="fi">${ic('file', 's')}</span><span class="fn"><b>${esc(m.file_name || 'Файл')}</b><small>Файл · открыть</small></span></button>${m.text ? `<div class="tx">${linkify(m.text)}</div>` : ''}${meta}</div>`;
  else if (m.kind === 'guide') body = `<div class="bub card guide"><button class="m-att" ${m.guide_ok ? `data-act="guide" data-slug="${esc(m.guide)}"` : 'disabled'}><span class="fi">${ic('book', 's')}</span><span class="fn"><b>${esc(m.guide_title)}</b><small>${m.guide_ok ? 'Инструкция по шагам' : 'Инструкция удалена'}</small></span>${m.guide_ok ? '<span class="go">Открыть</span>' : ''}</button>${m.text ? `<div class="tx">${linkify(m.text)}</div>` : ''}${meta}</div>`;
  else body = `<div class="bub"><span class="tx">${linkify(m.text)}</span>${sp}${meta}</div>`;
  const av = mine ? '' : `<span class="av-slot">${pos.last ? o.msgAv : ''}</span>`;
  return `<div class="msg ${mine ? 'me' : 'they'}${pos.first ? ' first' : ''}${pos.last ? ' tail' : ''}${fresh ? ' fresh' : ''}">${av}${body}</div>`;
}

function chatPage(el, o) { /* o: {title, sub, url, mine(msg), admin, headAv, msgAv, empty(), onLoad(d, pg, o)} */
  let file = null, maxId = 0;
  const scr = el.closest('.screen'); scr.classList.add('chat-scr');
  const head = () => { $('.nav', scr).innerHTML = `<button class="round" data-act="pop" aria-label="Назад">${ic('back')}</button>
    <div class="ch-head">${o.headAv}<span class="tx"><b>${esc(o.title)}</b><small>${o.sub}</small></span></div>${o.navRight || ''}`; };
  head(); o.redraw = head;
  el.innerHTML = `${o.admin ? '<div class="ch-strip" hidden></div>' : ''}
    <div class="chat" role="log"><div class="chat-in"><div class="skel" style="width:62%"></div><div class="skel" style="width:48%;align-self:flex-end"></div></div></div>
    <div class="composer-wrap">${o.quick ? `<div class="qreply">${o.quick.map(([t, full]) => `<button data-q="${esc(full)}">${esc(t)}</button>`).join('')}</div>` : ''}
      <div class="att-prev" hidden></div>
      <div class="composer"><button class="round att-btn" aria-label="Прикрепить фото или файл">${ic('clip', 's')}</button>
        ${o.admin ? `<button class="round guide-btn" aria-label="Отправить инструкцию">${ic('book', 's')}</button>` : ''}
        <textarea class="field" rows="1" placeholder="Сообщение" maxlength="2000"></textarea><button class="round send" aria-label="Отправить" disabled>${ic('send', 's')}</button></div></div>
    <input type="file" class="att-in" hidden>`;
  const box = $('.chat', el), inner = $('.chat-in', el), ta = $('textarea', el), btn = $('.send', el), inp = $('.att-in', el), prev = $('.att-prev', el), qr = $('.qreply', el);
  const draw = list => {
    const same = (a, b) => a && b && !!a.from_admin === !!b.from_admin && Math.abs(a.ts - b.ts) < 600 && dayName(a.ts) === dayName(b.ts);
    let html = '', day = '';
    list.forEach((m, i) => {
      const dn = dayName(m.ts); if (dn !== day) { html += `<div class="chat-day"><span>${dn}</span></div>`; day = dn; }
      html += msgHtml(m, o.mine(m), { first: !same(list[i - 1], m), last: !same(m, list[i + 1]) }, o, maxId && m.id > maxId);
    });
    const last = list[list.length - 1];
    if (!o.admin && last && o.mine(last) && !list.some(m => !o.mine(m) && m.id > last.id))   // ждём ответа — скажем, где он появится
      html += `<div class="ch-hint ${last.seen ? 'seen' : ''}"><span class="ticks">${ic('check', 'xs')}${last.seen ? ic('check', 'xs') : ''}</span>${last.seen ? 'Прочитано' : 'Доставлено'}</div>`;
    inner.innerHTML = list.length ? html : o.empty();
    box.classList.toggle('is-empty', !list.length);
    maxId = list.reduce((a, m) => Math.max(a, m.id), 0);
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  };
  el._draw = draw; el._url = o.url;
  const sync = () => { btn.disabled = !ta.value.trim() && !file; if (qr) qr.hidden = !!ta.value.trim(); };
  const setFile = f => { file = f; prev.hidden = !f;
    prev.innerHTML = f ? `${f.type.startsWith('image/') ? `<img src="${URL.createObjectURL(f)}" alt="">` : ic('file')}<span>${esc(f.name)}</span><button class="round rm" aria-label="Убрать">${ic('x', 'xs')}</button>` : '';
    if (f) $('.rm', prev).onclick = () => { inp.value = ''; setFile(null); }; sync(); };
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; };
  ta.oninput = () => { sync(); grow(); };
  const fill = t => { ta.value = t; grow(); sync(); ta.focus(); ta.setSelectionRange(t.length, t.length); haptic(); };
  inner.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) fill(q.dataset.q); });
  if (qr) qr.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) fill(q.dataset.q); });
  $('.att-btn', el).onclick = () => inp.click();
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; if (f.size > 24 * 1024 * 1024) return fail(new Error('Файл больше 24 МБ')); setFile(f); haptic(); };
  if (o.admin) $('.guide-btn', el).onclick = () => guidePicker(el);
  btn.onclick = () => busy(btn, async () => {
    let body; if (file) { body = new FormData(); body.append('text', ta.value); body.append('file', file); body.append('file_name', file.name); } else body = { text: ta.value };
    const d = await api(o.url, { body }); ta.value = ''; grow(); inp.value = ''; setFile(null); draw(d.messages); haptic('ok');
  }).then(() => { btn.innerHTML = ic('send', 's'); sync(); });
  api(o.url).then(d => { o.onLoad && o.onLoad(d, el, o); draw(d.messages); }).catch(fail);
}
function guidePicker(pg) { /* админ: отправить клиенту инструкцию по шагам */
  const list = S.me.guides.filter(g => g.steps || AM_OLD[g.slug]).map(g => AM_OLD[g.slug] ? { ...g, title: AMG[AM_OLD[g.slug]].title, steps: AMG[AM_OLD[g.slug]].steps.length, am: 1 } : g);
  sheet(`<h2>Отправить инструкцию</h2>
    ${list.length ? `<div class="group">${list.map(g => `<button class="row" data-slug="${g.slug}"><span class="ic acc">${ic(g.am ? 'play' : 'book')}</span><span class="tx"><b>${esc(g.title)}</b><small>${g.steps} ${plural(g.steps, 'шаг', 'шага', 'шагов')}</small></span><span class="chev">${ic('send', 's')}</span></button>`).join('')}</div>` : `<div class="note">Инструкций с шагами пока нет.</div>`}
    <button class="pill dark sm" style="margin-top:12px" data-act="a-guides-from-chat">${ic('plus', 's')}Создать новую инструкцию</button>`);
  $('#sheet-panel').querySelectorAll('.row[data-slug]').forEach(b => b.onclick = async () => {
    try { const d = await api(pg._url, { body: { text: '', guide: b.dataset.slug } }); pg._draw(d.messages); sheetClose(); haptic('ok'); toast('Инструкция отправлена', 'check'); } catch (e) { fail(e); } });
}

/* Клиент: пишет в поддержку. Пустой чат — не пустой экран, а подсказка с готовыми темами. */
function pgSupport(el) {
  S.me.support_unread = 0;
  const noTg = APP && S.me.user.id < 0;   // APK без Telegram: ответ придёт уведомлением на телефон
  chatPage(el, { title: 'Поддержка', sub: noTg ? 'ответим здесь' : 'ответим здесь и в чате бота', url: '/api/support', mine: m => !m.from_admin,
    headAv: supAv(), msgAv: supAv('sm'),
    empty: () => `<div class="ch-empty">${supAv('lg')}<b>Чем помочь?</b><span>Опишите, что случилось. Ответим здесь${noTg ? '.' : ', а уведомление придёт в чат бота.'}</span>
      <div class="ch-q">${['VPN не подключается', 'Не открывается сайт или банк', 'Вопрос по оплате', 'Подключить ещё устройство'].map(t => `<button data-q="${t}">${t}</button>`).join('')}</div></div>` });
}

/* Поддержка: список переписок как в мессенджере */
function chatWhen(ts) { const dn = dayName(ts); return dn === 'Сегодня' ? hhmm(ts) : dn === 'Вчера' ? 'вчера' : dShort(ts * 1000); }
function chatSnippet(t) {
  t = Object.assign({}, t, { text: t.body != null ? t.body : t.text });
  const what = t.kind === 'image' ? `${ic('image', 'xs')}${t.text ? esc(t.text) : 'Фото'}` : t.kind === 'file' ? `${ic('file', 'xs')}${esc(t.file_name || 'Файл')}`
    : t.kind === 'guide' ? `${ic('book', 'xs')}Инструкция` : esc(t.text);
  return (t.from_admin ? '<span class="you">Вы:</span> ' : '') + what;
}
function pgTickets(el) {
  S.tFilter = S.tFilter || 'all';
  const draw = () => {
    const all = S.threads || [], wait = all.filter(t => !t.from_admin), list = S.tFilter === 'wait' ? wait : all;
    $('#tf', el).innerHTML = [['all', 'Все'], ['wait', `Ждут ответа${wait.length ? ' · ' + wait.length : ''}`]].map(([k, t]) => `<button class="${S.tFilter === k ? 'on' : ''}" data-k="${k}">${t}</button>`).join('');
    $('#tlist', el).innerHTML = list.length ? `<div class="group">${list.map(t => `<button class="row th" data-act="a-thread" data-id="${t.tg_id}">
      ${avatar(t.name, t.tg_id)}<span class="tx"><span class="th-top"><b>${esc(t.name)}${t.demo ? '<span class="tag">пример</span>' : ''}</b><time class="${t.unread ? 'on' : ''}">${chatWhen(t.ts)}</time></span>
      <span class="th-bot"><small>${chatSnippet(t)}</small>${t.unread ? `<span class="badge">${t.unread}</span>` : !t.from_admin ? '<span class="th-wait">ждёт ответа</span>' : ''}</span></span></button>`).join('')}</div>`
      : `<div class="empty">${ic('chat')}<b>${S.tFilter === 'wait' ? 'Все отвечены' : 'Переписок пока нет'}</b>${S.tFilter === 'wait' ? 'Новые вопросы клиентов появятся здесь' : 'Когда клиент напишет в поддержку, сообщение появится здесь и придёт вам в чат бота'}</div>`;
  };
  el.innerHTML = `<h1 class="large">Чаты</h1><div class="fchips" id="tf"></div><div id="tlist"><div class="skel"></div><div class="skel"></div></div>`;
  $('#tf', el).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; S.tFilter = b.dataset.k; haptic(); draw(); };
  draw();
  api('/api/admin/support').then(d => { S.threads = d.threads; draw(); }).catch(fail);
}

/* Поддержка: переписка с человеком. Сверху — коротко о нём: срок, подключался ли, отказы банков. */
const QUICK = [['Сейчас посмотрю', 'Здравствуйте! Сейчас посмотрю.'],
  ['Новый список', 'Скачайте в приложении новый список сайтов и загрузите его в AmneziaVPN — там же есть инструкция по шагам.'],
  ['Переподключить', 'Удалите сервер в AmneziaVPN и подключитесь заново кнопкой «Подключить» в приложении.'],
  ['Всё работает?', 'Всё заработало?']];
function threadStrip(i) {
  if (!i || !i.has_key) return i && i.has_key === false ? '<span>без подписки</span>' : '';
  const c = [];
  if (i.own) c.push('<span>свой · без срока</span>');
  else if (i.unlim) c.push('<span>без срока</span>');
  else if (i.active) c.push(`<span class="${i.days_left <= 3 ? 'warn' : ''}">до ${dLong(i.exp)} · ${i.days_left} дн.</span>`);
  else if (i.exp) c.push('<span class="dng">подписка закончилась</span>');
  if (i.used === false) c.push('<span class="warn">ещё не подключался</span>');
  else if (i.last) c.push(Date.now() - i.last < ONLINE_MS ? '<span class="ok"><i class="dot-s on"></i>VPN в сети</span>' : `<span>в сети ${ago(i.last)}</span>`);
  if (i.max_devices > 1) c.push(`<span>${i.devices} из ${i.max_devices} устр.</span>`);
  if (i.block) c.push(`<span class="warn">не открылись сайты · ${i.block}</span>`);
  return c.join('');
}
const pgThread = id => el => chatPage(el, { title: 'Переписка', sub: '', url: '/api/admin/support/' + id, mine: m => !!m.from_admin, admin: true, quick: QUICK,
  headAv: avatar('', id), msgAv: avatar('', id, 'sm'),
  empty: () => `<div class="ch-empty"><b>Сообщений нет</b><span>Напишите человеку первым — сообщение придёт ему в чат бота.</span></div>`,
  onLoad: (d, pg, o) => {
    Object.assign(o, { title: d.name, sub: d.username ? '@' + esc(d.username) : 'Telegram', headAv: avatar(d.name, id), msgAv: avatar(d.name, id, 'sm'),
      navRight: `<button class="round" data-act="a-user" data-key="${esc(d.key)}" aria-label="Карточка клиента">${ic('users', 's')}</button>` });
    o.redraw();
    const st = $('.ch-strip', pg), html = threadStrip(d.info); st.innerHTML = html; st.hidden = !html;
    reloadMe();
  } });

/* ---------------- анимированные инструкции AmneziaVPN ----------------
   Экраны AmneziaVPN нарисованы по настоящим (снято с приложения 30.11.26): тёмная тема, оранжевый акцент, те же надписи.
   Не картинки — вёрстка: грузится мгновенно на слабой связи и показывает наш сервер. «Палец» подводится к кнопке и нажимает.
   Каждый шаг — короткий ролик по кругу: посмотрел → свернул Telegram → повторил → вернулся, и здесь открыт тот же шаг. */
const AMI = {
  share: '<circle cx="17.5" cy="5.5" r="2.4"/><circle cx="6.5" cy="12" r="2.4"/><circle cx="17.5" cy="18.5" r="2.4"/><path d="m8.6 10.8 6.8-4M8.6 13.2l6.8 4"/>',
  dots: '<circle cx="12" cy="5.5" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="12" cy="18.5" r=".9"/>',
  signal: '<circle cx="12" cy="12" r="1.6"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  apps: '<path d="m7 3.5 3.5 6h-7z"/><circle cx="17" cy="6.8" r="3.2"/><rect x="3.8" y="13.8" width="6.4" height="6.4" rx="1"/><rect x="13.8" y="13.8" width="6.4" height="6.4" rx="3.2"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  amz: '<path d="M12 3.5 5.5 20.5M12 3.5l6.5 17M8 14h8"/><circle cx="12" cy="12" r="8.5"/>',
  xc: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  sfile: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
};
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// значки — из самой AmneziaVPN (client/images/controls/*.svg), чтобы человек узнавал кнопки
const AMX = {"home":["0 0 24 24","<path d=\"M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 22V12H15V22\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"share":["0 0 24 24","<path d=\"M18 8C19.6569 8 21 6.65685 21 5C21 3.34315 19.6569 2 18 2C16.3431 2 15 3.34315 15 5C15 6.65685 16.3431 8 18 8Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 15C7.65685 15 9 13.6569 9 12C9 10.3431 7.65685 9 6 9C4.34315 9 3 10.3431 3 12C3 13.6569 4.34315 15 6 15Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M18 22C19.6569 22 21 20.6569 21 19C21 17.3431 19.6569 16 18 16C16.3431 16 15 17.3431 15 19C15 20.6569 16.3431 22 18 22Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8.58997 13.5098L15.42 17.4898\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15.41 6.50977L8.58997 10.4898\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"gear":["0 0 24 24","<path d=\"M12.22 2H11.78C11.2496 2 10.7409 2.21071 10.3658 2.58579C9.99072 2.96086 9.78 3.46957 9.78 4V4.18C9.77964 4.53073 9.68706 4.87519 9.51154 5.17884C9.33602 5.48248 9.08374 5.73464 8.78 5.91L8.35 6.16C8.04596 6.33554 7.70108 6.42795 7.35 6.42795C6.99893 6.42795 6.65404 6.33554 6.35 6.16L6.2 6.08C5.74107 5.81526 5.19584 5.74344 4.684 5.88031C4.17217 6.01717 3.73555 6.35154 3.47 6.81L3.25 7.19C2.98526 7.64893 2.91345 8.19416 3.05031 8.706C3.18717 9.21783 3.52154 9.65445 3.98 9.92L4.13 10.02C4.43228 10.1945 4.68362 10.4451 4.85905 10.7468C5.03448 11.0486 5.1279 11.391 5.13 11.74V12.25C5.1314 12.6024 5.03965 12.949 4.86405 13.2545C4.68844 13.5601 4.43521 13.8138 4.13 13.99L3.98 14.08C3.52154 14.3456 3.18717 14.7822 3.05031 15.294C2.91345 15.8058 2.98526 16.3511 3.25 16.81L3.47 17.19C3.73555 17.6485 4.17217 17.9828 4.684 18.1197C5.19584 18.2566 5.74107 18.1847 6.2 17.92L6.35 17.84C6.65404 17.6645 6.99893 17.5721 7.35 17.5721C7.70108 17.5721 8.04596 17.6645 8.35 17.84L8.78 18.09C9.08374 18.2654 9.33602 18.5175 9.51154 18.8212C9.68706 19.1248 9.77964 19.4693 9.78 19.82V20C9.78 20.5304 9.99072 21.0391 10.3658 21.4142C10.7409 21.7893 11.2496 22 11.78 22H12.22C12.7504 22 13.2591 21.7893 13.6342 21.4142C14.0093 21.0391 14.22 20.5304 14.22 20V19.82C14.2204 19.4693 14.3129 19.1248 14.4885 18.8212C14.664 18.5175 14.9163 18.2654 15.22 18.09L15.65 17.84C15.954 17.6645 16.2989 17.5721 16.65 17.5721C17.0011 17.5721 17.346 17.6645 17.65 17.84L17.8 17.92C18.2589 18.1847 18.8042 18.2566 19.316 18.1197C19.8278 17.9828 20.2645 17.6485 20.53 17.19L20.75 16.8C21.0147 16.3411 21.0866 15.7958 20.9497 15.284C20.8128 14.7722 20.4785 14.3356 20.02 14.07L19.87 13.99C19.5648 13.8138 19.3116 13.5601 19.136 13.2545C18.9604 12.949 18.8686 12.6024 18.87 12.25V11.75C18.8686 11.3976 18.9604 11.051 19.136 10.7455C19.3116 10.4399 19.5648 10.1862 19.87 10.01L20.02 9.92C20.4785 9.65445 20.8128 9.21783 20.9497 8.706C21.0866 8.19416 21.0147 7.64893 20.75 7.19L20.53 6.81C20.2645 6.35154 19.8278 6.01717 19.316 5.88031C18.8042 5.74344 18.2589 5.81526 17.8 6.08L17.65 6.16C17.346 6.33554 17.0011 6.42795 16.65 6.42795C16.2989 6.42795 15.954 6.33554 15.65 6.16L15.22 5.91C14.9163 5.73464 14.664 5.48248 14.4885 5.17884C14.3129 4.87519 14.2204 4.53073 14.22 4.18V4C14.22 3.46957 14.0093 2.96086 13.6342 2.58579C13.2591 2.21071 12.7504 2 12.22 2V2Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"plus":["0 0 24 24","<path d=\"M12 5V19\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M5 12H19\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"back":["0 0 24 24","<path d=\"M19 12H5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 19L5 12L12 5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"chev":["0 0 24 24","<path d=\"M9 18L15 12L9 6\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"down":["0 0 24 24","<path d=\"M6 9L12 15L18 9\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"trash":["0 0 24 24","<path d=\"M3 6H21\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19 6V20C19 21 18 22 17 22H7C6 22 5 21 5 20V6\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 6V4C8 3 9 2 10 2H14C15 2 16 3 16 4V6\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"dots":["0 0 24 24","<path d=\"M12 13C12.5523 13 13 12.5523 13 12C13 11.4477 12.5523 11 12 11C11.4477 11 11 11.4477 11 12C11 12.5523 11.4477 13 12 13Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 6C12.5523 6 13 5.55228 13 5C13 4.44772 12.5523 4 12 4C11.4477 4 11 4.44772 11 5C11 5.55228 11.4477 6 12 6Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 20C12.5523 20 13 19.5523 13 19C13 18.4477 12.5523 18 12 18C11.4477 18 11 18.4477 11 19C11 19.5523 11.4477 20 12 20Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"split":["0 0 24 24","<path d=\"M19.0275 5C19.0858 5.00093 19.1439 5.0068 19.2014 5.01758C19.2155 5.02023 19.2294 5.02411 19.2434 5.02734C19.2617 5.03158 19.28 5.03576 19.298 5.04102C19.3522 5.05672 19.4046 5.07722 19.4553 5.10156C19.4608 5.10422 19.4664 5.10661 19.4719 5.10938L19.4875 5.11719C19.4978 5.12261 19.5076 5.12899 19.5178 5.13477C19.5626 5.16041 19.6064 5.18867 19.6477 5.22168C19.6746 5.24318 19.701 5.26568 19.7258 5.29004C19.7418 5.30575 19.7559 5.32322 19.7707 5.33984C19.7771 5.3471 19.784 5.35393 19.7902 5.36133C19.9384 5.53804 20.0207 5.76027 20.0207 5.99121L20.0197 12.9941C20.0196 13.5415 19.5679 13.9853 19.0109 13.9854C18.454 13.9852 18.0022 13.5415 18.0021 12.9941V8.41309L12.2385 14.1777V18.4404C12.2382 18.9876 11.7875 19.4315 11.2307 19.4316C10.6737 19.4316 10.2221 18.9877 10.2219 18.4404V13.7715L10.2268 13.6748C10.2492 13.4505 10.3488 13.2393 10.5109 13.0771L16.6037 6.98242H12.0109C11.454 6.98233 11.0023 6.53854 11.0021 5.99121C11.0023 5.44389 11.454 5.00009 12.0109 5H19.0275ZM4.30097 6.0625C4.69824 5.67878 5.33821 5.6847 5.72871 6.0752L9.61836 9.96387C10.0087 10.3543 10.0026 10.9825 9.60566 11.3662C9.20853 11.7496 8.57034 11.7445 8.17988 11.3545L4.28925 7.46387C3.89917 7.07347 3.90418 6.44616 4.30097 6.0625Z\" fill=\"currentColor\"/>"],"server":["0 0 24 24","<path d=\"M20 2H4C2.89543 2 2 2.89543 2 4V8C2 9.10457 2.89543 10 4 10H20C21.1046 10 22 9.10457 22 8V4C22 2.89543 21.1046 2 20 2Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M20 14H4C2.89543 14 2 14.8954 2 16V20C2 21.1046 2.89543 22 4 22H20C21.1046 22 22 21.1046 22 20V16C22 14.8954 21.1046 14 20 14Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 6H6.01\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 18H6.01\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"signal":["0 0 24 24","<path d=\"M12 14C13.1046 14 14 13.1046 14 12C14 10.8954 13.1046 10 12 10C10.8954 10 10 10.8954 10 12C10 13.1046 10.8954 14 12 14Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4.93006 19.0702C3.05535 17.1949 2.0022 14.6518 2.0022 12.0002C2.0022 9.34853 3.05535 6.80545 4.93006 4.93018\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7.75993 16.24C7.20263 15.6818 6.76087 15.0191 6.45993 14.29C5.85157 12.8205 5.85157 11.1695 6.45993 9.7C6.76087 8.97087 7.20263 8.30823 7.75993 7.75\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M16.24 7.75977C16.8028 8.33271 17.2449 9.01281 17.54 9.75977C18.1483 11.2293 18.1483 12.8802 17.54 14.3498C17.2391 15.0789 16.7973 15.7415 16.24 16.2998\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19.0701 4.93018C20.9448 6.80545 21.9979 9.34853 21.9979 12.0002C21.9979 14.6518 20.9448 17.1949 19.0701 19.0702\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"apps":["0 0 24 24","<path d=\"M17 10C18.6569 10 20 8.65685 20 7C20 5.34315 18.6569 4 17 4C15.3431 4 14 5.34315 14 7C14 8.65685 15.3431 10 17 10Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"4\" y=\"4\" width=\"6\" height=\"6\" rx=\"1\" stroke=\"currentColor\" stroke-width=\"2\"/><rect x=\"14\" y=\"14\" width=\"6\" height=\"6\" rx=\"1\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M7.18963 13.8523L10.8078 20H2.91364L7.18963 13.8523Z\" stroke=\"currentColor\" stroke-width=\"2\"/>"],"save":["0 0 24 24","<path d=\"M19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H16L21 8V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M17 21V13H7V21\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7 3V8H15\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"amz":["0 0 23 22","<path d=\"M22.973 7.90646C22.9848 7.91397 22.9838 7.93152 22.9713 7.93772C22.8729 7.98639 22.7756 8.03755 22.6749 8.08191C21.9013 8.42301 21.1611 8.82021 20.5322 9.39094C20.3172 9.58601 20.1228 9.80746 19.9407 10.0341C19.768 10.2489 19.7103 10.5119 19.7129 10.785C19.7143 10.9076 19.8304 10.998 19.953 10.998H20.2141C20.5118 10.998 20.7653 11.2477 20.6607 11.5265C20.6026 11.6813 20.5181 11.823 20.4093 11.9514C20.1336 12.2765 20.0212 12.6629 19.8913 13.0509C19.7017 13.6164 19.689 14.1994 19.7339 14.7779C19.7808 15.3809 19.556 15.8617 19.1934 16.3102C18.9087 16.6625 18.633 17.0221 18.3498 17.3759C18.0595 17.7385 17.9512 18.148 17.9823 18.6084C18.0224 19.1984 18.1618 19.7673 18.2917 20.3417C18.3978 20.8106 18.4326 21.2951 18.4966 21.773C18.5084 21.859 18.4012 21.9161 18.3205 21.8838C18.2426 21.8526 18.1712 21.8221 18.1093 21.7782C17.7478 21.5222 17.5253 21.1573 17.3433 20.7653C17.2834 20.6362 17.2247 20.5065 17.1664 20.3774C17.1041 20.2395 16.9409 20.1267 16.8147 20.0431C16.6193 19.9136 16.4687 19.7595 16.2346 19.7741C15.9632 19.791 15.6946 19.836 15.4332 19.9259C14.7792 20.1507 14.124 20.3733 13.4793 20.6219C12.7609 20.8991 12.0173 20.9552 11.2689 20.8656C10.5523 20.7798 9.84393 20.6252 9.13145 20.5052C8.89246 20.4651 8.65047 20.4413 8.41036 20.4052C8.3508 20.3963 8.29161 20.3733 8.23692 20.3469C7.80539 20.1381 7.37911 19.9181 6.94345 19.7182C6.47109 19.5016 6.10624 19.6562 5.9313 20.137C5.85938 20.3346 5.81668 20.5424 5.747 20.7408C5.64062 21.0436 5.52936 21.3457 5.40687 21.6422C5.3986 21.6622 5.38963 21.6813 5.37994 21.6995C5.2153 22.0089 4.82935 21.6832 4.88918 21.3379C4.95586 20.954 5.06824 20.5765 5.10907 20.1905C5.14953 19.8048 5.12967 19.4124 5.12518 19.0234C5.12443 18.9669 5.07199 18.9015 5.02741 18.8562C4.70788 18.5337 4.38835 18.2112 4.06096 17.8968C3.71446 17.5639 3.3777 17.2198 3.14621 16.7992C2.93568 16.4169 2.60679 16.3622 2.24231 16.4328C1.6557 16.5465 1.07621 16.6944 0.493713 16.8289C0.348032 16.8626 0.203333 16.9002 0.0583917 16.9362C0.0405883 16.9407 0.0220705 16.9324 0.0134824 16.9162C0.00542974 16.901 0.0080028 16.8823 0.0198447 16.8698C0.0893208 16.7966 0.154218 16.7277 0.232247 16.6632C0.673143 16.2991 1.12415 15.9465 1.5598 15.5764C1.81977 15.3553 2.06213 15.113 2.30262 14.8708C2.35094 14.8221 2.38129 14.7288 2.37642 14.659C2.2558 12.9282 2.66111 11.3041 3.38557 9.74541C3.63033 9.21861 3.88264 8.69521 4.13803 8.16263C4.26833 7.89091 4.59961 7.71583 4.72594 7.44224C4.75976 7.36899 4.78925 7.29092 4.82663 7.22174C4.88343 7.11657 4.92842 7.00517 4.97397 6.88913C5.01339 6.78871 5.13931 6.75973 5.21776 6.83379C5.27813 6.89079 5.37454 6.89163 5.43641 6.83627C5.5124 6.76826 5.58665 6.70149 5.64249 6.62203C5.9137 6.23709 6.18041 5.84844 6.42726 5.44826C6.54114 5.26359 6.66775 5.14766 6.88577 5.0871C7.60961 4.88602 8.32662 4.66172 9.04067 4.44712C9.06823 4.43884 9.10299 4.42461 9.10598 4.39599C9.15917 3.97017 9.19401 3.9345 9.62779 3.86391C10.0897 3.78885 10.3807 3.54362 10.4586 3.0799C10.5362 2.61731 10.559 2.14542 10.6043 1.67725C10.6422 1.28301 10.6703 0.887669 10.7171 0.494553C10.7574 0.155742 11.2046 0.235846 11.3101 0.56032C11.461 1.02515 11.5809 1.49964 11.7278 1.96595C11.854 2.3665 11.987 2.76593 12.1398 3.15719C12.3443 3.68147 12.7628 3.90366 13.3119 3.91295C13.5243 3.91667 13.7367 3.9241 13.9487 3.91481C14.2083 3.90366 14.4495 3.96014 14.6574 4.10802C15.2197 4.50857 15.7872 4.9028 16.3281 5.33047C16.6762 5.60587 16.9986 5.91341 17.338 6.22528C17.4671 6.34389 17.6561 6.36971 17.8238 6.4207C17.8846 6.43919 17.944 6.46737 18.0029 6.50108C18.1244 6.57062 18.1629 6.72324 18.1012 6.84888C18.0276 6.99874 18.0987 7.18206 18.242 7.26769C18.5512 7.45243 18.7938 7.71312 19.0585 7.94555C19.1705 8.04364 19.2908 8.13319 19.4095 8.22348C19.6332 8.39366 19.8808 8.42896 20.1527 8.36096C20.6786 8.22943 21.2042 8.09603 21.7339 7.98196C22.1447 7.89342 22.5336 7.84447 22.9659 7.90384C22.9684 7.90419 22.9709 7.90509 22.973 7.90646ZM11.8598 19.2536C11.8599 19.2535 11.8601 19.2534 11.8603 19.2534C12.2906 19.2534 12.7209 19.2582 13.1512 19.2504C13.2662 19.2482 13.3928 19.2315 13.4936 19.1809C14.033 18.9108 14.5758 18.6459 15.0976 18.3449C15.6359 18.0347 15.6812 17.8805 15.5216 17.2759C15.3778 16.7316 15.1122 16.2393 14.8313 15.7577C14.499 15.1877 14.2398 14.604 14.2233 13.9292C14.2147 13.5751 14.112 13.2355 13.9423 12.9178C13.7921 12.6366 13.5595 12.5035 13.246 12.4995C12.3788 12.4883 11.5296 12.5912 10.7036 12.8688C8.56844 13.587 7.26785 15.3311 7.23189 17.5089C7.22327 18.0343 7.45253 18.391 7.91515 18.5991C8.23767 18.7443 8.57368 18.8651 8.91231 18.9684C9.87306 19.2615 10.8649 19.2887 11.8594 19.2538C11.8595 19.2538 11.8597 19.2537 11.8598 19.2536ZM4.24072 13.6443C4.24075 13.6443 4.2408 13.6442 4.24086 13.6442C4.32809 13.6372 4.3895 13.6368 4.44904 13.6272C5.20721 13.5042 5.9137 13.2288 6.5962 12.8922C6.81235 12.7856 7.01463 12.6473 7.21091 12.5065C7.28583 12.4526 7.34914 12.3586 7.37761 12.2702C7.94961 10.5049 8.51599 8.73773 9.08275 6.97093C9.10831 6.89098 9.04979 6.806 8.96588 6.80382C8.78418 6.7991 8.62296 6.86293 8.46805 6.95384C7.80539 7.34287 7.18881 7.79469 6.62805 8.31749C5.80619 9.08328 5.11132 9.94048 4.69927 10.9983C4.37121 11.8404 4.25132 12.716 4.2404 13.6442C4.2404 13.6444 4.24064 13.6445 4.24072 13.6443ZM18.1238 10.7474C18.1238 10.7474 18.1238 10.7475 18.1237 10.7475C18.0635 10.7475 18.0077 10.7394 17.955 10.749C17.6857 10.7966 17.4141 10.8363 17.1489 10.9021C16.5787 11.0437 16.0303 11.2454 15.519 11.5378C15.2328 11.7017 15.1815 11.8095 15.2388 12.1294C15.2594 12.2449 15.2804 12.3616 15.3175 12.4727C15.5471 13.1649 15.7595 13.8638 16.0206 14.5442C16.2483 15.1376 16.5285 15.7116 16.7956 16.2894C16.8757 16.4621 17.1418 16.4215 17.229 16.2523C17.4605 15.8032 17.6377 15.363 17.7557 14.8979C18.0951 13.5606 18.1494 12.1974 18.1374 10.8278C18.1374 10.8048 18.13 10.7815 18.1236 10.7474C18.1236 10.7474 18.1237 10.7473 18.1238 10.7474ZM9.25394 11.597C9.25394 11.5972 9.25408 11.5973 9.25427 11.5973C9.29344 11.6025 9.32295 11.6099 9.35246 11.6099C9.95855 11.6103 10.5605 11.5687 11.1501 11.4167C11.5509 11.3134 11.9312 11.1637 12.2762 10.9318C12.5451 10.7509 12.6691 10.5027 12.6215 10.1846C12.5904 9.97764 12.5541 9.76733 12.4863 9.5704C12.1529 8.60545 11.6255 7.73487 11.1138 6.85723C11.0355 6.72273 10.8999 6.72682 10.816 6.85723C10.7729 6.92449 10.7377 6.9988 10.7111 7.07423C10.5852 7.42982 10.4568 7.78466 10.3414 8.14359C9.98477 9.25606 9.63378 10.3708 9.28129 11.4843C9.27043 11.5181 9.26443 11.5538 9.25395 11.5969C9.25395 11.5969 9.25394 11.5969 9.25394 11.597ZM13.0134 6.535C13.0134 6.53489 13.0132 6.53484 13.0132 6.53492L12.969 6.58078C12.9624 6.58765 12.9601 6.5976 12.9631 6.60665C13.2224 7.39992 13.4706 8.19714 13.7468 8.98482C13.8502 9.27984 14.0094 9.55777 14.1626 9.83273C14.3023 10.0839 14.5245 10.1761 14.8223 10.1493C15.435 10.0946 15.9549 9.82113 16.4707 9.55344C16.6923 9.43841 16.872 9.21592 16.8013 8.97639C16.767 8.86015 16.7087 8.75387 16.6293 8.6545C16.5248 8.52408 16.4195 8.39031 16.2948 8.28033C15.4707 7.55243 14.5368 7.00363 13.4988 6.63392C13.3449 6.57894 13.1756 6.56705 13.0134 6.53511C13.0134 6.5351 13.0134 6.53505 13.0134 6.535ZM5.31378 17.0491C5.50246 17.1181 5.64787 16.9129 5.70345 16.7198C5.84151 16.2402 5.97899 15.7643 6.11186 15.2869C6.16065 15.1122 5.989 14.9498 5.80902 14.9726C5.41175 15.0229 5.04886 15.1309 4.73748 15.3958C4.59588 15.5162 4.47826 15.6741 4.51309 15.8632C4.59813 16.3269 4.79779 16.732 5.21433 16.9987C5.24689 17.0196 5.27996 17.0367 5.31378 17.0491Z\" fill=\"currentColor\"/>"],"xc":["0 0 24 24","<path d=\"M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15 9L9 15\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 9L15 15\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"eye":["0 0 24 24","<path d=\"M2 12C2 12 5 5 12 5C19 5 22 12 22 12C22 12 19 19 12 19C5 19 2 12 2 12Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],"sfile":["0 0 24 24","<path d=\"M14.5 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V7.5L14.5 2Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 2V8H20\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 17C13.1046 17 14 16.1046 14 15C14 13.8954 13.1046 13 12 13C10.8954 13 10 13.8954 10 15C10 16.1046 10.8954 17 12 17Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12V13\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 17V18\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14.6 13.5L13.73 14\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10.27 16L9.40002 16.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14.6 16.5L13.73 16\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10.27 14L9.40002 13.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"]};
const amI = (n, c = '') => AMX[n] ? `<svg class="am-i ax ${c}" viewBox="${AMX[n][0]}" aria-hidden="true">${AMX[n][1]}</svg>`
  : `<svg class="am-i ${c}" viewBox="0 0 24 24" aria-hidden="true">${AMI[n] || P[n] || ''}</svg>`;
const amKeyName = () => ((S.me && S.me.server && S.me.server.name) || 'VPN') + '.vpn';
const amSrv = () => ((S.me && S.me.server && S.me.server.name) || 'VPN').toUpperCase();
const amTabs = a => `<div class="am-tabs">${['home', 'share', 'gear', 'plus'].map((k, i) => `<i class="${i === a ? 'on' : ''}" data-t="${k}">${amI(k)}</i>`).join('')}</div>`;
const amBack = (right = '') => `<div class="am-top">${amI('back')}${right}</div>`;
const AM_SITES = ['gosuslugi.ru', 'ozon.ru', 'sberbank.ru', 'wildberries.ru', 'vk.com', 'tbank.ru'];
const AM_APPS = [['phone', 'Телефон', '#34c759'], ['chat', 'Сообщения', '#30b0ff'], ['image', 'Фото', '#ff9f0a'], ['gear', 'Настройки', '#8e8e93'],
  ['globe', 'Браузер', '#0a84ff'], ['play', 'Музыка', '#ff375f'], ['clock', 'Часы', '#48484a'], ['edit', 'Заметки', '#e0a800'],
  ['file', 'Файлы', '#0a84ff'], [null, 'AmneziaVPN'], ['users', 'Контакты', '#8e8e93'], ['send', 'Почта', '#2fb5e8']];
const AM = {
  // рабочий стол телефона: среди значков — AmneziaVPN
  launcher: (o = {}) => `<div class="am-hs"><div class="am-grid">${AM_APPS.map(([i, t, cl]) => i ? (o.yt && t === 'Музыка' ? `<span class="ap"><i data-k="yt" style="--c:#ff375f">${amI('play')}</i>YouTube</span>` : `<span class="ap"><i style="--c:${cl}">${amI(i)}</i>${t}</span>`)
      : `<span class="ap"><b data-k="amz"><img src="amnezia.png?v=1" alt=""></b>${t}</span>`).join('')}</div>
    <div class="am-dock">${[['phone', '#34c759'], ['chat', '#30b0ff'], ['globe', '#0a84ff'], ['image', '#ff9f0a']].map(([i, cl]) => `<i style="--c:${cl}">${amI(i)}</i>`).join('')}</div></div>`,
  // главный экран: большое кольцо; o.split — показать «Раздельное туннелирование включено»; o.empty — серверов ещё нет
  home: (st = 'off', o = {}) => `<div class="am-ring ${st}" data-k="ring"><span>${({ on: 'Подключено', ing: 'Подключение...' })[st] || 'Подключиться'}</span></div>
    <div class="am-chip" data-k="chip"><b>${amI('split')}</b>Раздельное туннелирование ${o.split ? 'включено' : 'выключено'}${amI('down', 'sm')}</div>
    ${o.empty ? '' : `<div class="am-srv"><b>${esc(o.name || amSrv())}<i class="am-cd">${amI('down')}</i></b><small>AmneziaWG</small></div>`}${amTabs(0)}`,
  settings: () => `<div class="am-h1 tp">Настройки</div><div class="am-list">${[['server', 'Серверы'], ['signal', 'Соединение', 'conn'], ['apps', 'Приложение'], ['save', 'Резервное копирование'], ['amz', 'Об AmneziaVPN']]
      .map(([i, t, k]) => `<div class="am-row" ${k ? `data-k="${k}"` : ''}>${amI(i)}<span class="t">${t}</span>${amI('chev', 'ch')}</div>`).join('')}
    <div class="am-row">${amI('xc')}<span class="t">Закрыть приложение</span></div></div>${amTabs(2)}`,
  conn: () => `${amBack()}<div class="am-h1">Соединение</div><div class="am-list">
      <div class="am-row tall"><span class="t">Использовать AmneziaDNS<small>Если AmneziaDNS установлен на сервере</small></span><i class="am-sw on"></i></div>
      ${[['DNS-серверы', 'Когда AmneziaDNS не используется или не установлен'], ['Раздельное туннелирование сайтов', 'Позволяет выбирать, к каким сайтам подключаться через VPN', 'split'],
        ['Раздельное туннелирование приложений', 'Позволяет использовать VPN только для определенных приложений'], ['KillSwitch', 'Блокирует интернет-соединение без VPN']]
      .map(([t, s, k]) => `<div class="am-row tall" ${k ? `data-k="${k}"` : ''}><span class="t">${t}<small>${s}</small></span>${amI('chev', 'ch')}</div>`).join('')}</div>${amTabs(2)}`,
  // раздельное туннелирование сайтов: o.on — переключатель, o.no — режим «не должны через VPN», o.list — список уже загружен
  split: (o = {}) => `<div class="am-nav"><i data-k="back">${amI('back')}</i><span>Раздельное туннелирование сайтов</span></div>
    <div class="am-list"><div class="am-row"><span class="t">Раздельное туннелирование сайтов</span><i class="am-sw ${o.on ? 'on' : ''}" data-k="sw"></i></div></div>
    <div class="am-seg"><span class="${o.no ? '' : 'on'}">Через VPN</span><span class="${o.no ? 'on' : ''}" data-k="direct">Напрямую</span></div>
    <p class="am-p am-desc">${o.no ? 'Адреса из списка не должны открываться через VPN' : 'Только адреса из списка должны открываться через VPN'}</p>
    <div class="am-sites">${o.list ? AM_SITES.map((h, i) => `<div class="am-site" style="--i:${i}"><span class="t">${h}</span>${amI('trash')}</div>`).join('') : ''}</div>
    <div class="am-add bot"><span class="f">веб-сайт или IP<i>${amI('plus')}</i></span><span class="dots" data-k="more">${amI('dots')}</span></div>`,
  add: (o = {}) => `<div class="am-tp2"><div class="am-h1">Соединение</div>${amI('dots')}</div>
    <p class="am-p">Вставьте ключ, добавьте файл конфигурации или отсканируйте QR-код</p>
    <div class="am-key"><span class="f">Вставьте ключ<b>${o.pasted ? 'vpn://AAAAoXjajVLbbtsgGH2' : ''}</b></span><span class="b" data-k="paste">Вставить</span></div>
    <div class="am-btn ${o.pasted ? '' : 'hide'}" data-k="cont">Продолжить</div>
    <div class="am-cap2">Другие варианты подключения</div>
    ${o.qr ? `<div class="am-card" data-k="qr">${amI('qr')}<span class="t">QR-код</span>${amI('chev', 'ch')}</div>`
      : `<div class="am-card">${amI('amz')}<span class="t">VPN от Amnezia<small>Самый простой способ подключиться к VPN</small></span>${amI('chev', 'ch')}</div>`}
    <div class="am-card" data-k="cfile">${amI('sfile')}<span class="t">Файл с настройками подключения</span>${amI('chev', 'ch')}</div>${o.first ? '' : amTabs(3)}`,
  neu: () => `${amBack()}<div class="am-h1">Новое соединение</div>
    <p class="am-p">Используйте файлы конфигурации только из тех источников, которым вы доверяете.</p>
    <div class="am-list"><div class="am-row">${amI('eye')}<span class="t">Показать</span></div></div>
    <div class="am-btn am-bot" data-k="connect">Подключиться</div>`,
  // наше мини-приложение в Telegram после подтверждения оплаты: ключ и «Скопировать ключ»
  our: o => `<div class="am-tgh">${amI('back')}<b>${esc((S.me && S.me.server && S.me.server.name) || 'VPN')}</b>${amI('dots')}</div>
    <div class="am-our"><span class="oi">${ic(o.ic)}</span><h4>${o.t}</h4>${o.sub ? `<div class="ok">${esc(o.sub)}</div>` : ''}
      <div class="op" data-k="${o.k}">${ic(o.bi, 's')}${o.b}</div></div>`,
  tg: () => AM.our({ ic: 'key', t: 'Ваш VPN готов', sub: 'vpn://AAAAoXjajVLbbtsgGH2Rk1v…', b: 'Скопировать ваш ключ', bi: 'copy', k: 'copy' }),
  tgSplit: () => AM.our({ ic: 'split', t: 'Список сайтов без VPN', sub: (S.me && S.me.split && S.me.split.name) || 'LAYER_TEAM_split.json', b: 'Скачать список', bi: 'download', k: 'dl' }),
  tgFile: () => AM.our({ ic: 'file', t: 'Файл ключа', sub: amKeyName(), b: 'Скачать файл ключа', bi: 'download', k: 'dl' }),
  // первый запуск, серверов ещё нет: логотип и «Приступим» (нижнего меню нет)
  start: () => `<div class="am-start"><img src="amnezia.png?v=1" alt=""></div><div class="am-btn am-bot" data-k="go">Приступим</div>`,
  // магазин приложений: AmneziaVPN и «Установить»
  // зачем список: YouTube и Instagram открываются, банки и Госуслуги — нет; файл — и они тоже работают с VPN
  why: () => `<div class="am-why"><div class="vh">${ic('shield', 's')}VPN включён</div>${[['play', 'YouTube', 1], ['image', 'Instagram', 1], ['wallet', 'Банк', 0], ['globe', 'Госуслуги', 0], ['layers', 'Ozon', 0]]
      .map(([i, t, ok], k) => `<div class="wr ${ok ? 'ok' : 'no'}" style="--i:${k}"><span class="wi">${ic(i, 's')}</span><b>${t}</b><span class="ws">${ic('check', 's')}${ic('x', 's')}</span></div>`).join('')}
    <div class="wf">${ic('file', 's')}список сайтов</div></div>`,
  // компьютер: установщик скачался — открыть его
  setup: () => `<div class="am-setup"><div class="dl">${amI('sfile')}<span><b>AmneziaVPN_${AMZ_OS === 'mac' ? 'macos.pkg' : AMZ_OS === 'linux' ? 'linux.run' : 'windows_x64.exe'}</b><small>116 МБ</small></span></div><div class="ib" data-k="inst">Установить</div></div>`,
  store: () => `<div class="am-store"><div class="am-top">${amI('back')}${amI('search')}</div><div class="sa"><img src="amnezia.png?v=1" alt=""><div><b>AmneziaVPN</b><small>Amnezia</small></div></div>
    <div class="ib ${PLATFORM === 'ios' ? 'ios' : ''}" data-k="inst">${PLATFORM === 'ios' ? 'Загрузить' : 'Установить'}</div></div>`,
  // проверка: лента видео грузится через VPN (в строке состояния — значок ключа)
  feed: () => `<div class="am-feed"><span class="vk">${ic('key', 's')}</span><div class="fh"><b>Главная</b>${amI('search')}</div>${[0, 1, 2].map(i => `<div class="fc" style="--i:${i}"><i>${ic('play', 's')}</i><span><b></b><b></b></span></div>`).join('')}</div>`,
  // камера AmneziaVPN: рамка и бегущая линия
  camv: () => `<div class="am-camv">${amI('back')}<div class="fr"><i></i><i></i><i></i><i></i><b></b></div></div>`,
  // системный выбор файла (Android, «Загрузки»)
  picker: nm => `<div class="am-pk"><div class="am-top">${amI('back')}<span class="tt">Загрузки</span>${amI('search')}</div>
    <div class="am-pk-c">Сегодня</div>
    <div class="am-pk-r" data-k="file">${amI('sfile')}<span class="t">${esc(typeof nm === 'string' ? nm : (S.me && S.me.split && S.me.split.name) || 'LAYER_TEAM_split.json')}<small>только что</small></span></div>
    <div class="am-pk-r dim">${amI('image')}<span class="t">IMG_2041.jpg<small>2,1 МБ · вчера</small></span></div>
    <div class="am-pk-r dim">${amI('sfile')}<span class="t">Договор.pdf<small>180 КБ · вчера</small></span></div></div>`,
  // iPhone: «Поделиться» → AmneziaVPN
  share: ext => `<div class="am-ios"><div class="am-ios-f">${amI('sfile')}<b>${esc(amSrv())}.${ext === 'vpn' ? 'vpn' : 'backup'}</b></div>
    <div class="am-ios-sh"><div class="am-ios-apps"><span class="ap"><i></i>AirDrop</span><span class="ap" data-k="amz"><img src="amnezia.png?v=1" alt="">AmneziaVPN</span><span class="ap"><i></i>Заметки</span><span class="ap"><i></i>Почта</span></div>
      <div class="am-ios-a">Скопировать</div><div class="am-ios-a">Сохранить в «Файлы»</div></div></div>`,
};
// маленькие перемены на том же экране — без перехода
const amRing = st => s => { const r = $('[data-k=ring]', s); if (!r) return; r.className = 'am-ring ' + st; r.firstChild.textContent = ({ on: 'Подключено', ing: 'Подключение...' })[st] || 'Подключиться'; };
const amOn = sel => s => { const e = $(sel, s); if (e) e.classList.add('on'); };
const amHomeDr = s => s.insertAdjacentHTML('beforeend', `<i class="am-dim"></i><div class="am-dr am-hd"><b class="hh">Раздельное VPN-туннелирование</b>
    <p>Позволяет подключаться к одним сайтам или приложениям через VPN-соединение, а к другим — в обход него</p>
    <div class="am-row tall" data-k="sites"><span class="t">Раздельное туннелирование сайтов<small>Отключено</small></span>${amI('chev', 'ch')}</div>
    <div class="am-row tall"><span class="t">Раздельное туннелирование приложений<small>Отключено</small></span>${amI('chev', 'ch')}</div></div>`);
const amDirect = s => { const sg = $$('.am-seg span', s); sg.forEach((e, i) => e.classList.toggle('on', i === 1)); const d = $('.am-desc', s); if (d) d.textContent = 'Адреса из списка не должны открываться через VPN'; };
const amDrawer = s => s.insertAdjacentHTML('beforeend', `<i class="am-dim"></i><div class="am-dr">
    <div class="o"><i class="r on"></i>Только адреса из списка должны открываться через VPN</div>
    <div class="o" data-k="opt2"><i class="r"></i>Адреса из списка не должны открываться через VPN</div></div>`);
const amT = ms => ms * (window.AM_SLOW || 1);   // запись видео: всё в замедлении (и CSS — через CDP), потом ускоряем
const amPick = s => { const d = $('.am-dr', s); if (d) { $$('.r', d).forEach((r, i) => r.classList.toggle('on', i === 1)); }
  setTimeout(() => { $$('.am-dim, .am-dr', s).forEach(e => e.classList.add('gone')); const t = $('[data-k=mode] span', s); if (t) t.textContent = 'Адреса из списка не должны открываться через VPN'; }, amT(380)); };
const amMenu = s => s.insertAdjacentHTML('beforeend', `<div class="am-menu"><div data-k="addimp">Добавить импортированные сайты к существующим</div><div>Заменить список с сайтами</div><div>Сохранить список сайтов</div><div>Очистить список сайтов</div></div>`);
// приложение раскрывается из своего значка (AmneziaVPN — со своей заставкой, YouTube — тёмный экран)
const amLaunchK = (sel, bg) => s => { const ic0 = $(sel, s); if (!ic0) return; const sb = s.getBoundingClientRect(), q = sb.width / 260 || 1, r = ic0.getBoundingClientRect();
  const o = document.createElement('div'); o.className = 'am-open'; o.style.background = bg; o.innerHTML = ic0.innerHTML;
  Object.assign(o.style, { left: (r.left - sb.left) / q + 'px', top: (r.top - sb.top) / q + 'px', width: r.width / q + 'px', height: r.height / q + 'px' }); s.appendChild(o); void o.offsetWidth;
  o.classList.add('go'); Object.assign(o.style, { left: '0px', top: '0px', width: '260px', height: '520px' }); };
const amLaunch = s => { const ic0 = $('[data-k=amz]', s); if (!ic0) return; const sb = s.getBoundingClientRect(), q = sb.width / 260 || 1, r = ic0.getBoundingClientRect();
  const o = document.createElement('div'); o.className = 'am-open'; o.innerHTML = '<img src="amnezia.png?v=1" alt="">';
  Object.assign(o.style, { left: (r.left - sb.left) / q + 'px', top: (r.top - sb.top) / q + 'px', width: r.width / q + 'px', height: r.height / q + 'px' }); s.appendChild(o); void o.offsetWidth;
  o.classList.add('go'); Object.assign(o.style, { left: '0px', top: '0px', width: '260px', height: '520px' }); };
const amToast = t => s => s.insertAdjacentHTML('beforeend', `<div class="am-toast">${ic('check', 's')}${t}</div>`);
const amCopied = amToast('Ключ скопирован');
// первое подключение: телефон спрашивает разрешение на VPN (окно системы, своё на Android и на iPhone)
const AM_OK = PLATFORM === 'ios' ? 'Разрешить' : 'ОК';
const amPerm = s => s.insertAdjacentHTML('beforeend', PLATFORM === 'ios'
  ? `<i class="am-dim"></i><div class="am-perm ios"><b>«AmneziaVPN» запрашивает разрешение на добавление конфигураций VPN</b><p>Вся сетевая активность на этом iPhone может фильтроваться или отслеживаться при использовании VPN.</p><div class="bt"><span data-k="ok">Разрешить</span><span>Запретить</span></div></div>`
  : `<i class="am-dim"></i><div class="am-perm">${ic('key', 's')}<b>Запрос на подключение</b><p>Приложение AmneziaVPN пытается подключиться к сети VPN, чтобы отслеживать трафик. Разрешайте, только если доверяете источнику.</p><div class="bt"><span>Отмена</span><span data-k="ok">ОК</span></div></div>`);
const amPermGone = s => $$('.am-dim, .am-perm', s).forEach(e => { e.classList.add('gone'); setTimeout(() => e.remove(), amT(350)); });
const amWhyFile = s => { const f = $('.am-why', s); if (f) f.classList.add('file'); };
const amWhyFix = s => { const f = $('.am-why', s); if (f) f.classList.add('fix'); };
const amHi = k => () => { const st = G.steps[G.i]; if (!st || !st.list) return; const t = `${k + 1}. ${st.list[k]}`;
  $$('#guide .g-cap, #guide .hot[data-live]').forEach(e => { e.textContent = t; e.classList.remove('sw'); void e.offsetWidth; e.classList.add('sw'); }); };
const amInstall = s => { const b = $('[data-k=inst]', s); if (!b) return; b.classList.add('ing'); b.textContent = '';
  setTimeout(() => { if (!b.isConnected) return; b.classList.remove('ing'); b.classList.add('done'); b.textContent = 'Открыть'; }, amT(1500)); };
const amFeedLoad = s => { const f = $('.am-feed', s); if (f) f.classList.add('ld'); };
const amPaste = s => { const b = $('.am-key b', s); if (b) b.textContent = 'vpn://AAAAoXjajVLbbtsgGH2'; const c = $('[data-k=cont]', s); if (c) c.classList.remove('hide'); };

// старые инструкции со скриншотами заменены анимированными: и в списках, и в карточках, уже отправленных в переписку
const AM_OLD = { connect: 'am-key', split: 'am-split' };
// устройство, чей ключ показываем: из мастера подключения, это устройство или первое
const amDev = () => F.dev || +LS.get('myDev') || (S.me.sub && S.me.sub.devices && S.me.sub.devices[0] ? S.me.sub.devices[0].id : 0);
const ACT_COPY = ['Скопировать ваш ключ', 'copy', async () => { const k = await getKey(G.dev); await copy(k.link); LS.set('myDev', G.dev); if ($('#flow.open') && F.step === 'key') flowTried(); }];
const ACT_SHARE = ['Добавить в AmneziaVPN', 'bolt', async () => { const r = await keyShare(G.dev); if (!r) return; LS.set('myDev', G.dev); if ($('#flow.open') && F.step === 'key') flowTried(); }];
const ACT_SPLIT = ['Скачать список', 'download', async () => { await splitGet(); LS.set('splitAt', Date.now()); S.me.split.seen = true; if ($('#flow.open')) F.split = true; }];
const ACT_FILE = ['Скачать файл ключа', 'download', async () => { const body = { fmt: 'file', device: G.dev };
  if (canDl()) { const d = await api('/api/key/link', { body }); dlFile(d.url, d.name); toast('Файл скачивается', 'download'); }
  else { await api('/api/key/send', { body }); toast('Файл в чате бота', 'send'); }
  LS.set('myDev', G.dev); if ($('#flow.open') && F.step === 'key') flowTried(); }];
const ACT_INST = [STORE[PLATFORM].t, 'down', async () => { LS.set('inst', '1'); A.link({ dataset: { url: STORE[PLATFORM].url } }); }];
const AM_MINE = 'Мой сервер';   // какой-то сервер, который уже был в AmneziaVPN
// последний шаг подключения — проверка; заодно по ключу идёт трафик, и сервер видит, что VPN работает
const AM_CHECK = { title: 'Проверьте: откройте YouTube или Instagram', end: 1, ops: [['s', () => AM.launcher({ yt: 1 }), 'fade'], ['w', 600], ['cam', '[data-k=yt]', 2.2], ['w', 1300],
  ['t', '[data-k=yt]'], ['do', amLaunchK('[data-k=yt]', '#0f0f0f')], ['cam', null], ['w', 1000], ['s', AM.feed, 'fade'], ['w', 500], ['do', amFeedLoad], ['w', 3000]] };
const AM_KEYG = ['am-key', 'am-file', 'am-qr'];   // инструкции подключения
/* Сценарии. Действия: ['s', экран, переход] показать экран · ['t', селектор] нажать · ['w', мс] подождать · ['do', fn] изменить экран */
const AMG = {
  'am-split': { title: 'Раздельное туннелирование', steps: [
    { title: 'Банки и российские сайты — с VPN', sub: 'Раздельное туннелирование пускает их напрямую, и VPN не придётся выключать', opt: 1,
      ops: [['s', AM.why], ['w', 1600], ['do', amWhyFile], ['w', 900], ['do', amWhyFix], ['w', 2400]] },
    { title: 'Скачайте список сайтов', act: ACT_SPLIT, ops: [['s', AM.tgSplit], ['w', 800], ['t', '[data-k=dl]'], ['do', amToast('Файл скачивается')], ['w', 1700]] },
    { title: 'Откройте AmneziaVPN', ops: [['s', AM.launcher], ['w', 700], ['cam', '[data-k=amz]', 2.3], ['w', 1300], ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', () => AM.home('on'), 'fade'], ['w', 1500]] },
    // без VPN Telegram может не открыться — поэтому всё, что делается при выключенном VPN, показываем одним роликом до конца
    { title: 'Посмотрите до конца', note: 'Без VPN Telegram может не открыться',
      list: ['Выключите VPN', '«Раздельное туннелирование» → «…⁠сайтов»', 'Включите и выберите «Напрямую»', '⋮ → «Добавить импортированные сайты»', 'Выберите скачанный список', 'Включите VPN'],
      ops: [['fn', amHi(0)], ['s', () => AM.home('on')], ['w', 700], ['t', '[data-k=ring]'], ['do', amRing('off')], ['w', 900],
        ['fn', amHi(1)], ['t', '[data-k=chip]'], ['do', amHomeDr], ['w', 700], ['t', '[data-k=sites]'], ['s', () => AM.split(), 'push'], ['w', 900],
        ['fn', amHi(2)], ['t', '[data-k=sw]'], ['do', amOn('[data-k=sw]')], ['w', 450], ['t', '[data-k=direct]'], ['do', amDirect], ['w', 1000],
        ['fn', amHi(3)], ['t', '[data-k=more]'], ['do', amMenu], ['w', 700], ['t', '[data-k=addimp]'], ['s', () => AM.picker(), 'up'], ['w', 800],
        ['fn', amHi(4)], ['t', '[data-k=file]'], ['s', () => AM.split({ on: 1, no: 1, list: 1 }), 'fade'], ['w', 1700],
        ['fn', amHi(5)], ['t', '[data-k=back]'], ['s', () => AM.home('off', { split: 1 }), 'fade'], ['w', 600], ['t', '[data-k=ring]'], ['do', amRing('ing')], ['w', 900], ['do', amRing('on')], ['w', 1800]] },
    { title: 'Проверьте: откройте банк или Госуслуги', ops: [['s', AM.why], ['w', 300], ['do', amWhyFix], ['w', 3000]] }] },
  'am-key': { title: 'Как подключиться', dyn: 1, get steps() { return amKeySteps('ask'); } },
  'am-file': { title: 'Файл ключа', steps: [
    { title: 'Скачайте файл ключа', act: ACT_FILE, ops: [['s', AM.tgFile], ['w', 800], ['t', '[data-k=dl]'], ['do', amToast('Файл скачивается')], ['w', 1700]] },
    { title: 'Откройте AmneziaVPN', ops: [['s', AM.launcher], ['w', 700], ['cam', '[data-k=amz]', 2.3], ['w', 1300], ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', AM.start, 'fade'], ['w', 1500]] },
    { title: '«Приступим» → «Файл с настройками подключения»', ops: [['s', AM.start], ['w', 600], ['t', '[data-k=go]'], ['s', () => AM.add({ first: 1 }), 'push'], ['w', 600], ['t', '[data-k=cfile]'], ['s', () => AM.picker(amKeyName()), 'up'], ['w', 1200]] },
    { title: 'Выберите файл ключа', ops: [['s', () => AM.picker(amKeyName())], ['w', 600], ['t', '[data-k=file]'], ['s', AM.neu, 'push'], ['w', 1300]] },
    { title: `«Подключиться» → круг → «${AM_OK}»`, ops: [['s', AM.neu], ['w', 600], ['t', '[data-k=connect]'], ['s', () => AM.home('off'), 'fade'], ['w', 600], ['t', '[data-k=ring]'], ['do', amPerm], ['w', 800], ['t', '[data-k=ok]'], ['do', amPermGone], ['do', amRing('ing')], ['w', 1000], ['do', amRing('on')], ['w', 1500]] }, AM_CHECK] },
  'am-qr': { title: 'QR-код', steps: [
    { title: 'На другом устройстве откройте AmneziaVPN', ops: [['s', AM.launcher], ['w', 700], ['cam', '[data-k=amz]', 2.3], ['w', 1300], ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', AM.start, 'fade'], ['w', 1500]] },
    { title: '«Приступим» → «QR-код»', ops: [['s', AM.start], ['w', 600], ['t', '[data-k=go]'], ['s', () => AM.add({ qr: 1, first: 1 }), 'push'], ['w', 600], ['t', '[data-k=qr]'], ['s', AM.camv, 'up'], ['w', 1600]] },
    { title: 'Наведите камеру на этот QR-код', show: 'qr' },
    { title: `«Подключиться» → круг → «${AM_OK}»`, ops: [['s', AM.neu], ['w', 600], ['t', '[data-k=connect]'], ['s', () => AM.home('off'), 'fade'], ['w', 600], ['t', '[data-k=ring]'], ['do', amPerm], ['w', 800], ['t', '[data-k=ok]'], ['do', amPermGone], ['do', amRing('ing')], ['w', 1000], ['do', amRing('on')], ['w', 1500]] }, { ...AM_CHECK, title: 'На том устройстве откройте YouTube или Instagram' }] },
};
/* Шаги «Как подключиться». Путь: 'ask' — не знаем, есть ли AmneziaVPN; 'no' — нет, ставим; 'yes' — есть, спросим, какой экран;
   'fresh' / 'yes-fresh' — серверов ещё не было (экран «Приступим»); 'srv' / 'yes-srv' — уже есть серверы (главный экран, «+») */
const AMS = {
  ask: { title: 'AmneziaVPN уже установлена?', choice: [['Да, установлена', 'yes'], ['Нет', 'no']], ops: [['s', AM.launcher], ['w', 600], ['cam', '[data-k=amz]', 1.9], ['w', 2800], ['cam', null], ['w', 1500]] },
  install: { title: 'Установите AmneziaVPN', act: ACT_INST, ops: [['s', PLATFORM === 'desktop' ? AM.setup : AM.store], ['w', 800], ['t', '[data-k=inst]'], ['do', amInstall], ['w', 2600]] },
  copy: { title: 'Скопируйте ключ', act: ACT_COPY, more: 1, ops: [['s', AM.tg], ['w', 800], ['t', '[data-k=copy]'], ['do', amCopied], ['w', 1700]] },
  // iPhone: одна кнопка — меню «Поделиться» с файлом ключа → AmneziaVPN сразу показывает «Новое соединение»
  share: { title: 'Нажмите «Добавить в AmneziaVPN» и выберите AmneziaVPN', act: ACT_SHARE, ops: [['s', () => AM.share('vpn')], ['w', 900], ['cam', '[data-k=amz]', 1.8], ['w', 900],
    ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', AM.neu, 'fade'], ['w', 1500]] },
  openFresh: { title: 'Откройте AmneziaVPN', ops: [['s', AM.launcher], ['w', 700], ['cam', '[data-k=amz]', 2.3], ['w', 1300], ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', AM.start, 'fade'], ['w', 1500]] },
  openSrv: { title: 'Откройте AmneziaVPN', ops: [['s', AM.launcher], ['w', 700], ['cam', '[data-k=amz]', 2.3], ['w', 1300], ['t', '[data-k=amz]'], ['do', amLaunch], ['cam', null], ['w', 1250], ['s', () => AM.home('off', { name: AM_MINE }), 'fade'], ['w', 1500]] },
  // «Приступим» (или «+») и сразу «Вставить» → «Продолжить» — по логике это один шаг
  startPaste: { title: '«Приступим» → «Вставить» → «Продолжить»', alt: ['У меня главный экран, а не «Приступим»', 'yes-srv'], ops: [['s', AM.start], ['w', 600], ['t', '[data-k=go]'], ['s', () => AM.add({ first: 1 }), 'push'], ['w', 650], ['t', '[data-k=paste]'], ['do', amPaste], ['w', 650], ['t', '[data-k=cont]'], ['s', AM.neu, 'push'], ['w', 1200]] },
  plusPaste: { title: '«+» → «Вставить» → «Продолжить»', alt: ['У меня экран «Приступим»', 'yes'], ops: [['s', () => AM.home('off', { name: AM_MINE })], ['w', 600], ['t', '[data-t=plus]'], ['s', () => AM.add(), 'fade'], ['w', 650], ['t', '[data-k=paste]'], ['do', amPaste], ['w', 650], ['t', '[data-k=cont]'], ['s', AM.neu, 'push'], ['w', 1200]] },
  connect: { title: `«Подключиться» → круг → «${AM_OK}»`, ops: [['s', AM.neu], ['w', 600], ['t', '[data-k=connect]'], ['s', () => AM.home('off'), 'fade'], ['w', 700], ['t', '[data-k=ring]'], ['do', amPerm], ['w', 800], ['t', '[data-k=ok]'], ['do', amPermGone], ['do', amRing('ing')], ['w', 1000], ['do', amRing('on')], ['w', 1500]] },
  check: AM_CHECK,
};
/* Путь: 'ask'/'yes' — AmneziaVPN есть, по умолчанию без серверов (у клиента их обычно нет): экран «Приступим»;
   'yes-srv' — серверы уже были: главный экран и «+»; 'no' — сначала установить. Про AmneziaVPN спрашиваем всегда. */
function amKeySteps(p) {
  const tail = [AMS.connect, AMS.check];
  if (IOS_KEYSHARE) return p === 'no' ? [AMS.ask, AMS.install, AMS.share, ...tail] : [AMS.ask, AMS.share, ...tail];   // есть ли серверы — не важно
  if (p === 'no') return [AMS.ask, AMS.install, AMS.copy, AMS.openFresh, AMS.startPaste, ...tail];
  if (p === 'yes-srv') return [AMS.ask, AMS.copy, AMS.openSrv, AMS.plusPaste, ...tail];
  return [AMS.ask, AMS.copy, AMS.openFresh, AMS.startPaste, ...tail];
}
const amBox = () => `<div class="amz" style="--k:.4"><div class="am-ph"><div class="am-sb"><span>12:30</span><span class="am-sb-r"><i></i><i></i><b></b></span></div><i class="am-f"></i></div></div>`;
const FS_IC = ['<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'];
/* На весь экран: текст и кнопки уходят, остаётся ролик и одна подпись — что сейчас делать */
function amFull(on) {
  G.full = on; const g = $('#guide'); g.classList.toggle('full', on); const sh = $('.shot', g), box = $('.amz', sh), b = $('.g-fs', sh);
  if (b) { b.innerHTML = FS_IC[on ? 1 : 0]; b.setAttribute('aria-label', on ? 'Свернуть' : 'На весь экран'); }
  if (box) amFit(box, sh.clientWidth - 24, sh.clientHeight - (on ? amFsPad() : 54));
}
// готовые видеоинструкции (MP4 в /media, записываются tools/render-videos.py): смотреть без интернета, даже когда VPN выключен
const AM_VID_V = '20261130c';
// значок: видео (рамка с «плей») и лаймовый бейдж со стрелкой — сразу читается «скачать видео»
const VID_IC = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="16" height="12" rx="3"/><path d="m9.5 9 4.5 2.5-4.5 2.5z"/></svg><span class="g-vb">${ic('download', 'xs')}</span>`;
const AM_VIDS = { 'am-key': () => ['video-am-key-' + (PLATFORM === 'ios' ? 'ios' : 'android') + '.mp4', 'Как подключиться.mp4'],
  'am-split': () => ['video-am-split.mp4', 'Раздельное туннелирование.mp4'], 'am-file': () => ['video-am-file.mp4', 'Файл ключа.mp4'] };
if (IOS_KEYSHARE) delete AM_VIDS['am-key'];   // ролик iPhone показывает копирование ключа; для пути через «Поделиться» ещё не записан
const amFsPad = () => G.kmax ? 300 : 100;   // место под подпись внизу на весь экран (при записи — крупнее)
const amSleep = ms => new Promise(r => setTimeout(r, amT(ms)));
/* Проиграть сценарий по кругу. Свернули Telegram — ролик ждёт; закрыли шаг (элемент убран) — останавливается. */
async function amPlay(box, ops, once) {
  if (!box) return;
  const tok = box.dataset.run = Math.random().toString(36).slice(2);
  const alive = () => box.isConnected && box.dataset.run === tok;
  const ph = $('.am-ph', box), f = $('.am-f', box);
  if (box.parentElement) box.parentElement.classList.toggle('am-cam', ops.some(o => o[0] === 'cam'));
  const wait = async ms => { await amSleep(ms); while (alive() && document.hidden) await amSleep(400); return alive(); };
  const cur = () => $$('.am-scr', ph).filter(e => !e.classList.contains('out')).pop();
  const k = () => box.getBoundingClientRect().width / 260 || 1;
  const show = (html, how) => {
    const old = cur(), n = document.createElement('div');
    n.className = 'am-scr' + (how ? ' in-' + how : ''); n.innerHTML = html; ph.appendChild(n);
    if (old) { old.classList.add('out', 'out-' + (how || 'fade')); setTimeout(() => old.remove(), amT(450)); }
  };
  const fingerTo = el => {   // координаты — в единицах телефона (260 × 520), чтобы не зависеть от масштаба
    const b = ph.getBoundingClientRect(), r = el.getBoundingClientRect(), q = k();
    const x = (r.left - b.left + r.width / 2) / q, y = (r.top - b.top + r.height / 2) / q;
    f.style.transform = `translate(${x}px, ${y}px)`; f.classList.add('on'); return [x, y];
  };
  while (alive()) {
    f.classList.remove('on', 'dn'); f.style.transition = 'none'; f.style.transform = 'translate(205px, 560px)'; void f.offsetWidth; f.style.transition = '';
    for (const [op, a, b] of ops) {
      if (!alive()) return;
      if (op === 's') { if (b) f.classList.remove('on'); show(a(), b); if (!await wait(b ? 430 : 60)) return; }   // новый экран — палец убираем, он вернётся к следующей кнопке
      else if (op === 'w') { if (!await wait(a)) return; }
      else if (op === 'do') { const s = cur(); if (s) a(s); }
      else if (op === 'fn') a();
      else if (op === 'cam') {
        if (!a) { f.classList.remove('on'); box.style.transform = ''; }
        else { const s = cur(), el = s && $(a, s); if (el) { const bb = box.getBoundingClientRect(), r = el.getBoundingClientRect();
          box.style.transformOrigin = `${r.left - bb.left + r.width / 2}px ${r.top - bb.top + r.height / 2}px`; box.style.transform = `scale(${b})`; } }
      }
      else if (op === 't') {
        const s = cur(), el = s && $(a, s); if (!el) continue;
        const [x, y] = fingerTo(el); if (!await wait(760)) return;
        f.classList.add('dn'); el.classList.add('am-pr');
        const rp = document.createElement('i'); rp.className = 'am-rp'; rp.style.left = x + 'px'; rp.style.top = y + 'px'; ph.appendChild(rp); setTimeout(() => rp.remove(), amT(700));
        if (!await wait(230)) return; f.classList.remove('dn'); el.classList.remove('am-pr'); if (!await wait(160)) return;
      }
    }
    if (once) return;   // запись видео: один проход
    if (!await wait(900)) return;
    f.classList.remove('on'); box.classList.add('am-reset'); if (!await wait(420)) return;
    $$('.am-scr, .am-rp', ph).forEach(e => e.remove()); box.classList.remove('am-reset'); box.style.transition = 'none'; box.style.transform = ''; void box.offsetWidth; box.style.transition = '';
  }
}
/* Подогнать телефон под место: --k — масштаб от 260 × 520 */
function amFit(box, w, h) { if (!box) return; const q = Math.max(.34, Math.min(G.kmax || 1.05, w / 260, h / 520)); box.style.setProperty('--k', q.toFixed(3)); }
/* Вернуться на тот же шаг: человек ушёл в AmneziaVPN повторять и пришёл обратно (в течение 3 часов) */
const amSaved = slug => { try { const v = JSON.parse(LS.get('mg2:' + slug) || 'null'); return v && Date.now() - v.t < 3 * 36e5 ? v : null; } catch (e) { return null; } };
const amResume = slug => { const v = amSaved(slug); return v ? v.i : 0; };
const amRemember = (slug, i) => LS.set('mg2:' + slug, JSON.stringify({ i, t: Date.now(), p: slug === 'am-key' ? G.kp : '' }));

/* ---------------- инструкция по шагам ---------------- */
const GG = ['184, 243, 60', '120, 170, 255', '255, 120, 150', '255, 190, 80', '140, 230, 200'];
const G = { steps: [], i: 0, slug: '', audio: null, preview: false };
async function guideOpen(slug, preview, draft, o = {}) { /* draft: {steps, i} — показать несохранённые шаги как у клиента; o.start — с какого шага, o.dev — чей ключ */
  try {
    if (!draft && AM_OLD[slug]) slug = AM_OLD[slug];
    const mg = !draft && AMG[slug];   // встроенные анимированные инструкции AmneziaVPN
    let d = mg || draft || await api('/api/guide/' + slug); if (!d.steps.length) return toast('Инструкция пока не добавлена', 'info');
    if (mg && mg.dyn) { const sv = amSaved(slug); G.kp = o.path || (sv && sv.p) || 'ask'; d = { title: mg.title, steps: amKeySteps(G.kp) }; }
    Object.assign(G, { steps: d.steps, i: draft ? draft.i : mg ? Math.min(o.start != null ? o.start : amResume(slug), d.steps.length - 1) : 0, slug, preview: !!preview, title: d.title, done: {}, dev: o.dev || (S.me.sub ? amDev() : 0) });
    for (let k = 0; k < G.i; k++) G.done[k] = 1;   // начали дальше первого шага — значит, его уже сделали
    if (slug === 'am-key' && IOS_KEYSHARE && G.dev) keyFilePrep(G.dev).catch(() => {});   // файл ключа — заранее, к кнопке «Добавить в AmneziaVPN»
    const g = $('#guide'); g.classList.add('open'); g.innerHTML = `<div class="gglow"></div><div class="gside l"></div><div class="gside r"></div>
      <div class="top"><button class="round" data-act="g-prev" aria-label="Назад">${ic('back')}</button><div class="dashes"></div>${AM_VIDS[slug] && !G.once ? `<button class="round g-vid" data-act="g-video" aria-label="Скачать видеоинструкцию">${VID_IC}</button>` : '<i class="g-sp"></i>'}</div>
      <div class="body"><div class="shot"></div><div class="txt"></div></div><div class="foot"><button class="pill" data-act="g-next"></button></div>`;
    guideStep(true); syncBack();
  } catch (e) { fail(e); }
}
function guideStep(first) {
  const g = $('#guide'), s = G.steps[G.i], last = G.i === G.steps.length - 1, txt = $('.txt', g);
  if (G.audio) { G.audio.pause(); G.audio = null; }
  g.style.setProperty('--gg', GG[G.i % GG.length]);
  g.classList.remove('kick'); void g.offsetWidth; g.classList.add('kick');
  $('.dashes', g).innerHTML = G.steps.map((_, k) => `<i class="${k === G.i ? 'on' : ''}"></i>`).join('');
  const paint = () => {
    if (s.ops || s.show) {   // анимированный шаг: ролик по кругу и одна строка — что нажать
      amRemember(G.slug, G.i);
      txt.innerHTML = `<div class="count">Шаг ${G.i + 1} из ${G.steps.length}${s.list ? ' · посмотрите до конца' : ''}</div>`
        + (s.list ? `<p class="hot" data-live>1. ${esc(s.list[0])}</p>` : `<p class="hot">${esc(s.title)}</p>${s.sub ? `<p class="g-sub">${esc(s.sub)}</p>` : ''}`);
      txt.classList.toggle('long', !!(s.sub || s.list));
      $$('#guide .g-tip').forEach(e => e.remove());
      if (s.list && !G.once && AM_VIDS[G.slug]) setTimeout(() => { const b = $('#guide [data-act=g-video]'); if (!b || G.steps[G.i] !== s || !$('#guide').classList.contains('open')) return;
        $('#guide').insertAdjacentHTML('beforeend', `<div class="g-tip"><b>Скачайте эту инструкцию</b><p>Без VPN Telegram может не открыться — и досмотреть здесь не получится. Видео откроется и без интернета.</p>
          <div class="bt"><button class="pill go" data-act="g-tip-dl">${ic('download', 's')}Скачать видео</button><button class="pill dark-g" data-act="g-tip-x">Запомню</button></div></div>`);
        const tp = $('#guide .g-tip'), gr = $('#guide').getBoundingClientRect(), br = b.getBoundingClientRect();   // под кнопкой, стрелка — на неё
        tp.style.top = (br.bottom - gr.top + 12) + 'px'; tp.style.setProperty('--ax', (gr.right - br.right + br.width / 2 - 18) + 'px'); }, 900); if (s.ops) txt.insertAdjacentHTML('afterbegin', `<button class="g-col" data-act="g-fs" aria-label="Свернуть текст"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`); amFoot();
      if (s.end && F.ok && $('#flow.open') && !G.preview) {   // сервер увидел трафик — подключено
        txt.innerHTML = `<div class="count">Готово</div><p class="hot">Отлично, VPN подключён!</p>`;
        const sh0 = $('.shot', g); sh0.classList.remove('am-cam'); sh0.innerHTML = `<div class="g-ok">${ic('check')}</div>`; txt.classList.remove('sw'); return;
      }
      if (s.end) amWatch();
      const sh = $('.shot', g);
      if (s.show === 'pick') {   // «Какой экран открылся?» — нажать на тот, что видите
        sh.classList.remove('am-cam');
        sh.innerHTML = `<div class="g-pick">${[['yes-fresh', AM.start(), '«Приступим»'], ['yes-srv', AM.home('off', { name: AM_MINE }), 'Главный экран']].map(([v, html, t]) =>
          `<button class="g-pk" data-act="g-ch" data-v="${v}">${amBox()}<span>${t}</span></button>`).join('')}</div>`;
        const q = Math.max(.3, Math.min((sh.clientWidth - 48) / 2 / 260, (sh.clientHeight - 70) / 520));
        $$('.g-pk', sh).forEach((b, k) => { const bx = $('.amz', b); bx.style.setProperty('--k', q.toFixed(3)); $('.am-ph', bx).insertAdjacentHTML('beforeend', `<div class="am-scr">${k ? AM.home('off', { name: AM_MINE }) : AM.start()}</div>`); });
      } else if (s.show === 'qr') {   // сам QR-код ключа — его сканируют другим устройством
        sh.classList.remove('am-cam'); sh.innerHTML = `<div class="g-qr load"><span class="ps-spin"></span></div>`;
        getKey(G.dev).then(k => { const b = $('.g-qr', sh); if (b) b.outerHTML = `<div class="g-qr"><img src="${k.qr}" alt="QR-код ключа"></div>`; }).catch(fail);
      } else {
        sh.innerHTML = amBox() + `<button class="g-fs" data-act="g-fs" aria-label="На весь экран">${FS_IC[G.full ? 1 : 0]}</button><div class="g-cap" data-n="Шаг ${G.i + 1} из ${G.steps.length}">${esc(s.list ? '1. ' + s.list[0] : s.title)}</div>`;
        const box = $('.amz', sh); box.dataset.act = 'g-fs'; amFit(box, sh.clientWidth - 24, sh.clientHeight - (G.full ? amFsPad() : 54)); G.playing = amPlay(box, s.ops, G.once);
      }
      txt.classList.remove('sw'); return;
    }
    const img = s.imageUrl || (s.image ? SRV('/media/' + s.image) : '');
    $('.shot', g).innerHTML = img ? `<img src="${esc(img)}" alt="" data-act="zoom" data-src="${esc(img)}">` : (G.preview ? `<div class="shot-empty">${ic('image')}<span>здесь будет скриншот</span></div>` : '');
    const long = (s.text || '').length > 120;
    txt.innerHTML = `<div class="count">Шаг ${G.i + 1} из ${G.steps.length}</div>
      ${s.text ? `<p class="dimline ${long ? 'small' : ''}">${esc(s.text)}</p>` : ''}${s.title ? `<p class="hot">${esc(s.title)}</p>` : ''}
      ${s.audio || s.audioUrl ? `<div class="player"><button data-act="g-audio" aria-label="Слушать">${ic('play', 's')}</button><div class="bar"><i></i></div><span class="t num">0:00</span></div>` : ''}`;
    $('.foot .pill', g).textContent = !last ? 'Дальше' : (G.slug === 'split' && !G.preview && S.me.sub.active && !S.me.sub.split_done ? 'Готово, настроил' : 'Готово');
    txt.classList.remove('sw');
  };
  if (first) paint(); else { txt.classList.add('sw'); setTimeout(paint, 240); }
}
function guideAudio(btn) {
  const s = G.steps[G.i]; if (!G.audio) {
    G.audio = new Audio(s.audioUrl || SRV('/media/' + s.audio));
    const bar = $('#guide .player .bar i'), t = $('#guide .player .t');
    G.audio.ontimeupdate = () => { const a = G.audio; if (!a) return; bar.style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%'; t.textContent = Math.floor(a.currentTime / 60) + ':' + String(Math.floor(a.currentTime % 60)).padStart(2, '0'); };
    G.audio.onended = () => { btn.innerHTML = ic('play', 's'); bar.style.width = '0'; };
  }
  if (G.audio.paused) { G.audio.play().catch(fail); btn.innerHTML = ic('pause', 's'); } else { G.audio.pause(); btn.innerHTML = ic('play', 's'); }
}
/* Низ шага: пока действие не сделано — только кнопка действия; сделал — «Дальше» (и можно повторить) */
function amFoot() {
  const g = $('#guide'), s = G.steps[G.i], last = G.i === G.steps.length - 1, ft = $('.foot', g), need = s.act && !G.done[G.i];
  if (s.show === 'pick') { ft.innerHTML = ''; return; }
  if (s.opt) { ft.innerHTML = `<button class="pill go" data-act="g-next">Настроить</button><button class="pill dark-g" data-act="g-skip">Не сейчас</button>`; return; }   // можно остановиться: VPN уже работает   // выбор — нажатием на картинку
  if (s.choice) { ft.innerHTML = s.choice.map(([t, v], k) => `<button class="pill ${k ? 'dark-g' : 'go'}" data-act="g-ch" data-v="${v}">${t}</button>`).join(''); return; }
  if (s.end && $('#flow.open') && !G.preview) {   // конец подключения: ждём, когда сервер увидит VPN
    ft.innerHTML = F.ok ? `<button class="pill go" data-act="g-next">Дальше</button>`
      : `<div class="g-wait"><span class="spin"></span>Ждём подключения</div><button class="pill" data-act="g-next">Дальше</button>`;
    return;
  }
  ft.innerHTML = need ? `<button class="pill go" data-act="g-do">${ic(s.act[1], 's')}${s.act[0]}</button>`
    : `<button class="pill" data-act="g-next">${!last ? 'Дальше' : (G.slug === 'am-split' && !G.preview && S.me.sub.active && !S.me.sub.split_done ? 'Готово, настроил' : 'Готово')}</button>`
      + (s.act ? `<button class="lnk g-lnk" data-act="g-do">${s.act[0]} ещё раз</button>` : '');
  if (s.more && need) ft.insertAdjacentHTML('beforeend', `<button class="lnk g-lnk" data-act="g-more">Другие способы</button>`);
  if (s.alt && G.kp !== 'no') ft.insertAdjacentHTML('beforeend', `<button class="lnk g-lnk" data-act="g-alt" data-v="${s.alt[1]}">${s.alt[0]}</button>`);
  if (s === AMS.install) {   // нет магазина: файлом (Android) / не находится в App Store (iPhone)
    if (STORE[PLATFORM].alt) ft.insertAdjacentHTML('beforeend', `<button class="lnk g-lnk" data-act="link" data-url="${STORE[PLATFORM].alt[0]}">${STORE[PLATFORM].alt[1]}</button>`);
    if (PLATFORM === 'ios' && guideHas('appstore')) ft.insertAdjacentHTML('beforeend', `<button class="lnk g-lnk" data-act="g-open" data-slug="appstore">Не находится в App Store?</button>`);
  }
}
/* Последний шаг подключения: следим за сервером (до 5 минут), пока человек проверяет YouTube */
function amWatch() { if (!$('#flow.open') || F.step !== 'key' || G.preview) return; if (!F.tried) return flowTried(); F.until = Date.now() + 5 * 60 * 1000; flowPoll(); }
/* Закрыть инструкцию. В мастере: «Закрыть» — закрыть и мастер; «назад» с первого шага списка сайтов — к концу подключения */
function amExit(all) {
  const fl = $('#flow.open') ? F.step : ''; guideClose(); if (!fl) return;
  if (!all && fl === 'banks') { flowGo('key'); return guideOpen('am-key', 0, null, { dev: F.dev, start: 99 }); }
  flowClose();
}
/* Запись видеоинструкции: все шаги подряд по одному разу, телефон крупно, внизу «Шаг N из M» и что делать.
   Вызывает tools/render-videos.py (Playwright пишет экран, ffmpeg — MP4). */
async function amRender(slug, path, from = 0) {
  document.body.classList.add('am-rec'); G.once = true; G.kmax = 2.4;
  await guideOpen(slug, 1, null, { path: path || 'no', start: 0 });
  G.steps = G.steps.slice(from).filter(x => x.ops && !x.choice); G.i = 0; amFull(true);
  window.__amStart = Date.now();
  for (let i = 0; i < G.steps.length; i++) { G.i = i; guideStep(true); await G.playing; await amSleep(800); }
  return Date.now() - window.__amStart;
}
async function guideNext() {
  const cur = G.steps[G.i]; if (cur && (cur.act || cur.choice || cur.show === 'pick') && !G.done[G.i]) { haptic('err'); return; }   // сначала действие или выбор этого шага
  haptic();
  if (G.i < G.steps.length - 1) { G.i++; return guideStep(); }
  if (AMG[G.slug]) LS.set('mg2:' + G.slug, '');   // дошёл до конца — в следующий раз с начала
  if ((G.slug === 'split' || G.slug === 'am-split') && !G.preview && S.me.sub.active && !S.me.sub.split_done) { try { await api('/api/split/done', { method: 'POST' }); await reloadMe(); haptic('ok'); } catch (e) { fail(e); } }
  const fl = $('#flow.open') ? F.step : '';
  guideClose();
  if (fl === 'key' && AM_KEYG.includes(G.slug)) return flowGo(flowSteps().includes('banks') ? 'banks' : 'done');   // подключились — к списку сайтов
  if (fl === 'banks' && G.slug === 'am-split') return flowGo('done');
  if (!G.preview && !S.stack.length) go(S.tab);
}
function guideClose() { $$('#guide .g-tip').forEach(e => e.remove()); if (G.full) amFull(false); if (G.audio) { G.audio.pause(); G.audio = null; } $$('#guide .amz').forEach(b => { b.dataset.run = ''; }); $('#guide').classList.remove('open'); syncBack(); }

/* ---------------- админ: обзор ---------------- */
/* ---------------- админ: «Сегодня» — только то, что ждёт действия ---------------- */
function reqCard(p) {
  return `<div class="req"><div class="top">${p.image ? `<img src="${SRV('/media/' + esc(p.image))}" alt="" data-act="zoom" data-src="${SRV('/media/' + esc(p.image))}">` : `<span class="th" style="width:64px;height:64px;border-radius:14px;background:var(--surface-3);display:grid;place-items:center">${ic('image')}</span>`}
      <div class="tx"><b>${esc(p.name || 'Без имени')}</b><small>${p.username ? '@' + esc(p.username) + ' · ' : ''}${p.renew ? 'продление' : 'новый клиент'}</small>
      <small class="num">${esc(p.title)} · ${rub(p.amount)} · ${dTime(p.created * 1000)}</small></div></div>
    <div class="btn-row"><button class="pill sm" data-act="pay-decide" data-id="${p.id}" data-a="approve">Подтвердить</button>
    <button class="pill danger sm" data-act="pay-decide" data-id="${p.id}" data-a="reject">Отклонить</button></div></div>`;
}
const userRow = (u, sub, tail = '') => `<button class="row" data-act="a-user" data-key="${esc(u.key)}">${ring(u.unlim ? null : u.days_left, u.total_days, false, tone({ has_key: !u.nokey, active: u.active, days_left: u.days_left, unlim: u.unlim }))}
  <span class="tx"><b>${esc(u.name)}</b><small>${sub}</small></span>${tail || `<span class="chev">${ic('chev', 's')}</span>`}</button>`;
const remindedToday = u => u.reminded && Date.now() / 1000 - u.reminded < 20 * 3600;
const remindTail = u => u.tg_id > 1 ? (remindedToday(u) ? '<span class="mbtn done">напомнили</span>' : `<span class="mbtn" data-act="u-remind" data-key="${esc(u.key)}">Напомнить</span>`) : '';
/* Главное для админа — сколько дней до оплаты сервера: большое кольцо, как было. Под ним — только то, что ждёт действия. */
const srvGlow = () => { const sp = S.me.server_paid; return !sp ? '150, 150, 160' : sp.days_left <= 3 ? '255, 77, 94' : sp.days_left <= 7 ? '255, 178, 63' : '184, 243, 60'; };
function srvHero() {
  const { server } = S.me, sp = S.me.server_paid, g = srvGlow(), warn = !sp || sp.days_left <= 7;
  const title = !sp ? 'Укажите дату оплаты сервера' : sp.days_left <= 0 ? 'Оплата сервера закончилась' : warn ? 'Пора оплатить сервер' : 'Сервер оплачен';
  return `<div class="nav"><div class="brand">${srvIc(g)}${brandWm(server.name)}</div><span class="chip">${flag(server.country)}${esc(countryName(server))}</span></div>
    <div class="hero" style="--glow:${g}"><span class="halo h3"></span><span class="halo h2"></span><span class="halo h1"></span>
      ${sp ? ring(sp.days_left, sp.total_days, true, g) : `<div class="ring"><div class="mid"><div class="big">—</div><div class="unit">дата не указана</div></div></div>`}</div>
    <button class="status" data-act="srv-paid"><b>${title}</b><span>${sp ? 'до ' + dLong(sp.until) + ' · изменить' : 'нажмите, чтобы указать'}</span></button>
    ${warn ? `<div class="cta-wrap btn-row"><button class="pill" data-act="srv-paid">Отметить оплату</button><button class="pill dark" data-act="a-server">${ic('server', 's')}Переезд</button></div>` : ''}`;
}
async function scrToday(el) {
  el.innerHTML = srvHero() + `<div class="td"><div class="skel" style="height:96px;margin-top:18px"></div><div class="skel"></div></div>`;
  animateRings(el);
  const P3 = ['/api/admin/overview', '/api/admin/users', '/api/admin/support'];
  const old = P3.map(memoGet), has = old.every(Boolean);
  if (has) todayDraw(el, ...old);        // сразу — данные с прошлого открытия
  let fresh;
  try { fresh = await Promise.all(P3.map(p => api(p))); }
  catch (e) { if (has) return toast('Связь слабая — показаны данные с прошлого открытия', 'alert'); return fail(e); }
  if (!el.isConnected) return;
  P3.forEach((p, i) => memoSet(p, fresh[i]));
  if (!has || JSON.stringify(fresh) !== JSON.stringify(old)) todayDraw(el, ...fresh);
}
function todayDraw(el, ov, us, th) {
  S.overview = ov; S.users = us.users; renderTabs();
  const { stats, pending } = ov;
  const soon = us.users.filter(u => u.active && u.exp && u.days_left <= 3 && !u.own);
  const block = us.users.filter(u => u.block);
  const unread = th.threads.filter(t => t.unread);
  const waiting = us.users.filter(u => u.nokey).length;
  let tasks = '';
  if (pending.length) tasks += `<div class="cap">Оплаты на проверке · ${pending.length}</div>` + pending.map(reqCard).join('');
  if (unread.length) tasks += `<div class="cap">Новые сообщения</div><div class="group">${unread.map(t => row(['chat', 'acc'], esc(t.name), esc(t.text), `<span class="badge">${t.unread}</span>`, 'a-thread', `data-id="${t.tg_id}"`)).join('')}</div>`;
  if (soon.length) tasks += `<div class="cap">Заканчивается подписка</div><div class="group">${soon.map(u => userRow(u, u.days_left <= 0 ? 'сегодня' : `через ${u.days_left} ${daysW(u.days_left)} · ${dLong(u.exp)}`)).join('')}</div>`;
  if (block.length) tasks += `<div class="cap">Сайты не открылись через VPN</div><div class="group">${block.map(u => userRow(u, `отказов: ${u.block} · список сайтов не загружен или старый`, remindTail(u))).join('')}</div>`;
  const td = el.querySelector('.td');
  td.innerHTML = (tasks || `<div class="cap">Сегодня</div><div class="group">${row(['check', 'acc'], 'Дел нет', '')}</div>`)
    + `<div class="cap">Коротко</div><div class="grid2">
        <div class="tile"><span class="k">Активных</span><span class="v num">${roll('s-act', stats.active, true)}<small> из ${stats.total}</small></span></div>
        <div class="tile"><span class="k">Доход за 30 дней</span><span class="v num">${rubR('s-inc', stats.income30, true)}</span></div></div>
      <div class="group" style="margin-top:10px">
        ${row('users', 'Ждут доступа', '', `<span class="num">${waiting}</span>`, 'clients-new')}
        ${giftCan() ? row(['gift', 'acc'], 'Подарить другу', 'неделя VPN бесплатно', '', 'gift-quick') : ''}
        ${ov.funnel ? row('gift', 'Подарки · 30 дней', '', `<span class="num">${ov.funnel.week.sent + ov.funnel.paid.bought}</span>`, 'a-funnel') : ''}</div>`;
  animateRings(td);
}
/* Воронка подарков за 30 дней: на каждом шаге — сколько дошло. Полоса — доля от самого большого шага, растёт по очереди;
   цифры — барабаны. Неделя другу: «Отправить» → открыл страницу → принял → VPN заработал → оплатил. Подарочный срок — свой путь. */
function funnelSheet() {
  const f = S.overview && S.overview.funnel; if (!f) return;
  const part = (steps, k0) => { const mx = Math.max(1, ...steps.map(x => x[2]));
    return steps.map(([icon, title, n], i) => row(icon, title, `<i class="fn-bar ${n ? '' : 'z'}" style="--w:${(n / mx).toFixed(3)};--k:${k0 + i}"><b></b></i>`,
      `<span class="num">${roll('fn-' + (k0 + i), n, true)}</span>`)).join(''); };
  const w = f.week, p = f.paid;
  sheet(`<h2>Подарки</h2><p class="sub">за ${f.days} ${daysW(f.days)}</p>
    <div class="cap">Неделя другу${w.senders ? ` · дарили ${w.senders}` : ''}</div><div class="group fn">${part([['send', 'Отправили', w.sent], ['eye', 'Открыли', w.opened],
      [['gift', 'acc'], 'Приняли', w.took], ['bolt', 'Включили VPN', w.on], [['check', 'acc'], 'Оплатили', w.paid]], 0)}</div>
    <div class="cap">Подарочный срок</div><div class="group fn">${part([['wallet', 'Оплатили', p.bought], ['send', 'Отправили', p.sent],
      ['eye', 'Открыли', p.opened], [['check', 'acc'], 'Получили', p.took]], 5)}</div>`);
}
async function payDecide(btn) {
  await busy(btn, async () => { const r = await api('/api/admin/payment/' + btn.dataset.id, { body: { action: btn.dataset.a } }); haptic('ok'); toast(r.result, 'check'); await reloadMe(); go(S.tab, true); });
}

/* ---------------- админ: «Настройки» — редкое, разложено по смыслу ---------------- */
function pgHub(el) {
  const sp = S.me.server_paid, ts = S.me.tariffs, gs = S.me.guides, sv = S.me.server, sl = S.me.split;
  const pm = ts.filter(t => t.days > 0), minP = pm.length ? Math.min(...pm.map(t => Math.round(t.price / t.days * 30))) : 0;   // самая выгодная цена месяца
  el.innerHTML = `<h1 class="large">Настройки</h1><p class="sub">${esc(sv.name)} · ${esc(countryName(sv))}</p>
    <div class="group">${row(['key', 'acc'], 'Мой VPN', '', '', 'mine')}</div>
    <div class="cap">Что видят клиенты</div><div class="group">
      ${row('layers', 'Цены', ts.length ? `${ts.length} ${plural(ts.length, 'тариф', 'тарифа', 'тарифов')} · от ${rub(minP)}/мес` : 'не заданы — клиенты не смогут оплатить', '', 'set-prices')}
      ${row('wallet', 'Куда переводить оплату', S.me.pay && S.me.pay.phone ? esc([fmtPhone(S.me.pay.phone), payToName(S.me.pay.bank)].filter(Boolean).join(' · ')) : S.me.pay_details ? esc(S.me.pay_details.split('\n')[0]) : 'не указано', '', 'set-pay')}
      ${row('split', 'Банки без VPN', sl.has_file ? 'список сайтов · обновлён ' + dShort(sl.updated * 1000) : 'список не загружен', '', 'a-split')}
      ${row('book', 'Инструкции', `${gs.length} ${plural(gs.length, 'инструкция', 'инструкции', 'инструкций')}`, '', 'a-guides')}
      ${row('gift', 'Подарок другу', S.me.gift && S.me.gift.on ? `неделя другу · +${S.me.gift.first} дней за оплату` : 'выключено', '', 'a-gift')}
      ${row(['gift', GP() && GP().season ? 'acc' : ''], 'Подарочный срок', GP() && GP().season ? 'новогодний режим' : '1, 3, 12 месяцев другому', '', 'a-giftpay')}
      ${row('android', 'Приложение для Android', '', '', 'a-apk')}
      ${row('windows', 'Приложение для Windows', '', '', 'a-win')}
      ${row('globe', 'Название и страна', `${esc(sv.name)} · ${esc(countryName(sv))}`, '', 'set-basics')}</div>
    <div class="cap">Сервер</div><div class="group">
      ${row(['clock', sp && sp.days_left <= 7 ? 'warn' : ''], 'Оплачен до', '', sp ? dLong(sp.until) : 'не указано', 'srv-paid')}
      ${row('server', 'Переезд на новый сервер', '', '', 'a-server')}
      ${row('globe', 'Домен в ключах', '', '', 'a-domain')}
      ${row('send', 'Разослать новые ключи', '', '', 'a-moved')}</div>
    ${PREVIEW && APP ? '' : `<div class="cap">Версия</div><div class="group">${PREVIEW ? row('eye', 'Рабочая версия', '', '', 'pv-exit') : row('eye', 'Превью новой версии', '', '', 'pv-open')}</div>`}
    ${APP ? appOutRow() : ''}`;
}
/* Домен в ключах (docs/BEACON.md, «Домен»): вместо IP в ключах — имя (свой домен или бесплатное DuckDNS). Сменился сервер —
   меняется только DNS-запись (сама, если указан Cloudflare/DuckDNS), ключи у клиентов прежние, рассылки нет.
   Порядок: сохранить домен → он указывает на этот сервер → «Ставить домен в ключи» → один раз «Разослать новый ключ». */
function pgDomain(el) {
  const draw = d => {
    S.dom = d; if (!S.domProv) S.domProv = d.provider || 'manual';
    const prov = S.domProv;
    const st = !d.domain ? '' : `<div class="group" style="margin-top:16px">
      ${row([d.points_here ? 'check' : 'alert', d.points_here ? 'acc' : 'warn'], d.points_here ? 'Указывает на этот сервер' : 'Указывает не сюда', d.resolves.length ? esc(d.resolves.join(', ')) : 'адрес не найден', d.points_here ? '' : esc(d.server_ip))}
      ${row([d.in_keys ? 'check' : 'key', d.in_keys ? 'acc' : ''], d.in_keys ? 'В ключах — домен' : 'В ключах — IP', esc(d.share_addr || ''), d.in_keys && d.notified_at ? 'ключи разосланы' : '')}</div>`;
    el.innerHTML = `<h1 class="large">Домен в ключах</h1><p class="sub">Сервер ${esc(d.server_ip || '—')}</p>
      <label class="f">Домен или бесплатное имя</label>
      <input class="field" id="dm-d" value="${esc(d.domain)}" placeholder="vpn.example.com · имя.duckdns.org" autocapitalize="off" autocomplete="off" spellcheck="false">
      <label class="f">Кто меняет адрес домена при переезде</label>
      <div class="seg" id="dm-prov">${[['manual', 'Я сам'], ['cloudflare', 'Cloudflare'], ['duckdns', 'DuckDNS']].map(([k, t]) => `<button class="${prov === k ? 'on' : ''}" data-act="dm-prov" data-k="${k}">${t}</button>`).join('')}</div>
      ${prov !== 'manual' ? `<label class="f">Токен ${prov === 'cloudflare' ? 'Cloudflare · право «DNS: Edit»' : 'DuckDNS'}</label>
        <input class="field" id="dm-t" type="password" placeholder="${d.has_token && d.provider === prov ? 'сохранён' : ''}" autocomplete="off">` : ''}
      <div class="cta-wrap"><button class="pill${d.domain ? ' dark' : ''}" data-act="dm-save">Сохранить и проверить</button></div>
      ${st}
      ${d.domain && d.points_here && !d.in_keys ? `<div class="cta-wrap"><button class="pill" data-act="dm-op" data-op="apply">Ставить домен в ключи</button></div>` : ''}
      ${d.in_keys ? `<div class="cta-wrap btn-row"><button class="pill" data-act="dm-notify">${ic('send', 's')}${d.notified_at ? 'Ещё раз' : 'Разослать ключ'}</button>
        <button class="pill dark" data-act="dm-op" data-op="off">Вернуть IP</button></div>` : ''}`;
  };
  el._draw = draw;
  el.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
  api('/api/admin/domain').then(draw).catch(fail);
}
const domOp = (el, body) => busy(el, async () => { const d = await api('/api/admin/domain', { body }); haptic('ok'); if (d.msg) toast(d.msg, 'check');
  const t = S.stack[S.stack.length - 1]; t && t.el.querySelector('.pg')._draw(d); });
/* Шапка нашего приложения: значок LAYER TEAM, под названием — логотип Android (сразу видно, для какого телефона) */
const ANDR = '<svg class="andr" viewBox="0 0 24 24" aria-hidden="true"><path fill="#3DDC84" d="M17.6 9.48l1.84-3.18a.63.63 0 0 0-1.09-.63l-1.88 3.24a11.4 11.4 0 0 0-8.94 0L5.65 5.67a.63.63 0 1 0-1.09.63L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"/></svg>';
const apTitle = `<h2 class="ap-t">${ANDR}Приложение для Android</h2>`;   // логотип Android — у заголовка
const apLock = () => `<div class="ap-lock"><img class="ap-ic" src="brand/icon-192.png" alt=""><img class="ap-wm" src="brand/wordmark.png" alt="LAYER TEAM"></div>`;   // значок + надпись — одним знаком
const apBadge = act => `<button class="pill ap-inst" data-act="${act}">${ic('download', 's')}Установить</button>`;   // наша лаймовая кнопка (бейдж в стиле магазинов не понравился)
const apMeta = a => a && (a.ver || a.size) ? `<p class="ap-meta">${a.ver ? 'Версия ' + esc(a.ver) : ''}${a.ver && a.size ? ' · ' : ''}${a.size ? Math.round(a.size / 1048576) + ' МБ' : ''}</p>` : '';
/* Клиенту в Telegram на Android: наше приложение — установить и войти кодом. Код привязан к его учётной записи — в приложении всё то же */
async function apkMeSheet() {
  sheet(`${apTitle}<div class="skel" style="height:150px"></div><div class="skel" style="height:70px"></div>`);
  let d; try { d = await api('/api/app/code', { method: 'POST' }); } catch (e) { return fail(e); }
  if (!SH.open) return;
  S.apkMe = d;
  const code = String(d.code || '');
  sheet(`${apTitle}<div class="ap-card">${apLock()}${d.url ? apBadge('apk-me-dl') : ''}${apMeta(d)}</div>
    <div class="apk-cd"><span>Код входа</span><b class="num">${code.slice(0, 3)} ${code.slice(3)}</b><button class="ict-b" data-act="copy" data-text="${code}" aria-label="Скопировать код">${ic('copy')}</button></div>
    <p class="ap-way">В приложении: «У меня есть ключ» → «Код входа»</p>`);
}
/* Наше приложение для Windows (LayerTeam.exe, выпускает сессия layer-windows): та же учётная запись — вход тем же кодом.
   Ссылка постоянная (GitHub Pages), версия и размер — из win/latest.json (размер из заголовка не годится: Pages отдаёт файл
   сжатым, и браузер видит сжатый размер). Скачивает браузер: Telegram по downloadFile только сохраняет файл, а .exe удобнее
   сразу запустить из загрузок браузера. */
const WIN_EXE = 'https://ksinox.github.io/layer/win/LayerTeam.exe';
const ON_WIN = /Windows NT/i.test(navigator.userAgent || '');
const WINL = '<svg class="andr" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00A4EF" d="M3 5.300 10.400 4.200v7.100H3zm8.600-1.300L21 2.600v8.700h-9.400zM3 12.700h7.400v7.100L3 18.700zm8.600 0H21v8.700l-9.400-1.400z"/></svg>';
const winTitle = `<h2 class="ap-t">${WINL}Приложение для Windows</h2>`;
async function winInfo() {
  if (S.winInfo) return S.winInfo;
  const w = {};
  try { const r = await fetch(WIN_EXE.replace(/LayerTeam\.exe$/, 'latest.json'), { cache: 'no-store' }); const j = await r.json(); w.ver = j.ver || ''; w.size = +j.size || 0; } catch (e) { /* без версии */ }
  return (S.winInfo = w);
}
async function winMeSheet() {
  sheet(`${winTitle}<div class="skel" style="height:150px"></div><div class="skel" style="height:70px"></div>`);
  let d, w; try { [d, w] = await Promise.all([api('/api/app/code', { method: 'POST' }), winInfo()]); } catch (e) { return fail(e); }
  if (!SH.open) return;
  S.winMe = d;
  const code = String(d.code || '');
  sheet(`${winTitle}<div class="ap-card">${apLock()}${apBadge('win-me-dl')}${apMeta(w)}</div>
    <div class="apk-cd"><span>Код входа</span><b class="num">${code.slice(0, 3)} ${code.slice(3)}</b><button class="ict-b" data-act="copy" data-text="${code}" aria-label="Скопировать код">${ic('copy')}</button></div>
    <p class="ap-way">В приложении: «У меня есть ключ» → «Код входа»</p>`);
}
async function winSheet() {   // админу: ссылку — человеку
  sheet(`${winTitle}<div class="skel" style="height:54px"></div><div class="skel" style="height:60px"></div>`);
  const w = await winInfo(); if (!SH.open) return;
  sheet(`${winTitle}<div class="ap-card">${apLock()}${apMeta(w)}</div>
    <div class="cap">Ссылка</div>
    <div class="reqs"><div class="cpf"><span class="cpf-t"><small>Скачать для Windows</small><b class="apk-u">${esc(WIN_EXE.replace(/^https?:\/\//, ''))}</b></span>${cpBtn(WIN_EXE, 'ссылку')}</div></div>`);
}
/* APK для Android: отправить в Telegram (окно выбора чата) или ссылкой — для Max и других, где .apk файлом не отправить; QR — человеку рядом */
async function apkSheet() {
  sheet(`${apTitle}<div class="skel" style="height:54px"></div><div class="skel" style="height:60px"></div>`);
  let d; try { d = await api('/api/admin/apk'); } catch (e) { return fail(e); }
  if (!SH.open) return;
  const a = d.apk;
  if (!a) return sheet(`<h2>Приложение для Android</h2><div class="empty">${ic('android')}<b>Файл ещё не загружен</b></div>`);
  const canTg = !!(tg && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0'));
  sheet(`${apTitle}<div class="ap-card">${apLock()}${apMeta(a)}</div>
    ${canTg ? `<div class="cta-wrap" style="margin-top:4px"><button class="pill" data-act="apk-tg">${ic('send', 's')}Отправить в Telegram</button></div>` : ''}
    <div class="cap">Ссылка</div>
    <div class="reqs"><div class="cpf"><span class="cpf-t"><small>Скачать APK</small><b class="apk-u">${esc(a.url.replace(/^https?:\/\//, ''))}</b></span>${cpBtn(a.url, 'ссылку')}</div></div>
    <div class="cap">Человек рядом</div><img class="qr apk-qr" src="${d.qr}" alt="QR-код ссылки на скачивание">`);
}
async function pgGiftAdmin(el) {
  el.innerHTML = `<div class="skel" style="height:200px"></div><div class="skel"></div>`;
  let d; try { d = await api('/api/admin/gift'); } catch (e) { return fail(e); }
  S.giftA = d;
  el.innerHTML = `<h1 class="large">Подарок другу</h1>
    <div class="group"><button class="row" data-act="ga-on"><span class="ic ${d.on ? 'acc' : ''}">${ic('gift')}</span><span class="tx"><b>${d.on ? 'Подарки включены' : 'Подарки выключены'}</b></span><span class="switch ${d.on ? 'on' : ''}"></span></button></div>
    <div class="cap">Открытка</div>
    ${d.poster ? `<div class="gf-poster"><img src="${esc(d.poster_url)}" alt="Открытка-подарок с QR-кодом"></div>`
      : ``}
    <div class="cta-wrap btn-row" style="margin-top:12px"><button class="pill ${d.poster ? 'dark' : ''}" data-act="ga-pick">${ic('image', 's')}${d.poster ? 'Заменить' : 'Загрузить картинку'}</button>${d.poster ? `<button class="pill dark" data-act="ga-rm">${ic('trash', 's')}Убрать</button>` : ''}</div>
    <input type="file" id="ga-file" accept="image/*" hidden>
    <div class="cap">От вас</div><div class="group">${row(['send', 'acc'], 'Подарить неделю от себя', '', '', 'ga-share')}</div>
    <div class="cap">Кто приглашает</div>${d.givers.length ? `<div class="group">${d.givers.map(x => row(['users', x.paid >= d.goal ? 'acc' : ''], esc(x.name),
      `друзей: ${x.friends} · с подпиской: ${x.paid}${x.trial ? ' · на неделе: ' + x.trial : ''}`, x.bonus ? `<span class="num">+${x.bonus} дн.</span>` : '', x.key ? 'a-user' : '', x.key ? `data-key="${esc(x.key)}"` : '')).join('')}</div>` : '<div class="note">Пока никто не дарил.</div>'}`;
  $('#ga-file', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('image', f);
    toast('Загружаю…');
    try { await api('/api/admin/gift/poster', { body: fd }); haptic('ok'); toast('Открытка загружена', 'check'); pgGiftAdmin(el); } catch (err) { fail(err); }
  };
}
function pgMine(el) {
  const { sub } = S.me;
  el.innerHTML = `<h1 class="large">Мой VPN</h1>`
    + (sub.has_key ? devRows('ok') : `<div class="empty">${ic('key')}<b>Ключа нет</b>Он создаётся при установке бота</div>`);
}
function setPage(title, sub, fields, act) {
  return el => {
    el.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
    api('/api/admin/settings').then(d => { S.set = d; el.innerHTML = `<h1 class="large">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}${fields(d)}<div class="cta-wrap"><button class="pill" data-act="${act}">Сохранить</button></div>`;
      if (act === 'save-prices') { S.tEdit = d.tariffs.map(t => Object.assign({}, t)); drawTariffEdit(); } }).catch(fail);
  };
}
const pgPrices = setPage('Цены', '',
  () => `<div id="s-tariffs"></div><button class="pill dark sm" data-act="t-add">${ic('plus', 's')}Добавить тариф</button>`, 'save-prices');
const pgPay = setPage('Оплата', '',
  d => `<label class="f">Номер для перевода по СБП</label><input class="field num" id="s-phone" inputmode="tel" value="${esc(fmtPhone(d.settings.pay_phone))}" placeholder="+7 912 345-67-89">
    <label class="f">Банк, куда приходят деньги</label><select class="field" id="s-pbank"><option value="">Выберите банк</option>${PAY_TO.map(([id, n]) => `<option value="${id}" ${id === d.settings.pay_bank ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label class="f">Имя получателя — как его покажет банк</label><input class="field" id="s-pname" value="${esc(d.settings.pay_name)}" placeholder="Например, Иван И.">
    
    <label class="f">Дополнительно для клиента (необязательно)</label><textarea class="field" id="s-pay" placeholder="Например: комментарий к переводу писать не нужно">${esc(d.settings.pay_details)}</textarea>
    <label class="f">Контакт поддержки (необязательно)</label><input class="field" id="s-sup" value="${esc(d.settings.support)}" placeholder="@username">`, 'save-pay');
const pgBasics = setPage('Название и страна', '',
  d => `<label class="f">Название сервера</label><input class="field" id="s-name" value="${esc(d.settings.server_name)}">
    <label class="f">Страна, которую видят клиенты</label><select class="field" id="s-country"><option value="auto" ${['', 'auto'].includes(d.settings.country.toLowerCase()) ? 'selected' : ''}>Автоматически (по IP сервера)</option>${Object.entries(d.countries).map(([k, v]) => `<option value="${k}" ${k === d.settings.country ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
    <div class="group" style="margin-top:12px">
      ${row('server', 'Определено по IP', d.server.checked ? 'проверено ' + dTime(d.server.checked * 1000) : 'ещё не проверялось', `<span style="display:inline-flex;gap:8px;align-items:center">${flag(d.server.detected)}${esc(countryName({ country: d.server.detected, country_name: d.server.detected }))}</span>`)}
      ${row('clock', 'Определить заново', '', '', 's-geo')}</div>
    <label class="f">Бонус клиентам за переезд на новый сервер, дней</label><input class="field num" id="s-bonus" inputmode="numeric" value="${esc(d.settings.change_bonus)}">`, 'save-basics');

/* ---------------- админ: пользователи ---------------- */
function pgUsers(el) {
  const draw = () => {
    const q = S.userQuery.toLowerCase();
    const list = (S.users || []).filter(u => (!q || (u.name + ' ' + u.username + ' ' + u.key).toLowerCase().includes(q)) &&
      (S.userFilter === 'all' || (S.userFilter === 'own' && u.own) || (S.userFilter === 'new' && u.nokey) || (S.userFilter === 'active' && u.active) || (S.userFilter === 'soon' && u.active && u.exp && u.days_left <= 3) || (S.userFilter === 'off' && !u.active && !u.nokey)));
    $('#ulist', el).innerHTML = list.length ? `<div class="group">${list.map(u => `<button class="row" data-act="a-user" data-key="${esc(u.key)}">
      ${ring(u.unlim ? null : u.days_left, u.total_days, false, tone({ has_key: !u.nokey, active: u.active, days_left: u.days_left, unlim: u.unlim }))}
      <span class="tx"><b>${esc(u.name)}</b><small>${u.manual ? 'без Telegram · ' : ''}${u.username ? '@' + esc(u.username) + ' · ' : ''}${u.max_devices > 1 ? u.devices + ' из ' + u.max_devices + ' устр. · ' : ''}${u.nokey ? 'без ключа' : u.active ? (u.exp ? 'до ' + dLong(u.exp) : 'без срока') : 'не активна'}</small></span>
      ${u.active && u.exp && u.days_left <= 3 ? '<span class="badge warn">скоро</span>' : (!u.active && !u.nokey ? '<span class="badge dng">выкл</span>' : (u.block ? `<span class="badge warn">отказы · ${u.block}</span>` : (u.active && u.used === false ? '<span class="badge mute">не подключался</span>' : (u.own ? '<span class="badge mute">свой</span>' : ''))))}
      <span class="chev">${ic('chev', 's')}</span></button>`).join('')}</div>` : `<div class="empty">${ic('users')}<b>Никого не найдено</b></div>`;
    animateRings(el);
  };
  el.classList.add('has-fab');
  el.innerHTML = `<button class="fab" data-act="p-new" aria-label="Добавить человека">${ic('plus')}</button><h1 class="large">Клиенты</h1>
    <label class="search">${ic('search', 's')}<input id="uq" placeholder="Имя или @username" value="${esc(S.userQuery)}"></label>
    <div class="fchips">${[['all', 'Все'], ['new', 'Ждут доступа'], ['active', 'Активные'], ['soon', 'Истекают'], ['off', 'Выключены'], ['own', 'Свои']].map(([k, t]) => `<button class="${S.userFilter === k ? 'on' : ''}" data-act="u-filter" data-k="${k}">${t}</button>`).join('')}</div>
    <div id="ulist"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>`;
  $('#uq', el).oninput = e => { S.userQuery = e.target.value; draw(); };
  el._draw = draw;
  const old = S.users ? { users: S.users } : memoGet('/api/admin/users');
  if (old) { S.users = old.users; draw(); }   // сразу — последний известный список, свежий дорисуется
  api('/api/admin/users').then(d => {
    memoSet('/api/admin/users', d);
    if (!old || JSON.stringify(d.users) !== JSON.stringify(old.users)) { S.users = d.users; if (el.isConnected) draw(); }
  }).catch(e => old ? toast('Связь слабая — показан последний список', 'alert') : fail(e));
}
/* Сайты не открылись через VPN: на каком этапе исправление. Скачал список — отказы до этого вычёркиваются;
   отказов нет при работающем VPN — «исправлено» само; отказы после скачивания — значит, не загрузил файл в AmneziaVPN. */
function remindCard(u) {
  const st = u.split_stage || 'none', can = u.tg_id > 1;
  const names = siteList(u.block_sites || [], 4) || 'российские сайты', when = u.split_remind ? `напомнили ${dTime(u.split_remind * 1000)}` : '';
  const fix = `<button class="lnk" data-act="u-fixed" data-key="${esc(u.key)}">Отметить: исправлено</button>`;
  const remind = can ? `<button class="pill xs" data-act="u-remind" data-key="${esc(u.key)}">${ic('send', 's')}${u.split_remind ? 'Напомнить ещё раз' : 'Напомнить'}</button>` : '';
  const card = (cls, icon, t, x, acts) => `<div class="alert ${cls}"><span class="ic">${ic(icon)}</span><div class="tx"><b>${t}</b>${x ? `<span>${x}</span>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
  if (st === 'problem') return card('warn', 'split', `Не открылись: ${esc(names)}`, when, remind + fix);
  if (st === 'late') return card('dng', 'split', 'Скачал, но не загрузил', esc(names) + (when ? ' · ' + when : ''), remind + fix);
  return '';   // проверка и «всё работает» — значком в строке «Список сайтов»
}
/* Список сайтов у клиента — одна строка со значком: светится и галочка — работает; часы — проверяем; отказы — сколько и когда */
function splitRowU(u) {
  const st = u.split_stage || 'none';
  if (st === 'fixed') return `<div class="row"><span class="ic acc glow-ic">${ic('split')}</span><span class="tx"><b>Список сайтов</b></span><span class="val ok-v">${ic('check', 's')}</span></div>`;
  if (st === 'checking') return `<div class="row"><span class="ic">${ic('split')}</span><span class="tx"><b>Список сайтов</b></span><span class="val">${ic('clock', 's')}</span></div>`;
  if (u.block) return row(['split', 'warn'], 'Список сайтов', `${u.block.hits} ${plural(u.block.hits, 'отказ', 'отказа', 'отказов')} · ${dTime(u.block.last * 1000)}`, '<span class="badge warn">отказы</span>');
  return '';
}
/* Какие сайты не открывались — по названиям; зачёркнутые больше не отказывают */
function blockSection(u) {
  const all = (u.block_sites || []).map(x => ({ ...x, gone: false })).concat((u.block_old || []).map(x => ({ ...x, gone: true })));
  if (!all.length) return '';
  const m = new Map();
  all.forEach(x => { const nm = siteName(x.host) || 'адреса без названия'; const g = m.get(nm) || { nm, hits: 0, last: 0, gone: true };
    g.hits += x.hits; g.last = Math.max(g.last, x.last); g.gone = g.gone && x.gone; m.set(nm, g); });
  const list = [...m.values()].sort((a, b) => (a.gone - b.gone) || (b.hits - a.hits));
  return `<div class="cap">Не открылись через VPN · 14 дней</div><div class="group">${list.map(g => `<div class="row bs${g.gone ? ' gone' : ''}">
      <span class="ic ${g.gone ? 'acc' : 'warn'}">${ic(g.gone ? 'check' : 'split')}</span><span class="tx"><b>${esc(g.nm)}</b>
      <small>${g.gone ? 'больше не отказывает · ' : ''}${g.hits} ${plural(g.hits, 'отказ', 'отказа', 'отказов')} · последний ${dTime(g.last * 1000)}</small></span></div>`).join('')}</div>
    `;
}
/* «Отправить»: системное меню телефона (SMS, Max, WhatsApp…). Где его нет (Telegram на Android) — APK 0.2.4+ показывает своё
   (NATIVE.share), иначе текст копируется. */
function sendText(text) {
  hapticSel();
  if (navigator.share) return navigator.share({ text }).catch(e => { if (e && e.name !== 'AbortError') { copy(text); toast('Сообщение скопировано', 'check'); } });
  if (APP && NATIVE.share) { try { NATIVE.share(text); return; } catch (e) { /* старый мост */ } }
  copy(text); haptic('ok'); toast('Сообщение скопировано — вставьте в Max, WhatsApp или SMS', 'check');
}
/* Клиент не может открыть Telegram (нет VPN): готовое сообщение для Max, WhatsApp, SMS — ссылки открываются в браузере.
   Android: одна ссылка /get/<…> — страница «Установить приложение» + личный код входа (неделя, одноразовый); ключ не нужен.
   iPhone/компьютер: ссылка на ключ /k/<…> — «Добавить в AmneziaVPN». Платформа — какую клиент открывал в последний раз. */
async function notgSheet() {
  sheet(`<h2>Без Telegram</h2><div class="skel" style="height:120px"></div>`);
  const base = `/api/admin/user/${encodeURIComponent(S.cur.key)}/`;
  let d; try { d = await api(base + 'notg', { body: {} }); if (!d.link && d.apk) d.link = await api(base + 'notglink', { body: {} }); } catch (e) { return fail(e); }
  if (!SH.open) return;
  S.notg = { d, base, dev: 0, plat: d.platform === 'ios' || d.platform === 'desktop' || !d.apk ? 'ios' : 'android' }; notgDraw();
}
function notgText() {
  const { d, dev, plat } = S.notg, k = d.devices[dev] || d.devices[0];
  return plat === 'android' && d.link
    ? 'LAYER TEAM — ваш VPN.\n\nОткройте ссылку, установите приложение и войдите по коду, который там указан:\n' + d.link.url + '\n\nКод личный — никому его не сообщайте.'
    : 'LAYER TEAM — ваш VPN.\n\nУстановите AmneziaVPN из App Store, откройте ссылку и нажмите «Добавить в AmneziaVPN»:\n' + k.url + '\n\nСсылка личная — никому её не пересылайте.';
}
function notgDraw() {
  const { d, dev, plat } = S.notg, k = d.devices[dev] || d.devices[0];
  const host = u => esc(u.replace(/^https?:\/\//, ''));
  const seg = d.apk ? `<div class="seg">${[['android', 'Android'], ['ios', 'iPhone или компьютер']].map(([x, t]) => `<button class="${plat === x ? 'on' : ''}" data-act="notg-plat" data-p="${x}">${t}</button>`).join('')}</div>` : '';
  const body = plat === 'android' && d.link
    ? `<div class="reqs" style="margin-top:12px">${cpField('Приложение и личный код', host(d.link.url), d.link.url, 'link')}</div>
       <p class="ap-way">действует до ${dLong(d.link.until)} · <button class="lnk" data-act="notg-new">новый код</button></p>`
    : `${d.devices.length > 1 ? `<div class="fchips ps-devs" style="margin-top:12px">${d.devices.map((x, i) => `<button class="${i === dev ? 'on' : ''}" data-act="notg-dev" data-i="${i}">${esc(x.name)}</button>`).join('')}</div>` : ''}
       <div class="reqs" style="margin-top:12px">${cpField('Ключ для AmneziaVPN', host(k.url), k.url, 'link')}</div>`;
  sheet(`<h2>Без Telegram</h2>${seg}${body}
    <div class="cta-wrap"><button class="pill" data-act="notg-send">${ic('send', 's')}Отправить</button></div>`);
}
/* Человек без Telegram: личная ссылка, код для бота, ручная привязка */
function linkBlock(u) {
  if (!u.link || !u.link.page) return '';
  const pin = u.link.pin ? u.link.pin.slice(0, 3) + ' ' + u.link.pin.slice(3) : '';
  return `<div class="cap">Без Telegram</div><div class="group">
    ${row(['send', 'acc'], 'Отправить ссылку', '', '', 'p-share')}
    ${pin ? row('key', 'Код для бота', '', `<span class="num pin-v">${pin}</span>`, 'copy', `data-text="${u.link.pin}"`) : ''}
    ${row('users', 'Привязать к Telegram', '', '', 'p-link')}</div>`;
}
const PN_DAYS = [[3, '3 дня', '3 дня'], [7, 'Неделя', 'неделю'], [30, 'Месяц', 'месяц'], [90, '3 месяца', '3 месяца'], [0, 'Без срока', '']];
function pnDraw() {
  const n = S.pn;
  $('#pn-days').innerHTML = PN_DAYS.map(([d, t]) => `<button class="${n.days === d ? 'on' : ''}" data-act="pn-days" data-d="${d}">${t}</button>`).join('');
  $('#pn-dev').textContent = n.dev;
  $('#pn-go').textContent = n.days ? `Выдать на ${PN_DAYS.find(x => x[0] === n.days)[2]}` : 'Выдать без срока';
}
function pShare(o) { /* o: {name, page, pin, key, dev?, fixed?} */
  S.share = o;
  const mode = o.fixed ? 'qr' : (o.key && LS.get('psMode') === 'qr' ? 'qr' : 'link');
  sheet(`<h2>${o.fixed ? 'QR-код · ' + esc(o.title || 'устройство') : (o.page ? 'Подключить' : 'QR-код ключа') + (o.name ? ' — ' + esc(o.name) : '')}</h2>
    ${o.key && !o.fixed && o.page ? `<div class="seg" id="ps-seg">${[['link', 'Отправить ссылку'], ['qr', 'Человек рядом']].map(([k, t]) => `<button class="${k === mode ? 'on' : ''}" data-act="ps-mode" data-m="${k}">${t}</button>`).join('')}</div>` : ''}
    <div id="ps-body" class="ps-body"></div>`);
  psDraw(o.page ? mode : 'qr');
}
function psDraw(mode) {
  const o = S.share, b = $('#ps-body'); if (!b) return;
  if (mode === 'qr') {
    const devs = !o.fixed && S.cur && S.cur.key === o.key ? (S.cur.devices || []) : [];
    if (devs.length && !devs.some(d => d.id === o.dev)) o.dev = devs[0].id;
    b.innerHTML = `
      ${devs.length > 1 ? `<div class="fchips ps-devs">${devs.map(d => `<button class="${d.id === o.dev ? 'on' : ''}" data-act="ps-dev" data-id="${d.id}">${esc(d.name)}</button>`).join('')}</div>` : ''}
      <div class="qr ps-qr load"><span class="ps-spin"></span></div>`;
    psQr();
    return;
  }
  const can = !!navigator.share;
  b.innerHTML = `
    <div class="reqs" style="margin-top:14px">${cpField('Ссылка', esc(o.page), o.page, 'link')}</div>
    ${can ? `<div class="cta-wrap"><button class="pill" data-act="p-share-go">${ic('send', 's')}Поделиться</button></div>` : ''}
    ${o.pin ? `` : ''}`;
}
/* Файл туннелирования человеку без Telegram: админ отправляет его через любой мессенджер или пересылает тому,
   кто передаст. Файл подгружается сразу при открытии шторки — «Отправить в…» должно сработать в момент нажатия. */
/* сообщение человеку: ссылка + шаги импорта (подписи — как в русской AmneziaVPN) */
const splitMsg = sp => `Список сайтов для AmneziaVPN — чтобы банки, Госуслуги и маркетплейсы работали, не выключая VPN.

1. Нажмите на ссылку — файл скачается в «Загрузки»:
${sp.url}

2. В AmneziaVPN выключите VPN.
3. Настройки → Соединение → «Раздельное туннелирование сайтов»: включите переключатель и выберите «Адреса из списка не должны открываться через VPN».
4. Нажмите три точки вверху → «Заменить список с сайтами» → «Загрузки» → файл ${sp.name}.
5. Включите VPN.`;
async function uSplit() {
  const nm = S.cur.name || 'человек';
  S.sp = { key: S.cur.key, file: null };
  const sp = S.sp, share = !!navigator.share;
  sheet(`<h2>Файл раздельного туннелирования</h2>
    
    <div class="filecard sp-card"><div class="fc-head"><span class="fc-ic">${ic('split')}</span>
      <div class="fc-t"><b id="sp-name">Список сайтов</b><span id="sp-sub">готовим файл…</span></div></div>
      ${share ? `<button class="pill" data-act="sp-share" id="sp-share" disabled>${ic('send', 's')}Отправить ссылку в…</button>` : ''}
      <div class="ictiles">${share ? `<button class="ict" data-act="sp-file" id="sp-file" disabled>${ic('split')}<span>Файлом</span></button>` : ''}
        <button class="ict" data-act="sp-dl" id="sp-dl" disabled>${ic('download')}<span>Скачать</span></button>
        <button class="ict" data-act="sp-copy" id="sp-copy" disabled aria-label="Скопировать сообщение со ссылкой">${ic('copy')}<span>Текст</span></button>
        <button class="ict" data-act="sp-chat" aria-label="Прислать файл мне в чат">${ic('send')}<span>Мне в чат</span></button></div></div>
    `);
  try {
    const d = await api(`/api/admin/user/${encodeURIComponent(sp.key)}/split`, { method: 'POST' });
    if (S.sp !== sp) return;
    Object.assign(sp, d);
    const n = $('#sp-name'); if (!n) return;
    n.textContent = d.name; $('#sp-sub').textContent = d.updated ? 'обновлён ' + dShort(d.updated * 1000) : 'список сайтов для AmneziaVPN';
    ['#sp-dl', '#sp-copy', '#sp-share'].forEach(q => { const b = $(q); if (b) b.disabled = false; });
    if (share) {   // сам файл — для «Отправить в…»; где файлом поделиться нельзя, поделимся ссылкой на него
      try {
        const r = await fetch(SRV(new URL(d.url).pathname), { cache: 'no-store' });
        if (r.ok) { const f = new File([await r.blob()], d.name, { type: 'application/json' }); if (!navigator.canShare || navigator.canShare({ files: [f] })) sp.file = f; }
      } catch (e) { /* поделимся ссылкой */ }
      const b = $('#sp-file'); if (b && S.sp === sp) { b.disabled = !sp.file; if (!sp.file) b.remove(); }
    }
  } catch (e) { if (S.sp === sp) { const t = $('#sp-sub'); if (t) t.textContent = e.message; } }
}
async function psQr() {
  const o = S.share, k = o.key + ':' + (o.dev || 0);
  S.qrc = S.qrc || {};
  let d = S.qrc[k];
  if (!d) {
    try { d = await api(`/api/admin/user/${encodeURIComponent(o.key)}/qr`, { body: o.dev ? { device: o.dev } : {} }); S.qrc[k] = d; }
    catch (e) { const box = $('.ps-qr'); if (box && S.share === o) box.outerHTML = `<div class="note">${esc(e.message)}</div>`; return; }
  }
  const box = $('.ps-qr');
  if (!box || S.share !== o || o.key + ':' + (o.dev || 0) !== k) return;   // шторку закрыли или выбрали другое устройство
  box.classList.remove('load');
  box.innerHTML = `<img src="${d.qr}" alt="QR-код ключа для AmneziaVPN">`;
  haptic();
}

function pgUser(key) {
  return async el => {
    el.innerHTML = `<div class="skel" style="height:240px"></div><div class="skel"></div>`;
    let d; try { d = await api('/api/admin/user/' + encodeURIComponent(key)); } catch (e) { return fail(e); }
    const u = d.user, unlim = u.active && !u.exp, g = tone({ has_key: u.has_key, active: u.active, days_left: u.days_left, unlim });
    S.cur = u;
    el.innerHTML = `<h1 class="large">${esc(u.name || 'Без имени')}</h1><p class="sub">${u.username ? '@' + esc(u.username) : (u.manual ? (u.own ? 'свой человек · без Telegram' : 'без Telegram') : u.tg_id ? 'Telegram ID ' + u.tg_id : 'не привязан к Telegram')}</p>
      ${u.has_key ? `<div class="hero" style="--glow:${g};height:280px"><span class="halo h2"></span><span class="halo h1"></span>${ring(unlim ? null : u.days_left, u.total_days, true, g)}</div>
        <div class="status"><b>${unlim ? (u.own ? 'Свой человек' : 'Активна') : u.active ? 'Активна' : (u.enabled ? 'Срок истёк' : 'Выключена')}</b><span>${u.exp ? 'до ' + dLong(u.exp) : 'без срока'}</span></div>` : `<div class="empty">${ic('key')}<b>Ключа ещё нет</b>Человек запустил бота, но доступ не оплачивал</div>`}
      ${remindCard(u)}${linkBlock(u)}
      ${u.has_key && !u.manual ? `<div class="group" style="margin-top:12px">${row(['send', 'acc'], 'Без Telegram', 'ссылки для Max, WhatsApp, SMS', '', 'u-notg')}</div>` : ''}
      ${u.own ? `<div class="cta-wrap btn-row"><button class="pill" data-act="u-sendkey">${ic('send', 's')}Ключ мне в чат</button><button class="pill dark" data-act="own-dev">${ic('plus', 's')}Устройство</button></div>
        `
      : !u.has_key && u.tg_id && !u.is_admin ? `<div class="cta-wrap"><button class="pill" data-act="u-grant">${ic('key', 's')}Выдать доступ</button></div>
        `
      : `<div class="cta-wrap btn-row"><button class="pill" data-act="u-bonus">${ic('gift', 's')}Бонус</button><button class="pill dark" data-act="u-extend">${ic('plus', 's')}Продлить</button></div>`}
      ${u.own && !d.totals.paid ? '<!--' : ''}<div class="cap">Итоги</div>
      <div class="grid2"><div class="tile"><span class="k">Оплачено</span><span class="v num">${rubR('u-paid', d.totals.paid, true)}</span></div>
        <div class="tile"><span class="k">Бонусных дней</span><span class="v num">${roll('u-bon', d.totals.bonus_days, true)}</span></div></div>${u.own && !d.totals.paid ? '-->' : ''}
      ${u.has_key ? `<div class="cap">Параметры</div><div class="group">
        ${row('phone', 'Устройств', '', `<span class="num">${u.devices.length} из ${u.max_devices}</span>`, 'u-max')}
        ${row('clock', 'Действует до', '', u.exp ? dTime(u.exp) : 'без срока')}
        ${u.used === false ? row(['bolt', 'warn'], 'Ещё не подключался', '', '<span class="badge warn">0 Б</span>') : row('bolt', 'Трафик', '', bytes(u.traffic))}
        ${splitRowU(u)}
        ${row('globe', 'Адрес в сети', '', esc(u.ip || '—'))}
        ${row('info', 'Ключ создан', '', u.created ? dShort(u.created) : '—')}
        ${row('wallet', 'Платежей', '', d.totals.payments)}
        ${u.gift_from ? row(['gift', 'acc'], 'Подарок от ' + esc(u.gift_from), '') : ''}
        ${u.friends && u.friends.length ? row('users', 'Подарил неделю друзьям', `с подпиской: ${u.friends.filter(f => f.paid && f.active).length} · всего: ${u.friends.length}`, `<span class="num">${u.friends.length}</span>`) : ''}
        <button class="row" data-act="u-toggle"><span class="ic${u.enabled ? '' : ' dng'}">${ic('power')}</span><span class="tx"><b>${u.enabled ? 'Доступ включён' : 'Доступ выключен'}</b>${!u.enabled && u.off_at ? `<small>с ${dTime(u.off_at * 1000)}</small>` : ''}</span><span class="switch ${u.enabled ? 'on' : ''}"></span></button>
        ${row('qr', 'Показать QR-код', '', '', 'u-qr')}
        ${S.me.split && S.me.split.has_file ? row('split', 'Файл раздельного туннелирования', '', '', 'u-split') : ''}
        ${row('send', 'Прислать ключ мне в чат', '', '', 'u-sendkey')}</div>` : ''}
      ${u.is_admin ? '' : `<div class="cap">${u.manual ? 'Человек' : 'Свой человек'}</div><div class="group">${u.manual
        ? row('edit', 'Изменить имя', '', '', 'own-rename')
          + (u.own ? row('clock', 'Поставить срок', '', '', 'own-off') : row('gift', 'Сделать бессрочным', '', '', 'own-on'))
          + row(['trash', 'dng'], 'Отозвать доступ', '', '', 'own-del')
        : u.own ? row('clock', 'Вернуть обычную подписку', '', '', 'own-off')
        : u.tg_id && u.has_key ? row('gift', 'Сделать доступ бессрочным', '', '', 'own-on') : ''}
        ${u.tg_id > 1 || u.app ? `<button class="row" data-act="u-test"><span class="ic">${ic('eye')}</span><span class="tx"><b>Тестовая группа</b></span><span class="switch ${u.test ? 'on' : ''}"></span></button>` : ''}</div>`}
      ${u.devices && u.devices.length ? `<div class="cap">Устройства и трафик</div><div class="group">${u.devices.map(x => row('phone', esc(x.name), esc(x.email) + ' · с ' + dShort(x.created * 1000), `<span class="num">${bytes(x.traffic)}</span>`, 'u-dev', `data-id="${x.id}"`)).join('')}</div>` : ''}
      ${blockSection(u)}
      <div class="cap">История</div>${d.events.length ? `<div class="group">${evRows(d.events)}</div>` : `<div class="note">Событий пока нет.</div>`}`;
    animateRings(el);
  };
}
let stepDays = 3;
function daysSheet(kind) {
  stepDays = kind === 'bonus' ? 3 : 30; const u = S.cur;
  const quick = kind === 'bonus' ? [1, 3, 7, 14, 30] : [...new Set(S.me.tariffs.map(t => t.days))].sort((a, b) => a - b);
  sheet(`<h2>${kind === 'bonus' ? 'Начислить бонус' : 'Продлить вручную'}</h2><p class="sub">${esc(u.name || u.email)}</p>
    <div class="stepper"><button data-act="st" data-d="-1" aria-label="Меньше">${ic('minus')}</button><b class="num"><span id="st-v">${stepDays}</span><small>дн.</small></b><button data-act="st" data-d="1" aria-label="Больше">${ic('plus')}</button></div>
    <div class="chips">${quick.map(q => `<button class="chip plain" data-act="st-set" data-v="${q}">${q}</button>`).join('')}</div>
    <label class="f">${kind === 'bonus' ? 'Причина — человек увидит её в сообщении' : 'Комментарий (например, «оплатил наличными»)'}</label>
    <input class="field" id="st-reason" placeholder="${kind === 'bonus' ? 'За приглашённого друга' : 'Необязательно'}">
    <div class="cta-wrap"><button class="pill" data-act="st-go" data-kind="${kind}">${kind === 'bonus' ? 'Начислить' : 'Продлить'}</button></div>`);
}

/* ---------------- админ: инструкции ---------------- */
function pgGuides(el) {
  el.innerHTML = `<h1 class="large">Инструкции</h1><div class="cap">Анимированные · AmneziaVPN</div><div class="group">${['am-key', 'am-split', 'am-file', 'am-qr'].map(k => row(['play', 'acc'], AMG[k].title, `${AMG[k].steps.length} ${plural(AMG[k].steps.length, 'шаг', 'шага', 'шагов')} · видна всем`, '', 'guide', `data-slug="${k}" data-preview="1"`)).join('')}</div><div class="cap">Свои</div><div id="glist"><div class="skel"></div></div>
    <div class="cta-wrap"><button class="pill" data-act="gd-new">${ic('plus', 's')}Новая инструкция</button></div>`;
  reloadMe().then(() => {
    $('#glist', el).innerHTML = `<div class="group">${S.me.guides.filter(g => !AM_OLD[g.slug]).map(g => `<button class="row" data-act="gd-open" data-slug="${g.slug}">
      <span class="ic ${g.steps ? 'acc' : ''}">${ic('book')}</span><span class="tx"><b>${esc(g.title)}</b><small>${g.steps} ${plural(g.steps, 'шаг', 'шага', 'шагов')} · ${g.public ? 'видна всем на главной' : 'только по отправке'}</small></span>
      <span class="chev">${ic('chev', 's')}</span></button>`).join('')}</div>`;
  }).catch(fail);
}
const pgGuide = slug => el => {
  S.guideSlug = slug;
  el.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
  api('/api/guide/' + slug).then(d => {
    S.gsteps = d.steps; S.gmeta = d;
    el.innerHTML = `<h1 class="large">${esc(d.title)}</h1>
      <div id="gsteps"></div>
      <div class="cta-wrap btn-row"><button class="pill" data-act="gd-add">${ic('plus', 's')}Шаг</button><button class="pill dark" data-act="guide" data-slug="${slug}" data-preview="1">${ic('eye', 's')}Как у человека</button></div>
      <div class="cap">Инструкция</div><div class="group">
        <button class="row" data-act="gd-public"><span class="ic">${ic('home')}</span><span class="tx"><b>Показывать всем</b></span><span class="switch ${d.public ? 'on' : ''}"></span></button>
        ${row('edit', 'Переименовать', '', '', 'gd-rename')}
        ${d.builtin ? '' : row(['trash', 'dng'], 'Удалить инструкцию', '', '', 'gd-delete')}</div>`;
    drawSteps();
  }).catch(fail);
};
function drawSteps() {
  const box = $('#gsteps'); if (!box) return; const st = S.gsteps || [];
  box.innerHTML = st.length ? `<div class="group">${st.map((s, i) => `<div class="stepitem">
    ${s.image ? `<img class="th" src="${SRV('/media/' + esc(s.image))}" alt="">` : `<span class="th">${ic('image')}</span>`}
    <button class="tx" data-act="gd-edit" data-id="${s.id}" style="text-align:left"><b>${i + 1}. ${esc(s.title || 'Без заголовка')}</b><small>${esc(s.text || 'нет текста')}</small>
      ${s.audio ? `<span class="badge mute" style="margin-top:4px">${ic('mic', 'xs')}&nbsp;аудио</span>` : ''}</button>
    <span class="ops"><button data-act="gd-op" data-id="${s.id}" data-op="up" aria-label="Выше">${ic('up', 'xs')}</button><button data-act="gd-op" data-id="${s.id}" data-op="down" aria-label="Ниже">${ic('dn', 'xs')}</button></span>
  </div>`).join('')}</div>` : `<div class="empty">${ic('book')}<b>Шагов пока нет</b>Добавьте первый шаг — человек будет листать их по одному</div>`;
}
const ED = { image: null, audio: null, rmImage: false, rmAudio: false, rec: null, chunks: [], t0: 0, timer: null };
function stepEditor(id) {
  const s = id ? S.gsteps.find(x => x.id === id) : { title: '', text: '', image: '', audio: '' };
  Object.assign(ED, { image: null, audio: null, rmImage: false, rmAudio: false, id: id || 0 });
  const canRec = !!(navigator.mediaDevices && window.MediaRecorder);
  sheet(`<h2>${id ? 'Шаг' : 'Новый шаг'}</h2>
    <label class="f">Главная строка (яркая)</label><input class="field" id="ed-title" value="${esc(s.title)}" placeholder="Нажмите «Импорт»">
    <label class="f">Пояснение (серым над главной строкой)</label><textarea class="field" id="ed-text" placeholder="Откройте настройки и выберите…">${esc(s.text)}</textarea>
    <label class="f">Скриншот</label>
    <button class="drop ${s.image ? 'has' : ''}" data-act="ed-img" id="ed-img">${s.image ? `<img src="${SRV('/media/' + esc(s.image))}" alt=""><span>Заменить скриншот</span>` : ic('image') + '<span>Выбрать скриншот</span>'}</button>
    <input type="file" id="ed-img-in" accept="image/*" hidden>
    ${s.image ? `<button class="pill-s" style="margin-top:8px" data-act="ed-rm" data-k="image">Убрать скриншот</button>` : ''}
    <label class="f">Аудио-пояснение</label>
    <div id="ed-aud">${s.audio ? `<audio controls src="${SRV('/media/' + esc(s.audio))}" style="width:100%"></audio>` : ''}</div>
    <div class="btn-row" style="margin-top:8px">${canRec ? `<button class="pill dark sm" data-act="ed-rec" id="ed-rec">${ic('mic', 's')}Записать</button>` : ''}
      <button class="pill dark sm" data-act="ed-aud-pick">${ic('upload', 's')}Файл</button></div>
    <input type="file" id="ed-aud-in" accept="audio/*,.m4a,.mp3,.ogg,.wav" hidden>
    ${s.audio ? `<button class="pill-s" style="margin-top:8px" data-act="ed-rm" data-k="audio">Убрать аудио</button>` : ''}
    <div class="cta-wrap btn-row"><button class="pill dark" data-act="ed-preview">${ic('eye', 's')}Как у человека</button><button class="pill" data-act="ed-save">Сохранить</button></div>
    ${id ? `<button class="pill danger sm" style="margin-top:10px" data-act="gd-op" data-id="${id}" data-op="delete">${ic('trash', 's')}Удалить шаг</button>` : ''}`);
  $('#ed-img-in').onchange = e => { ED.image = e.target.files[0] || null; if (ED.image) { ED.rmImage = false; const d = $('#ed-img'); d.classList.add('has'); d.innerHTML = `<img src="${URL.createObjectURL(ED.image)}" alt=""><span>Скриншот выбран</span>`; } };
  $('#ed-aud-in').onchange = e => { const f = e.target.files[0]; if (f) setAudio(f); };
}
function edPreview() { /* показать несохранённый шаг так, как его увидит человек — на его месте в инструкции */
  const cur = ED.id ? S.gsteps.find(x => x.id === ED.id) : null;
  const draft = { title: $('#ed-title').value.trim(), text: $('#ed-text').value.trim(),
    image: ED.rmImage ? '' : (cur ? cur.image : ''), audio: ED.rmAudio ? '' : (cur ? cur.audio : ''),
    imageUrl: ED.image ? URL.createObjectURL(ED.image) : '', audioUrl: ED.audio ? URL.createObjectURL(ED.audio) : '' };
  const steps = S.gsteps.slice(); let i = steps.findIndex(x => x.id === ED.id);
  if (i < 0) { steps.push(draft); i = steps.length - 1; } else steps[i] = draft;
  guideOpen(S.guideSlug, true, { steps, i, title: S.gmeta ? S.gmeta.title : '' });
}
function setAudio(file) { ED.audio = file; ED.rmAudio = false; $('#ed-aud').innerHTML = `<audio controls src="${URL.createObjectURL(file)}" style="width:100%"></audio>`; }
async function recToggle(btn) {
  if (ED.rec) { ED.rec.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m)) || '';
    ED.chunks = []; ED.rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    ED.rec.ondataavailable = e => e.data.size && ED.chunks.push(e.data);
    ED.rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(ED.timer);
      const type = ED.rec.mimeType || mime || 'audio/webm'; ED.rec = null;
      const ext = type.includes('mp4') ? '.m4a' : type.includes('ogg') ? '.ogg' : '.webm';
      setAudio(new File(ED.chunks, 'rec' + ext, { type })); btn.innerHTML = ic('mic', 's') + 'Записать заново'; haptic('ok');
    };
    ED.rec.start(); ED.t0 = Date.now(); haptic('medium');
    const tick = () => { const s = Math.floor((Date.now() - ED.t0) / 1000); btn.innerHTML = `<span class="rec"><i></i>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · стоп</span>`; };
    tick(); ED.timer = setInterval(tick, 500);
  } catch (e) { fail(new Error('Нет доступа к микрофону — загрузите аудио файлом')); }
}
async function stepSave(btn) {
  await busy(btn, async () => {
    if (ED.rec) ED.rec.stop();
    const fd = new FormData(); if (ED.id) fd.append('id', ED.id);
    fd.append('title', $('#ed-title').value); fd.append('text', $('#ed-text').value);
    if (ED.image) fd.append('image', ED.image); else if (ED.rmImage) fd.append('remove_image', '1');
    if (ED.audio) fd.append('audio', ED.audio); else if (ED.rmAudio) fd.append('remove_audio', '1');
    const d = await api(`/api/admin/guide/${S.guideSlug}/step`, { body: fd });
    S.gsteps = d.steps; drawSteps(); sheetClose(); haptic('ok'); toast('Сохранено', 'check'); reloadMe();
  });
}

/* ---------------- админ: файл туннелирования ---------------- */
let splitNotify = true;
function pgSplit(el) {
  const draw = (sp, bl) => {
    el.innerHTML = `<h1 class="large">Туннелирование</h1>
      <div class="group">${sp.has_file ? row(['file', 'acc'], esc(sp.name), (sp.ver ? `Версия ${sp.ver} · загружен ` : 'Загружен ') + dTime(sp.updated * 1000), `<span class="badge">${sp.ver ? 'v' + sp.ver : 'актуальный'}</span>`)
        : row('file', 'Файл не загружен', '', '')}</div>
      <div id="aud-box">${audSeg()}</div>
      <div class="cap">Новый файл</div>
      <div class="group"><button class="row" data-act="sp-notify"><span class="ic">${ic('mega')}</span><span class="tx"><b>Оповестить о новом файле</b></span><span class="switch ${splitNotify ? 'on' : ''}" id="sp-sw"></span></button></div>
      <div class="cta-wrap"><button class="pill" data-act="sp-pick">${ic('upload', 's')}${sp.has_file ? 'Загрузить новую версию' : 'Загрузить файл'}</button></div>
      <input type="file" id="sp-in" hidden>
      ${sp.has_file ? `<button class="pill danger sm" style="margin-top:10px" data-act="sp-del">${ic('trash', 's')}Удалить файл</button>` : ''}
      <div class="cap">Защита адреса сервера</div>
      <div class="group"><button class="row" data-act="bl-toggle" data-on="${bl && bl.on ? 0 : 1}"><span class="ic ${bl && bl.on ? 'acc' : ''}">${ic('shield')}</span><span class="tx"><b>Сайты из списка</b><small class="wrap">${bl && bl.on && bl.stats ? `Включено: ${bl.stats.domains} сайтов по имени, ${bl.stats.ips} адресов. Общих сетей пропущено: ${bl.stats.shared}` : 'Выключено'}</small></span><span class="switch ${bl && bl.on ? 'on' : ''}"></span></button>${bl && bl.on ? `<button class="row" data-act="bl-ru" data-on="${bl.ru ? 0 : 1}"><span class="ic ${bl.ru ? 'acc' : ''}">${ic('lock')}</span><span class="tx"><b>Все российские</b><small class="wrap">${bl.ru ? 'Через VPN не проходят' : 'Выключено'}</small></span><span class="switch ${bl.ru ? 'on' : ''}"></span></button>` : ''}</div>
      ${bl && bl.on && bl.ru && bl.extra && bl.extra.length ? `<div class="cap">Стучались через VPN</div>
      <div class="group">${bl.extra.slice(0, 25).map(g => `<div class="row"><span class="ic">${ic(g.ip ? 'server' : 'globe')}</span><span class="tx"><b>${esc(g.ip && g.name.includes(' - ') ? g.name.split(' - ').slice(1).join(' - ') : g.name)}</b><small>${g.hits} ${plural(g.hits, 'раз', 'раза', 'раз')}${g.ip && g.hosts > 1 ? ` · ${g.hosts} адр.` : ''} · ${ago(g.last * 1000)}</small></span></div>`).join('')}</div>` : ''}
      `;
    $('#sp-in', el).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('notify', splitNotify ? '1' : '0'); fd.append('file', f);
      toast('Загружаю…');
      try { const r = await api('/api/admin/split', { body: fd }); haptic('ok'); toast(`Загружена версия ${r.ver}` + (splitNotify ? `, оповещено: ${r.notified}` : ''), 'check'); await reloadMe(); pgSplit(el); } catch (err) { fail(err); }
    };
  };
  Promise.all([api('/api/admin/settings'), api('/api/admin/block').catch(() => null), api('/api/admin/audience').catch(() => null)]).then(([d, bl, au]) => { if (au) S.aud = au; draw(d.split, bl); }).catch(fail);
}

/* ---------------- админ: рассылка ---------------- */
let newsDays = 0, newsFile = null;
/* Рассылка сверху вниз, как форма: кому → текст → подарок → как увидят → отправить. Ничего не висит поверх и не перекрывает. */
function edToHtml(root) { /* содержимое поля -> HTML, который понимает Telegram */
  const TAG = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', CODE: 'code' };
  const walk = n => {
    if (n.nodeType === 3) return esc(n.nodeValue).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/ /g, ' ');
    if (n.nodeType !== 1) return '';
    if (n.tagName === 'BR') return '\n';
    let inner = [...n.childNodes].map(walk).join('');
    if (n.tagName === 'DIV' || n.tagName === 'P') return (n.previousSibling ? '\n' : '') + inner.replace(/\n$/, '');
    if (n.classList.contains('spoiler')) return inner ? `<tg-spoiler>${inner}</tg-spoiler>` : '';
    if (n.tagName === 'A') return `<a href="${esc(n.getAttribute('href') || '')}">${inner}</a>`;
    const t = TAG[n.tagName]; return t && inner ? `<${t}>${inner}</${t}>` : inner;
  };
  return [...root.childNodes].map(walk).join('').replace(/\n{3,}/g, '\n\n').trim();
}
const FMT = [['bold', '<b>Ж</b>', 'Жирный'], ['italic', '<i>К</i>', 'Курсив'], ['underline', '<u>Ч</u>', 'Подчёркнутый'], ['strikeThrough', '<s>З</s>', 'Зачёркнутый'],
  ['mono', '<code>&lt;/&gt;</code>', 'Моноширинный'], ['spoiler', '<span class="spoiler on">скрытый</span>', 'Скрытый'], ['link', 'ссылка', 'Ссылка'], ['clear', 'сброс', 'Убрать формат']];
const newsMax = () => newsFile ? 1024 : 4096;   // Telegram: подпись к фото или файлу — до 1024 символов, обычное сообщение — до 4096
function newsPreview() {
  const box = $('#nw-prev'), ed = $('#nw-ed'); if (!box || !ed) return;
  const html = edToHtml(ed), img = newsFile && newsFile.type.startsWith('image/'), len = ed.innerText.trim().length;
  if (newsFile && !newsFile._u) newsFile._u = URL.createObjectURL(newsFile);
  const go = $('#nw-go'); if (go) go.disabled = (!html && !newsFile) || len > newsMax();
  const c = $('#nw-cnt'); if (c) { c.textContent = len > newsMax() * .7 ? `${len} / ${newsMax()}` : ''; c.classList.toggle('over', len > newsMax()); }
  box.innerHTML = `<div class="tg-post${html || newsFile ? '' : ' ghost'}">
      ${img ? `<img src="${newsFile._u}" alt="">` : ''}
      ${newsFile && !img ? `<div class="tg-file">${ic('file')}<span>${esc(newsFile.name)}</span></div>` : ''}
      <div class="tg-text">${html ? html.replace(/<tg-spoiler>/g, '<span class="spoiler">').replace(/<\/tg-spoiler>/g, '</span>') : '<span class="ph">Здесь появится ваш текст</span>'}${newsDays ? `<br><br><b>Вам начислено +${newsDays} дн.</b>` : ''}<br><br>Ваша подписка: осталось 30 дн. (до …).<span class="tg-time">сейчас</span></div>
      <div class="tg-btn">Открыть приложение</div></div>`;
}
/* «Кому»: все клиенты или тестовая группа. Одна настройка на сервере — её слушают рассылка, оповещение о новом списке и напоминание про банки. */
function audSeg() {
  const a = S.aud || { mode: 'all', test_count: 0 };
  return `<div class="cap">Кому</div><div class="seg" id="aud">${[['all', 'Все клиенты'], ['test', `Тестовая группа · ${a.test_count}`]].map(([k, t]) => `<button class="${a.mode === k ? 'on' : ''}${k === 'test' ? ' tst' : ''}" data-act="aud" data-k="${k}">${t}</button>`).join('')}</div>`;
}
async function audLoad(el) { try { S.aud = await api('/api/admin/audience'); const b = $('#aud-box', el); if (b) b.innerHTML = audSeg(); } catch (e) { /* нет */ } }
async function newsCount() { /* сколько человек получат — на кнопке отправки */
  try { const r = await api('/api/admin/broadcast', { body: { mode: 'preview', html: '' } }); S.nwN = r.recipients; } catch (e) { S.nwN = null; }
  const t = $('#nw-go-t'); if (t) t.textContent = S.nwN == null ? 'Разослать' : `Разослать ${S.nwN} ${plural(S.nwN, 'человеку', 'людям', 'людям')}`;
}
function newsGift() {
  const i = $('#nw-gi'), s = $('#nw-gs'); if (!i) return;
  i.classList.toggle('acc', !!newsDays);
  s.textContent = newsDays ? `+${newsDays} ${plural(newsDays, 'день', 'дня', 'дней')} каждому` : '';
}
function pgNews(el) {
  newsFile = null;
  el.innerHTML = `<h1 class="large">Рассылка</h1>
    <div id="aud-box">${audSeg()}</div>
    <div class="cap">Сообщение</div>
    <div class="nw-card">
      <div class="fmt">${FMT.map(f => `<button data-act="nw-fmt" data-k="${f[0]}" aria-label="${f[2]}">${f[1]}</button>`).join('')}</div>
      <div class="field rich" id="nw-ed" contenteditable="true" role="textbox" aria-multiline="true" data-ph="Например: обновили список сайтов для банков — скачайте его в приложении"></div>
      <div class="att-prev" id="nw-att" hidden></div>
      <div class="nw-foot"><button class="nw-attach" data-act="nw-file">${ic('clip', 's')}Фото или файл</button><span class="nw-cnt num" id="nw-cnt"></span></div>
    </div>
    <div class="cap">Подарок</div>
    <div class="group"><div class="row"><span class="ic ${newsDays ? 'acc' : ''}" id="nw-gi">${ic('gift')}</span><span class="tx"><b>Бонусные дни</b><small class="wrap" id="nw-gs"></small></span>
      <span class="step"><button data-act="nw" data-d="-1" aria-label="Меньше">${ic('minus', 'xs')}</button><b class="num" id="nw-v">${newsDays}</b><button data-act="nw" data-d="1" aria-label="Больше">${ic('plus', 'xs')}</button></span></div></div>
    <div class="cap">Так увидят в чате бота</div>
    <div class="nw-tg"><div id="nw-prev"></div></div>
    <div class="nw-acts"><button class="pill" id="nw-go" data-act="nw-send" disabled>${ic('send', 's')}<span id="nw-go-t">Разослать</span></button>
      <button class="pill dark" data-act="nw-test">${ic('eye', 's')}Сначала пробное мне</button></div>
    <input type="file" id="nw-in" hidden>`;
  const ed = $('#nw-ed', el);
  ed.addEventListener('input', newsPreview);
  ed.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
  /* кнопки формата не должны забирать выделение у поля */
  el.querySelectorAll('.fmt button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
  $('#nw-in', el).onchange = e => { const f = e.target.files[0]; if (!f) return; if (f.size > 24 * 1024 * 1024) return fail(new Error('Файл больше 24 МБ'));
    newsFile = f; const p = $('#nw-att'); p.hidden = false;
    p.innerHTML = `${f.type.startsWith('image/') ? `<img src="${URL.createObjectURL(f)}" alt="">` : ic('file')}<span>${esc(f.name)}</span><button class="round rm" data-act="nw-file-rm" aria-label="Убрать">${ic('x', 'xs')}</button>`;
    newsPreview(); haptic(); };
  newsGift(); newsPreview(); audLoad(el); newsCount();
}
function wrapSel(make) { /* обернуть выделение своим элементом (моно, скрытый) */
  const sel = window.getSelection(); if (!sel.rangeCount) return; const r = sel.getRangeAt(0);
  if (!$('#nw-ed').contains(r.commonAncestorContainer)) return;
  const node = make(); if (r.collapsed) node.textContent = 'текст'; else node.appendChild(r.extractContents());
  r.insertNode(node); const nr = document.createRange(); nr.selectNodeContents(node); sel.removeAllRanges(); sel.addRange(nr);
}
function newsFmt(k) {
  const ed = $('#nw-ed'); ed.focus(); haptic();
  if (k === 'mono') wrapSel(() => document.createElement('code'));
  else if (k === 'spoiler') wrapSel(() => { const s = document.createElement('span'); s.className = 'spoiler on'; return s; });
  else if (k === 'clear') { document.execCommand('removeFormat'); document.execCommand('unlink');
    ed.querySelectorAll('code, .spoiler').forEach(n => { const sel = window.getSelection(); if (sel.rangeCount && sel.containsNode(n, true)) n.replaceWith(...n.childNodes); }); }
  else if (k === 'link') { const sel = window.getSelection(); S.nwRange = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    return sheet(`<h2>Ссылка</h2><input class="field" id="nw-url" inputmode="url" placeholder="https://" value="https://">
      <div class="cta-wrap"><button class="pill" data-act="nw-link-go">Вставить</button></div>`); }
  else document.execCommand(k);
  newsPreview();
}
function newsBody(mode) { const fd = new FormData(); fd.append('html', edToHtml($('#nw-ed'))); fd.append('days', newsDays); fd.append('mode', mode); if (newsFile) fd.append('file', newsFile); return fd; }

/* ---------------- админ: новый сервер и переезд ---------------- */
let migTimer = 0;
function pgServer(el) {
  clearTimeout(migTimer);
  const dtLocal = ts => { const d = new Date(ts * 1000 - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  const draw = m => {
    S.mig = m; const st = m.state, busyNow = st === 'preparing' || st === 'switching';
    const head = `<h1 class="large">Переезд</h1><p class="sub">Сейчас работает сервер ${esc(m.current_ip || '—')}${m.server_paid ? ', оплачен до ' + dLong(m.server_paid.until) : ''}</p>`;
    const logBox = m.log ? `<div class="cap">Журнал</div><pre class="log">${esc(m.log.trim())}</pre>` : '';
    const errBox = m.error ? `<div class="note" style="border-color:rgba(255,77,94,.4);color:var(--danger)">${esc(m.error)}</div>` : '';
    const stepsDone = { none: 0, added: 1, access_ok: 2, failed: 2, preparing: 2, ready: 3, switching: 3 }[st];
    const stp = (n, t) => `<div class="mstep ${stepsDone >= n ? 'done' : ''} ${stepsDone === n - 1 ? 'cur' : ''}"><i>${stepsDone >= n ? ic('check', 'xs') : n}</i><span>${t}</span></div>`;
    const stepsBar = `<div class="msteps">${stp(1, 'Адрес')}${stp(2, 'Доступ')}${stp(3, 'Подготовка')}${stp(4, 'Переезд')}</div>`;
    let body = '';
    if (st === 'none') body = `<label class="f">IP нового сервера · чистый Ubuntu или Debian</label><input class="field num" id="mg-ip" inputmode="decimal" placeholder="123.45.67.89">
      <label class="f">Новый сервер оплачен до</label><input type="date" class="field" id="mg-paid">
      <div class="cta-wrap"><button class="pill" data-act="mg-add">Добавить сервер</button></div>`;
    else if (st === 'added') body = `<div class="cap">Шаг 2 · дать программе доступ</div>
      <label class="f">Вставьте в консоль нового сервера (root)</label>
      <div class="cmd-w"><pre class="log cmd">${esc(m.command)}</pre>${cpBtn(m.command, 'команду', 'cmd-cp')}</div>
      ${errBox}<div class="cta-wrap"><button class="pill" data-act="mg-op" data-op="check">Проверить доступ</button></div>`;
    else if (st === 'access_ok' || st === 'failed') body = `<div class="group">${row(['check', 'acc'], 'Доступ есть', esc(m.info || m.ip), '')}</div>${errBox}
      
      <div class="cta-wrap"><button class="pill" data-act="mg-op" data-op="prepare">${st === 'failed' ? 'Повторить подготовку' : 'Подготовить сервер'}</button></div>`;
    else if (busyNow) body = `<div class="group">${row(['clock', 'warn'], st === 'preparing' ? 'Идёт подготовка' : 'Идёт переезд', st === 'switching' ? 'приложение скоро откроется уже с нового сервера' : 'можно закрыть приложение — придёт сообщение в чат', '<span class="spin" style="display:inline-block;border-color:rgba(255,255,255,.2);border-top-color:var(--warn)"></span>')}</div>`;
    else if (st === 'ready') body = `<div class="group">${row(['check', 'acc'], 'Новый сервер готов', 'данные скопированы ' + (m.prepared_at ? dTime(m.prepared_at * 1000) : ''), '')}
        ${row('clock', 'Переезд', m.switch_at ? 'сам, в назначенное время' : 'время не назначено', m.switch_at ? dTime(m.switch_at * 1000) : '—')}</div>${errBox}
      <label class="f">Когда переехать автоматически</label>
      <input type="datetime-local" class="field" id="mg-at" value="${dtLocal(m.switch_at || (m.server_paid ? m.server_paid.until / 1000 - 86400 * 1.8 : Date.now() / 1000 + 86400))}">
      <div class="btn-row" style="margin-top:10px"><button class="pill sm" data-act="mg-schedule">Назначить</button>${m.switch_at ? `<button class="pill dark sm" data-act="mg-unschedule">Снять время</button>` : ''}</div>
      
      <div class="cta-wrap btn-row"><button class="pill dark" data-act="mg-op" data-op="prepare">Обновить данные</button><button class="pill" data-act="mg-switch">Переехать сейчас</button></div>`;
    el.innerHTML = head + stepsBar + (st !== 'none' ? `<div class="group" style="margin-bottom:12px">${row('server', 'Новый сервер', m.paid_until ? 'оплачен до ' + dLong(new Date(m.paid_until + 'T12:00').getTime()) : '', `<span class="num">${esc(m.ip)}</span>`)}</div>` : '') + body + logBox
      + (st !== 'none' && !busyNow ? `<button class="pill danger sm" style="margin-top:14px" data-act="mg-cancel">Забыть этот сервер</button>` : '');
    const lg = $('.log:not(.cmd)', el); if (lg) lg.scrollTop = lg.scrollHeight;
    if (busyNow) migTimer = setTimeout(() => el.isConnected && api('/api/admin/migrate').then(draw).catch(() => { migTimer = setTimeout(() => location.reload(), 8000); }), 4000);
  };
  el._draw = draw;
  el.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
  api('/api/admin/migrate').then(draw).catch(fail);
}
const migOp = (el, body) => busy(el, async () => { const m = await api('/api/admin/migrate', { body }); haptic('ok'); const t = S.stack[S.stack.length - 1]; t && t.el.querySelector('.pg')._draw(m); });

/* ---------------- админ: настройки ---------------- */
function pgSettings(el) {
  el.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
  api('/api/admin/settings').then(d => {
    S.set = d;
    el.innerHTML = `<h1 class="large">Настройки</h1>
      <label class="f">Название сервера (его видят в приложении и в AmneziaVPN)</label><input class="field" id="s-name" value="${esc(d.settings.server_name)}">
      <div class="cap">Сервер</div><div class="group">
        ${row('server', 'Определено автоматически', d.server.checked ? 'определено ' + dTime(d.server.checked * 1000) : 'ещё не проверялось', `<span style="display:inline-flex;gap:8px;align-items:center">${flag(d.server.detected)}${esc(countryName({ country: d.server.detected, country_name: d.server.detected }))}</span>`)}
        ${row('globe', 'IP-адрес сервера', d.server.city ? esc(d.server.city) : '', `<span class="num">${esc(d.server.ip || '—')}</span>`)}
        ${row('clock', 'Определить заново', '', '', 's-geo')}</div>
      <label class="f">Страна, которую видят клиенты</label><select class="field" id="s-country"><option value="auto" ${['', 'auto'].includes(d.settings.country.toLowerCase()) ? 'selected' : ''}>Автоматически (по IP сервера)</option>${Object.entries(d.countries).map(([k, v]) => `<option value="${k}" ${k === d.settings.country ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <label class="f">Реквизиты для оплаты</label><textarea class="field" id="s-pay">${esc(d.settings.pay_details)}</textarea>
      <label class="f">Контакт поддержки (необязательно)</label><input class="field" id="s-sup" value="${esc(d.settings.support)}" placeholder="@username">
      <label class="f">Сервер оплачен до (бот напомнит за 7, 3 и 1 день)</label><input type="date" class="field" id="s-paid" value="${esc(d.settings.server_paid_until || '')}">
      <label class="f">Бонус за смену сервера, дней</label><input class="field" id="s-bonus" inputmode="numeric" value="${esc(d.settings.change_bonus)}">
      <div class="cap">Тарифы</div><div id="s-tariffs"></div>
      <button class="pill dark sm" data-act="t-add">${ic('plus', 's')}Добавить тариф</button>
      <div class="cta-wrap"><button class="pill" data-act="s-save">Сохранить</button></div>`;
    S.tEdit = d.tariffs.map(t => Object.assign({}, t)); drawTariffEdit();
  }).catch(fail);
}
function drawTariffEdit() {
  $('#s-tariffs').innerHTML = S.tEdit.map((t, i) => `<div class="group" style="padding:12px;margin-bottom:10px">
    <div style="display:flex;gap:8px;align-items:center"><input class="field" data-ti="${i}" data-k="title" value="${esc(t.title)}" placeholder="Название">
      <button class="round" data-act="t-del" data-i="${i}" aria-label="Удалить тариф" style="flex:none;color:var(--danger)">${ic('trash', 's')}</button></div>
    <div style="display:flex;gap:8px;margin-top:8px"><label style="flex:1"><span class="f" style="display:block;margin:0 4px 4px;font-size:12px;color:var(--dim)">Дней</span><input class="field num" data-ti="${i}" data-k="days" inputmode="numeric" value="${t.days}"></label>
      <label style="flex:1"><span class="f" style="display:block;margin:0 4px 4px;font-size:12px;color:var(--dim)">Устройств</span><input class="field num" data-ti="${i}" data-k="devices" inputmode="numeric" value="${t.devices || 1}"></label>
      <label style="flex:1"><span class="f" style="display:block;margin:0 4px 4px;font-size:12px;color:var(--dim)">Цена, ₽</span><input class="field num" data-ti="${i}" data-k="price" inputmode="numeric" value="${t.price}"></label></div></div>`).join('');
  $('#s-tariffs').querySelectorAll('input').forEach(inp => inp.oninput = () => { const t = S.tEdit[inp.dataset.ti]; t[inp.dataset.k] = inp.dataset.k === 'title' ? inp.value : parseInt(inp.value || '0', 10); });
}

/* ---------------- действия ---------------- */
const A = {
  tab: el => { S.stack.slice().forEach(() => pop()); go(el.dataset.id); },
  pop: () => pop(),
  'sheet-close': () => sheetClose(),
  zoom: el => { $('#zoom img').src = el.dataset.src; $('#zoom').classList.add('open'); },
  'zoom-close': () => $('#zoom').classList.remove('open'),
  copy: el => { copy(el.dataset.text); cpFlash(el); },
  link: el => PF.openLink(el.dataset.url),
  support: () => push(pgSupport),
  'a-tickets': () => push(pgTickets),
  'a-server': () => push(pgServer),
  'a-domain': () => { S.domProv = ''; push(pgDomain); },
  'u-notg': () => notgSheet(),
  'notg-plat': el => { S.notg.plat = el.dataset.p; hapticSel(); notgDraw(); },
  'notg-dev': el => { S.notg.dev = +el.dataset.i; hapticSel(); notgDraw(); },
  'notg-send': () => sendText(notgText()),
  'notg-new': el => busy(el, async () => { S.notg.d.link = await api(S.notg.base + 'notglink', { body: { fresh: true } }); haptic('ok'); notgDraw();
    toast('Новый код — прежняя ссылка больше не работает', 'check'); }),
  'dm-prov': el => { S.domProv = el.dataset.k; hapticSel(); const d = Object.assign({}, S.dom, { domain: ($('#dm-d') || {}).value || '' }); el.closest('.pg')._draw(d); },
  'dm-save': el => domOp(el, { op: 'save', domain: ($('#dm-d') || {}).value || '', provider: S.domProv || 'manual', token: ($('#dm-t') || {}).value || '' }),
  'dm-op': el => domOp(el, { op: el.dataset.op }),
  'dm-notify': () => sheet(`<h2>Новый ключ всем</h2><p class="sub">Последний раз: дальше при смене сервера ключи у клиентов останутся прежними.</p>
    <div class="cta-wrap"><button class="pill" data-act="dm-notify-go">${ic('send', 's')}Разослать</button></div><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'dm-notify-go': el => busy(el, async () => { const d = await api('/api/admin/domain', { body: { op: 'notify' } }); sheetClose(); haptic('ok'); toast(d.msg || 'Рассылка началась', 'check');
    const t = S.stack[S.stack.length - 1]; t && t.el.querySelector('.pg')._draw(d); }),
  'mg-add': el => migOp(el, { op: 'add', ip: $('#mg-ip').value, paid_until: $('#mg-paid').value }),
  'mg-op': el => migOp(el, { op: el.dataset.op }),
  'mg-schedule': el => { const v = $('#mg-at').value; if (!v) return fail(new Error('Выберите дату и время')); migOp(el, { op: 'schedule', at: Math.floor(new Date(v).getTime() / 1000) }); },
  'mg-unschedule': el => migOp(el, { op: 'schedule', at: 0 }),
  'mg-cancel': () => sheet(`<h2>Забыть новый сервер?</h2><p class="sub">На новом сервере ничего не удалится.</p>
    <button class="pill danger" data-act="mg-cancel-go">Забыть</button><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'mg-cancel-go': el => { sheetClose(); migOp(el, { op: 'cancel' }); },
  'mg-switch': () => sheet(`<h2>Переехать сейчас?</h2><p class="sub">${esc(S.mig.ip)} · каждому клиенту уйдёт новый ключ. Отменить нельзя.</p>
    <button class="pill" data-act="mg-switch-go">${ic('send', 's')}Переехать</button><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'mg-switch-go': el => { sheetClose(); migOp(el, { op: 'switch' }); },
  'srv-paid': () => { const sp = S.me.server_paid; sheet(`<h2>Сервер оплачен до</h2>
    <input type="date" class="field" id="sp-date" value="${sp ? sp.date : ''}"><div class="cta-wrap"><button class="pill" data-act="srv-paid-go">Сохранить</button></div>`); },
  'srv-paid-go': el => busy(el, async () => { await api('/api/admin/settings', { body: { server_paid_until: $('#sp-date').value } }); await reloadMe(); sheetClose(); haptic('ok'); toast('Сохранено', 'check'); go('home'); }),
  'a-thread': el => push(pgThread(el.dataset.id)),
  pick: el => { S.tariff = +el.dataset.id; haptic(); scrPlans($('#scr')); },
  'plan-dev': el => { S.planDev = +el.dataset.n; S.tariff = null; haptic(); scrPlans($('#scr')); },
  'dev-open': el => devOpen(+el.dataset.id),
  'dev-add': () => { sheet(`<h2>Новое устройство</h2>
    <input class="field" id="dv-name" placeholder="Например, «Ноутбук»" maxlength="40"><div class="cta-wrap"><button class="pill" data-act="dev-add-go">Создать ключ</button></div>`); setTimeout(() => $('#dv-name') && $('#dv-name').focus(), 350); },
  'dev-add-go': el => busy(el, async () => { const d = await api('/api/devices', { body: { op: 'add', name: $('#dv-name').value } }); S.me.sub = d.sub; haptic('ok'); sheetClose(); S.cdev = d.id; S.keyDone = false; WZ.set('2'); scrConnect($('#scr')); }),
  'dev-rename': () => sheet(`<h2>Название</h2><input class="field" id="dv-name" value="${esc(S.dev.name)}" maxlength="40"><div class="cta-wrap"><button class="pill" data-act="dev-rename-go">Сохранить</button></div>`),
  'dev-rename-go': el => busy(el, async () => { const d = await api('/api/devices', { body: { op: 'rename', id: S.dev.id, name: $('#dv-name').value } }); S.me.sub = d.sub; sheetClose(); scrConnect($('#scr')); }),
  'dev-del': () => sheet(`<h2>Удалить «${esc(S.dev.name)}»?</h2><p class="sub">Ключ перестанет работать.</p>
    <button class="pill danger" data-act="dev-del-go">${ic('trash', 's')}Удалить</button><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'dev-del-go': el => busy(el, async () => { const d = await api('/api/devices', { body: { op: 'delete', id: S.dev.id } }); S.me.sub = d.sub; sheetClose(); haptic('ok'); toast('Устройство удалено', 'check'); scrConnect($('#scr')); }),
  'pay-open': () => payOpen(),
  'pay-file': () => $('#pay-input').click(),
  'pay-send': el => paySend(el),
  'split-send': el => busy(el, async () => {
    const how = await splitGet();
    if (S.cstep === '3') { try { await api('/api/split/done', { method: 'POST' }); } catch (e) { /* не страшно */ } try { localStorage.setItem('cstep', 'done'); } catch (e) { /* без хранилища */ } S.splitGot = how; }
    await reloadMe(); haptic('ok');
    const h = $('#split-hint'), f = $('#wz-fwd'), n = $('#split-new');
    if (h) h.textContent = SPLIT_AFTER[how];
    if (f) f.classList.add('on');
    if (n) n.remove();
  }),
  guide: el => guideOpen(el.dataset.slug, el.dataset.preview),
  'g-next': () => guideNext(),
  'g-prev': () => { if (G.i > 0) { G.i--; haptic(); guideStep(); } else amExit(); },
  'g-close': () => amExit(true),
  'g-audio': el => guideAudio(el),
  'pay-decide': el => payDecide(el),
  'a-users': () => push(pgUsers), 'a-guides': () => push(pgGuides), 'a-split': () => push(pgSplit), 'a-news': () => push(pgNews), 'a-settings': () => push(pgSettings),
  'a-user': el => push(pgUser(el.dataset.key)),
  'a-gift': () => push(pgGiftAdmin),
  'a-funnel': () => { haptic(); funnelSheet(); },
  'a-apk': () => apkSheet(),
  'apk-me': () => apkMeSheet(),
  'a-win': () => winSheet(),
  'win-me': () => winMeSheet(),
  'win-me-dl': () => { const d = S.winMe;
    try { navigator.clipboard.writeText(String((d && d.code) || '')).catch(() => {}); } catch (e) { /* без буфера — введёт сам */ }
    PF.openLink(WIN_EXE); haptic('ok'); toast('Код входа скопирован', 'check'); },
  'apk-me-dl': () => { const d = S.apkMe; if (!d || !d.url) return;   // код — сразу в буфер: в приложении он подставится сам
    try { navigator.clipboard.writeText(String(d.code || '')).catch(() => {}); } catch (e) { /* без буфера — введёт сам */ }
    if (PF.canDl()) PF.download(d.url, 'LAYER-TEAM.apk'); else PF.openLink(d.url);
    toast('Код входа скопирован', 'check'); },
  'apk-tg': el => busy(el, async () => {
    const r = await api('/api/admin/apk', { method: 'POST' });
    tg.shareMessage(r.id, sent => { if (sent) { haptic('ok'); toast('Отправлено', 'check'); } });
  }),
  'intro-skip': () => introClose(),
  'pv-intro': () => { sheetClose(); setTimeout(introOpen, 320); },
  'gift-open': () => { haptic(); giftSheet(); },
  'gift-quick': () => { haptic(); giftQuick(); },
  'gift-send': el => giftSend(el), 'gift-give': el => giftSend(el, giftShare),
  'gq-kind': el => { const v = el.dataset.k === 'vip'; if (GQ.vip === v) return; GQ.vip = v; hapticSel(); gqPaint(true); },
  'gq-step': el => gqStep(+el.dataset.d),
  'gq-pay': () => { const t = gqList()[GQ.i]; if (!t) return; S.gpMode = 'gift'; S.gpT = t.id; S.gpTo = ''; payOpen({ tariffId: t.id, gift: true, to: '' }); },
  'gs-close': () => { haptic(); gsClose(); },
  'gs-go': el => { const o = GS.o; if (!o || el.disabled) return; o.send(el); setTimeout(() => { if (GS.o === o) gsClose(); }, 900); },   // отправка — прямо в обработчике нажатия: меню телефона требует жеста
  'gs-copy': el => { if (!GS.o || !GS.o.copy) return; GS.o.copy(el); cpFlash(el); haptic('ok'); },
  'gp-mode': el => { const g = el.dataset.m === 'gift'; if ((S.gpMode === 'gift') === g) return; S.gpFlip = !g; S.gpMode = g ? 'gift' : 'self'; hapticSel();
    if (g) { S.gpTo = ''; gpPlanSheet(true); } else { nyDetach(); planSheet(S.planKind || 'buy'); } gpFlipNow(); },
  'gp-pick': el => { S.gpT = +el.dataset.id; haptic(); gpPlanSheet(); },
  'gp-pay': () => payOpen({ tariffId: S.gpT, gift: true, to: S.gpTo || '' }),
  'gp-open': el => gpSendSheet(+el.dataset.id),
  'gp-who': el => { haptic(); gpRenew(el.dataset.to); },
  'gp-send': el => gpSendScene(el),
  'gp-copy': el => { const x = gpList().find(v => v.id === +el.dataset.id); if (!x) return; copy(gpMsg(x, ($('#gp-note') || {}).value || '')); cpFlash(el); haptic('ok'); },
  'a-giftpay': () => push(pgGiftPayAdmin),
  'gpa-on': el => busy(el, async () => { await api('/api/admin/giftpay', { body: { on: S.gpA && S.gpA.on ? 0 : 1 } }); haptic('ok'); repaint(); }),
  'gpa-mode': el => busy(el, async () => { await api('/api/admin/giftpay', { body: { ny_mode: el.dataset.m } }); hapticSel(); await reloadMe(); repaint(); }),
  'gpa-save': el => busy(el, async () => {
    const a = gpMD($('#gpa-from').value), b = gpMD($('#gpa-to').value);
    if (!a || !b) throw new Error('Даты — день и месяц, например 15.12 и 08.01');
    await api('/api/admin/giftpay', { body: { ny_from: a, ny_to: b } }); await reloadMe(); haptic('ok'); toast('Сохранено', 'check'); repaint();
  }),
  'gift-share': el => giftShare(el), 'ga-share': el => giftShare(el),
  'gift-copy': el => { copy(S.me.gift.link); cpFlash(el); },
  'gift-save': () => { haptic(); dlFile(S.me.gift.save, 'vpn-gift.jpg'); },
  'ga-on': el => busy(el, async () => { await api('/api/admin/gift', { body: { on: S.giftA && S.giftA.on ? 0 : 1 } }); haptic('ok'); await reloadMe(); repaint(); }),
  'ga-pick': () => $('#ga-file').click(),
  'ga-rm': el => busy(el, async () => { await api('/api/admin/gift', { body: { remove_poster: 1 } }); haptic('ok'); toast('Картинка убрана', 'check'); repaint(); }),
  'a-moved': () => sheet(`<h2>Сервер сменился</h2><p class="sub">Каждый клиент получит новый ключ и бонусные дни.</p>
    <div class="cta-wrap"><button class="pill" data-act="moved-go">${ic('send', 's')}Разослать новые ключи</button></div><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'moved-go': el => busy(el, async () => { const r = await api('/api/admin/broadcast', { body: { kind: 'moved' } }); sheetClose(); haptic('ok'); toast('Разослано: ' + r.sent, 'check'); }),
  'u-filter': el => { S.userFilter = el.dataset.k; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); const pg = el.closest('.pg'); pg._draw && pg._draw(); haptic(); },
  'u-bonus': () => daysSheet('bonus'), 'u-extend': () => daysSheet('extend'),
  'u-max': () => { stepDays = S.cur.max_devices; sheet(`<h2>Лимит устройств</h2>
    <div class="stepper"><button data-act="st" data-d="-1" aria-label="Меньше">${ic('minus')}</button><b class="num"><span id="st-v">${stepDays}</span><small>устр.</small></b><button data-act="st" data-d="1" aria-label="Больше">${ic('plus')}</button></div>
    <div class="cta-wrap"><button class="pill" data-act="u-max-go">Сохранить</button></div>`); },
  'u-max-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/setmax`, { body: { n: stepDays } }); sheetClose(); haptic('ok'); repaint(); }),
  /* устройство клиента (админ): как у клиента — сверху крупно код для нашего приложения и ссылки Android / Windows (админ может сам настроить за человека);
     AmneziaVPN — ниже: QR, ссылка на страницу ключа и явная кнопка «файл ключа мне в Telegram» */
  'u-dev': el => { const x = S.cur.devices.find(v => v.id === +el.dataset.id); S.udev = x; const key = S.cur.key; sheet(`<h2>${esc(x.name)}</h2><p class="sub">${esc(x.email)} · трафик ${bytes(x.traffic)}</p>
    <div class="dvc" data-dev="${x.id}">${dvcHtml(S.dcode[x.id])}</div>
    <div class="cap">AmneziaVPN</div>
    <div class="ictiles">
      <button class="ict" data-act="u-dev-qr">${ic('qr')}<span>QR-код</span></button>
      ${x.open ? `<button class="ict" data-act="copy" data-text="${esc(x.open)}" aria-label="Скопировать ссылку на страницу ключа">${ic('copy')}<span>Ссылка на ключ</span></button>` : ''}</div>
    <button class="pill dark sm" style="margin-top:10px" data-act="u-dev-key">${ic('send', 's')}Прислать файл ключа мне в Telegram</button>
    ${S.cur.devices.length > 1 ? `<button class="pill danger sm" style="margin-top:10px" data-act="u-dev-del">${ic('trash', 's')}Удалить устройство</button>` : ''}`);
    dvcLoad(x.id, () => api(`/api/admin/user/${encodeURIComponent(key)}/devcode`, { body: { device: x.id } })); },
  'u-dev-key': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/sendkey`, { body: { device: S.udev.id } }); haptic('ok'); toast('Файл ключа отправлен вам в Telegram', 'send'); }),
  'u-dev-del': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/devdel`, { body: { id: S.udev.id } }); sheetClose(); haptic('ok'); repaint(); }),
  st: el => { stepDays = Math.max(1, Math.min(3650, stepDays + (+el.dataset.d))); $('#st-v').innerHTML = roll('st', stepDays); haptic(); },
  'st-set': el => { stepDays = +el.dataset.v; $('#st-v').innerHTML = roll('st', stepDays); haptic(); },
  'st-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/${el.dataset.kind}`, { body: { days: stepDays, reason: $('#st-reason').value } }); sheetClose(); haptic('ok'); toast(`+${stepDays} ${daysW(stepDays)}`, 'check'); dropUsers(); repaint(); }),
  'p-new': () => { S.pn = { days: 30, dev: 1 };
    sheet(`<h2>Добавить человека</h2>
      <label class="f">Имя — как вам удобно его узнавать</label><input class="field" id="pn-name" maxlength="40" placeholder="Например, Саша с работы">
      <label class="f">Срок</label><div class="fchips pn-chips" id="pn-days"></div>
      <div class="group" style="margin-top:12px"><div class="row"><span class="ic">${ic('phone')}</span><span class="tx"><b>Устройств</b><small>у каждого свой ключ</small></span>
        <span class="step"><button data-act="pn-dev" data-d="-1" aria-label="Меньше">${ic('minus', 'xs')}</button><b class="num" id="pn-dev">1</b><button data-act="pn-dev" data-d="1" aria-label="Больше">${ic('plus', 'xs')}</button></span></div></div>
      <label class="f">Оплатил вам напрямую, ₽</label><input class="field" id="pn-paid" inputmode="numeric" placeholder="0 — бесплатно">
      <div class="cta-wrap"><button class="pill" id="pn-go" data-act="pn-go">Выдать</button></div>`);
    pnDraw(); setTimeout(() => { const i = $('#pn-name'); if (i) i.focus(); }, 250); },
  'pn-days': el => { S.pn.days = +el.dataset.d; haptic(); pnDraw(); },
  'pn-dev': el => { S.pn.dev = Math.max(1, Math.min(10, S.pn.dev + (+el.dataset.d))); haptic(); pnDraw(); },
  'pn-go': el => busy(el, async () => {
    const name = $('#pn-name').value.trim(); if (!name) throw new Error('Напишите имя');
    const paid = parseInt(($('#pn-paid').value || '0').replace(/\D/g, ''), 10) || 0;
    const d = await api('/api/admin/own', { body: { name, days: S.pn.days, devices: S.pn.dev, paid } });
    sheetClose(); haptic('ok'); dropUsers(); push(pgUser(d.key));
    setTimeout(() => pShare({ name, page: d.page, pin: d.pin, key: d.key }), 420);
  }),
  'p-share': () => pShare({ name: S.cur.name, page: S.cur.link.page, pin: S.cur.link.pin, key: S.cur.key }),
  'ps-mode': el => { LS.set('psMode', el.dataset.m); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); haptic(); psDraw(el.dataset.m); },
  'ps-dev': el => { S.share.dev = +el.dataset.id; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); haptic(); psDraw('qr'); },
  'u-split': () => uSplit(),
  'sp-share': async () => {
    const sp = S.sp; if (!sp || !sp.url) return;
    try { await navigator.share({ text: splitMsg(sp) }); haptic('ok'); }
    catch (e) { if (e && e.name !== 'AbortError') A['sp-copy'](); }
  },
  'sp-file': async () => {
    const sp = S.sp; if (!sp || !sp.file) return;
    try { await navigator.share({ files: [sp.file], title: sp.name }); haptic('ok'); }
    catch (e) { if (e && e.name !== 'AbortError') toast('Не получилось — отправьте ссылку', 'alert'); }
  },
  'sp-dl': () => { const sp = S.sp; if (!sp || !sp.url) return; dlFile(sp.url, sp.name); haptic('ok'); if (tg || APP) toast('Файл скачивается', 'download'); },
  'sp-copy': () => { const sp = S.sp; if (!sp || !sp.url) return; copy(splitMsg(sp)); },
  'sp-chat': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.sp.key)}/splitsend`, { method: 'POST' }); haptic('ok'); toast('Файл в чате бота — перешлите его', 'send'); }),
  'u-qr': () => pShare({ name: S.cur.name, key: S.cur.key, page: S.cur.link && S.cur.link.page, pin: S.cur.link && S.cur.link.pin }),
  'u-dev-qr': () => pShare({ key: S.cur.key, dev: S.udev.id, fixed: true, title: S.udev.name }),
  'p-share-go': async () => { try { await navigator.share({ title: 'Ваш VPN', text: 'Здесь ваш доступ к VPN: как подключиться и сколько дней осталось.', url: S.share.page }); } catch (e) { /* отменили */ } },
  'p-link': async () => {
    let list = (S.users || []).filter(u => u.nokey);
    if (!S.users) { try { S.users = (await api('/api/admin/users')).users; list = S.users.filter(u => u.nokey); } catch (e) { return fail(e); } }
    sheet(`<h2>Привязать к Telegram</h2>
      ${list.length ? `<div class="group">${list.map(u => row('users', esc(u.name), u.username ? '@' + esc(u.username) : 'Telegram ID ' + u.tg_id, '', 'p-link-go', `data-id="${u.tg_id}"`)).join('')}</div>`
        : `<div class="note">Пока никого</div>`}`); },
  'p-link-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/link`, { body: { tg_id: +el.dataset.id } }); sheetClose(); haptic('ok'); toast('Telegram привязан', 'check'); dropUsers(); repaint(); }),
  'u-fixed': el => busy(el, async () => {
    await api(`/api/admin/user/${encodeURIComponent(el.dataset.key)}/splitfixed`, { method: 'POST' });
    haptic('ok'); toast('Отмечено: исправлено. Новые отказы вернут предупреждение', 'check'); dropUsers(); repaint();
  }),
  'u-remind': el => busy(el, async () => {
    await api(`/api/admin/user/${encodeURIComponent(el.dataset.key)}/splitremind`, { method: 'POST' });
    haptic('ok'); toast('Напоминание отправлено', 'send');
    const u = (S.users || []).find(x => x.key === el.dataset.key); if (u) u.reminded = Math.floor(Date.now() / 1000);
    if (el.classList.contains('mbtn')) { el.outerHTML = '<span class="mbtn done">напомнили</span>'; return; }
    repaint();
  }),
  'own-new': () => { sheet(`<h2>Свой человек</h2><p class="sub">Ключ без срока и оплаты</p>
    <label class="f">Имя — как вам удобно его узнавать</label><input class="field" id="own-name" maxlength="40" placeholder="Мама">
    <div class="cta-wrap"><button class="pill" data-act="own-new-go">Создать ключ</button></div>`); setTimeout(() => { const i = $('#own-name'); if (i) i.focus(); }, 250); },
  'own-new-go': el => busy(el, async () => { const name = $('#own-name').value.trim(); if (!name) { toast('Напишите имя', 'alert'); return; }
    const d = await api('/api/admin/own', { body: { name } }); sheetClose(); haptic('ok'); toast('Ключ создан', 'check'); dropUsers(); push(pgUser(d.key)); }),
  'own-dev': () => { sheet(`<h2>Ещё одно устройство</h2><p class="sub">${esc(S.cur.name)}</p>
    <label class="f">Название</label><input class="field" id="own-dname" maxlength="40" placeholder="Ноутбук">
    <div class="cta-wrap"><button class="pill" data-act="own-dev-go">Создать ключ</button></div>`); },
  'own-dev-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/devadd`, { body: { name: $('#own-dname').value } }); sheetClose(); haptic('ok'); toast('Ключ создан — он в списке устройств', 'check'); repaint(); }),
  'own-rename': () => { sheet(`<h2>Имя</h2><input class="field" id="own-name" maxlength="40" value="${esc(S.cur.name)}">
    <div class="cta-wrap"><button class="pill" data-act="own-rename-go">Сохранить</button></div>`); },
  'own-rename-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/rename`, { body: { name: $('#own-name').value } }); sheetClose(); haptic('ok'); dropUsers(); repaint(); }),
  'u-grant': () => { stepDays = 30; sheet(`<h2>Выдать доступ</h2><p class="sub">${esc(S.cur.name || 'Человек')}</p>
    <div class="stepper"><button data-act="st" data-d="-1" aria-label="Меньше">${ic('minus')}</button><b class="num"><span id="st-v">${stepDays}</span><small>дн.</small></b><button data-act="st" data-d="1" aria-label="Больше">${ic('plus')}</button></div>
    <div class="chips">${[7, 14, 30, 90, 365].map(q => `<button class="chip plain" data-act="st-set" data-v="${q}">${q}</button>`).join('')}</div>
    <input type="hidden" id="st-reason" value="">
    <div class="cta-wrap"><button class="pill" data-act="st-go" data-kind="extend">Выдать на этот срок</button>
      <button class="pill dark" style="margin-top:10px" data-act="own-on-go">Бессрочно</button></div>`); },
  'own-on': () => sheet(`<h2>Доступ без срока</h2><p class="sub">${esc(S.cur.name || S.cur.email)}</p>
    <div class="cta-wrap"><button class="pill" data-act="own-on-go">${S.cur.has_key ? 'Сделать бессрочным' : 'Дать доступ'}</button></div>`),
  'own-on-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/gift`, { method: 'POST' }); sheetClose(); haptic('ok'); toast('Доступ без срока', 'check'); dropUsers(); repaint(); }),
  'own-off': () => { stepDays = 30; sheet(`<h2>Вернуть подписку</h2><p class="sub">${esc(S.cur.name || S.cur.email)}</p>
    <div class="stepper"><button data-act="st" data-d="-1" aria-label="Меньше">${ic('minus')}</button><b class="num"><span id="st-v">${stepDays}</span><small>дн.</small></b><button data-act="st" data-d="1" aria-label="Больше">${ic('plus')}</button></div>
    <div class="chips">${[7, 30, 90, 365].map(q => `<button class="chip plain" data-act="st-set" data-v="${q}">${q}</button>`).join('')}</div>
    <div class="cta-wrap"><button class="pill" data-act="own-off-go">Поставить срок</button></div>`); },
  'own-off-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/ungift`, { body: { days: stepDays } }); sheetClose(); haptic('ok'); dropUsers(); repaint(); }),
  'own-del': () => sheet(`<h2>Отозвать доступ?</h2><p class="sub">${esc(S.cur.name)}: ключи удалятся навсегда.</p>
    <div class="cta-wrap"><button class="pill danger" data-act="own-del-go">${ic('trash', 's')}Отозвать и удалить</button></div>`),
  'own-del-go': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/remove`, { method: 'POST' }); sheetClose(); haptic('ok'); toast('Доступ отозван', 'check'); dropUsers(); pop(); }),
  'pv-open': () => { haptic(); location.href = PAGE_ROOT + 'preview/'; },
  'pv-exit': () => { haptic(); location.href = PAGE_ROOT; },
  /* то же превью, но страница — с GitHub Pages (docs/BEACON.md): проверить в Telegram до переключения кнопок бота.
     Данные входа Telegram передаём в #hash, как это делает сам Telegram при открытии */
  'pv-pages': () => { haptic();
    let hp = ''; try { hp = new URLSearchParams(JSON.parse(sessionStorage.getItem('__telegram__initParams') || '{}')).toString(); } catch (e) { /* нет */ }
    if (!/tgWebAppData/.test(hp) && tg) hp = new URLSearchParams({ tgWebAppData: tg.initData, tgWebAppVersion: tg.version, tgWebAppPlatform: tg.platform }).toString();
    location.href = 'https://ksinox.github.io/layer/preview/' + location.search + '#' + hp; },
  'pv-as': el => { try { localStorage.setItem('pvAs', el.dataset.k); } catch (e) { /* без хранилища */ } haptic(); location.reload(); },
  'pv-state': async () => { let d; try { d = await api('/api/admin/demo'); } catch (e) { return fail(e); }
    sheet(`<h2>Что у клиента</h2>
      <div class="group">${Object.entries(d.states).map(([k, t]) => row(k === d.state ? ['check', 'acc'] : 'phone', t, '', '', 'pv-state-go', `data-k="${k}"`)).join('')}</div>`); },
  'pv-state-go': el => busy(el, async () => { await api('/api/admin/demo', { body: { state: el.dataset.k } }); sheetClose(); haptic('ok'); location.reload(); }),
  'u-toggle': el => {
    const u = S.cur, now = Date.now();
    if (!u.enabled) {
      // выключали, когда дни ещё оставались: спросить, вернуть ли время, пока ключ был выключен
      const off = u.off_at ? now - u.off_at * 1000 : 0, lost = u.off_left ? Math.min(off, u.off_left) : 0;
      if (lost < 36e5) return busy(el, async () => {
        const r = await api(`/api/admin/user/${encodeURIComponent(u.key)}/toggle`, { method: 'POST' });
        haptic('ok'); toast(r.exp ? `Доступ включён · до ${dLong(r.exp)}` : 'Доступ включён', 'check'); dropUsers(); repaint();
      });
      const back = Math.max(u.exp || 0, now) + lost, gone = u.exp && u.exp <= now;
      return sheet(`<h2>Вернуть ${durW(lost)}?</h2><p class="sub">${esc(u.name || u.email)}: доступ выключен с ${dTime(u.off_at * 1000)}${lost < off ? ' — за это время оплаченные дни закончились' : ''}. ${gone ? 'Срок уже истёк.' : `Сейчас срок до ${dLong(u.exp)}.`} Вернуть время, пока ключ был выключен?</p>
        <button class="pill" data-act="u-on-go" data-restore="1">${ic('clock', 's')}Вернуть ${durW(lost)} — до ${dLong(back)}</button>
        <button class="pill dark sm" style="margin-top:10px" data-act="u-on-go" data-restore="0">${gone ? 'Включить без возврата' : `Нет, срок прежний — до ${dLong(u.exp)}`}</button>`);
    }
    sheet(`<h2>Выключить доступ?</h2><p class="sub">${esc(u.name || u.email)}${u.exp ? ` · срок идёт, дни можно вернуть` : ''}</p>
      <button class="pill danger" data-act="u-toggle-go">${ic('power', 's')}Выключить</button><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`);
  },
  'u-on-go': el => busy(el, async () => {
    const r = await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/toggle`, { body: { restore: +el.dataset.restore } });
    sheetClose(); haptic('ok'); toast(r.exp ? `Доступ включён · до ${dLong(r.exp)}` : 'Доступ включён', 'check'); dropUsers(); repaint();
  }),
  'u-toggle-go': el => busy(el, async () => {
    await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/toggle`, { method: 'POST' });
    sheetClose(); haptic('ok'); toast('Доступ выключен', 'check'); repaint();
  }),
  'u-sendkey': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/sendkey`, { method: 'POST' }); haptic('ok'); toast('Ключ отправлен вам в чат', 'send'); }),
  'gd-open': el => push(pgGuide(el.dataset.slug)),
  'gd-new': () => { sheet(`<h2>Новая инструкция</h2>
    <input class="field" id="gn-title" placeholder="Например, «Как обновить ключ»" maxlength="80"><div class="cta-wrap"><button class="pill" data-act="gd-create">Создать</button></div>`); setTimeout(() => $('#gn-title').focus(), 350); },
  'gd-create': el => busy(el, async () => { const d = await api('/api/admin/guides', { body: { op: 'create', title: $('#gn-title').value } }); S.me.guides = d.guides; sheetClose(); haptic('ok'); push(pgGuide(d.slug)); }),
  'gd-public': el => busy(el, async () => { const d = await api('/api/admin/guides', { body: { op: 'update', slug: S.guideSlug, public: !S.gmeta.public } }); S.me.guides = d.guides; haptic('ok'); repaint(); }),
  'gd-rename': () => sheet(`<h2>Название</h2><input class="field" id="gn-title" value="${esc(S.gmeta.title)}" maxlength="80"><div class="cta-wrap"><button class="pill" data-act="gd-rename-go">Сохранить</button></div>`),
  'gd-rename-go': el => busy(el, async () => { const d = await api('/api/admin/guides', { body: { op: 'update', slug: S.guideSlug, title: $('#gn-title').value } }); S.me.guides = d.guides; sheetClose(); repaint(); }),
  'gd-delete': () => sheet(`<h2>Удалить инструкцию?</h2><p class="sub">Шаги, скриншоты и аудио удалятся.</p>
    <button class="pill danger" data-act="gd-delete-go">${ic('trash', 's')}Удалить</button><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`),
  'gd-delete-go': el => busy(el, async () => { const d = await api('/api/admin/guides', { body: { op: 'delete', slug: S.guideSlug } }); S.me.guides = d.guides; sheetClose(); pop(); toast('Удалено', 'check'); }),
  'a-guides-from-chat': () => { sheetClose(); push(pgGuides); },
  'ed-preview': () => edPreview(),
  'gd-add': () => stepEditor(0), 'gd-edit': el => stepEditor(+el.dataset.id),
  'gd-op': async el => { try { const d = await api(`/api/admin/guide/${S.guideSlug}/step/${el.dataset.id}/${el.dataset.op}`, { method: 'POST' }); S.gsteps = d.steps; drawSteps(); haptic(); if (el.dataset.op === 'delete') { sheetClose(); reloadMe(); } } catch (e) { fail(e); } },
  'ed-img': () => $('#ed-img-in').click(), 'ed-aud-pick': () => $('#ed-aud-in').click(), 'ed-rec': el => recToggle(el), 'ed-save': el => stepSave(el),
  'ed-rm': el => { if (el.dataset.k === 'image') { ED.rmImage = true; ED.image = null; const d = $('#ed-img'); d.classList.remove('has'); d.innerHTML = ic('image') + '<span>Выбрать скриншот</span>'; } else { ED.rmAudio = true; ED.audio = null; $('#ed-aud').innerHTML = ''; } el.remove(); },
  'sp-pick': () => $('#sp-in').click(),
  aud: el => busy(el, async () => { S.aud = await api('/api/admin/audience', { body: { mode: el.dataset.k } }); haptic('ok'); const b = el.closest('#aud-box'); if (b) b.innerHTML = audSeg(); toast(S.aud.mode === 'test' ? 'Только тестовая группа' : 'Все клиенты', 'check'); }),
  'u-test': el => busy(el, async () => { await api(`/api/admin/user/${encodeURIComponent(S.cur.key)}/test`, { method: 'POST' }); haptic('ok'); dropUsers(); repaint(); }),
  'sp-notify': () => { splitNotify = !splitNotify; $('#sp-sw').classList.toggle('on', splitNotify); haptic(); },
  'bl-ru': el => busy(el, async () => { await api('/api/admin/block', { body: { ru: +el.dataset.on } }); haptic('ok'); toast(+el.dataset.on ? 'Российские адреса закрыты' : 'Только сайты из списка', 'check'); repaint(); }),
  'bl-toggle': el => busy(el, async () => { await api('/api/admin/block', { body: { on: +el.dataset.on } }); haptic('ok'); toast(+el.dataset.on ? 'Блокировка включена' : 'Блокировка выключена', 'check'); repaint(); }),
  'sp-del': el => busy(el, async () => { await api('/api/admin/split', { method: 'DELETE' }); await reloadMe(); repaint(); toast('Файл удалён', 'check'); }),
  nw: el => { newsDays = Math.max(0, Math.min(365, newsDays + (+el.dataset.d))); $('#nw-v').innerHTML = roll('nw', newsDays); newsPreview(); haptic(); },
  'nw-fmt': el => newsFmt(el.dataset.k),
  'nw-link-go': () => { const url = $('#nw-url').value.trim(); sheetClose(); if (!/^https?:\/\/\S+\.\S+/.test(url)) return fail(new Error('Нужна ссылка вида https://…'));
    const ed = $('#nw-ed'); ed.focus(); const sel = window.getSelection(); if (S.nwRange) { sel.removeAllRanges(); sel.addRange(S.nwRange); }
    if (sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(url)}</a>`); else document.execCommand('createLink', false, url); newsPreview(); },
  'nw-file': () => $('#nw-in').click(),
  'nw-file-rm': () => { newsFile = null; $('#nw-in').value = ''; const p = $('#nw-att'); p.hidden = true; p.innerHTML = ''; newsPreview(); },
  'nw-test': el => busy(el, async () => { if (!edToHtml($('#nw-ed')) && !newsFile) throw new Error('Сначала напишите сообщение'); await api('/api/admin/broadcast', { body: newsBody('test') }); haptic('ok'); toast('Пробное сообщение — в чате бота', 'send'); }),
  'nw-send': el => busy(el, async () => {
    const p = await api('/api/admin/broadcast', { body: newsBody('preview') });
    sheet(`<h2>Отправить ${p.recipients} ${plural(p.recipients, 'человеку', 'людям', 'людям')}?</h2><p class="sub">${newsDays ? `Каждому начислится +${newsDays} дн. ` : ''}Отменить отправку будет нельзя</p>
      <div class="cta-wrap"><button class="pill" data-act="nw-go">${ic('send', 's')}Разослать</button></div><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`);
  }).then(() => { const b = $('#nw-go'); if (b) b.innerHTML = ic('send', 's'); }),
  'nw-go': el => busy(el, async () => { const r = await api('/api/admin/broadcast', { body: newsBody('send') }); sheetClose(); haptic('ok'); toast('Разослано: ' + r.sent, 'check'); newsDays = 0; pop(); }),
  's-geo': el => busy(el, async () => { await api('/api/admin/settings?refresh_geo=1'); await reloadMe(); haptic('ok'); toast('Проверено', 'check'); repaint(); }),
  't-add': () => { S.tEdit.push({ title: '', days: 30, price: 0, devices: 1 }); drawTariffEdit(); },
  't-del': el => { S.tEdit.splice(+el.dataset.i, 1); drawTariffEdit(); },
  's-save': el => busy(el, async () => {
    await api('/api/admin/settings', { body: { server_name: $('#s-name').value, country: $('#s-country').value, pay_details: $('#s-pay').value, support: $('#s-sup').value, change_bonus: $('#s-bonus').value, server_paid_until: $('#s-paid').value, tariffs: S.tEdit } });
    await reloadMe(); haptic('ok'); toast('Сохранено', 'check');
  }),
};
/* действия новой версии (перекрывают старые с тем же именем) */
const afterDev = sub => { S.me.sub = sub; S.keys = {}; repaint(); };
const keyAct = fn => el => busy(el, async () => { const id = +el.dataset.dev; await fn(el, id); if ($('#flow.open')) flowTried(); });
Object.assign(A, {
  buy: () => { S.gpMode = 'self'; planSheet('buy'); },
  renew: () => { S.gpMode = 'self'; planSheet('renew'); },
  pick: el => { S.tariff = +el.dataset.id; haptic(); planSheet(S.planKind); },
  'plan-dev': el => { S.planDev = +el.dataset.n; S.tariff = null; haptic(); planSheet(S.planKind); },
  'plan-pay': el => S.me.guest ? (S.meSaved ? toast('Это пример — оплата из настоящего аккаунта', 'info') : appRegPay(el)) : payOpen({ tariffId: S.tariff }),
  'pay-open': () => payOpen({ tariffId: S.tariff }),
  'up-pick': el => { S.upPick = +el.dataset.id; haptic(); upDraw(); },
  'up-pay': () => { const q = S.up.find(x => x.tariff_id === S.upPick) || S.up[0]; payOpen({ tariffId: q.tariff_id, amount: q.amount, upgrade: true }); },
  history: () => push(scrHistory),
  'guides-open': () => sheet(`<h2>Инструкции</h2><div class="group">${APP ? '' : row(['play', 'acc'], 'Как подключиться', '', '', 'guide', 'data-slug="am-key"')}${S.me.split.has_file && !APP ? row(['play', 'acc'], 'Раздельное туннелирование', '', '', 'guide', 'data-slug="am-split"') : ''}${S.me.guides.filter(x => x.steps && x.public && !AM_OLD[x.slug]).map(g => row('book', esc(g.title), `${g.steps} ${plural(g.steps, 'шаг', 'шага', 'шагов')}`, '', 'guide', `data-slug="${g.slug}"`)).join('')}</div>`),
  guide: el => { sheetClose(); guideOpen(el.dataset.slug, el.dataset.preview); },
  'split-open': () => guideOpen('am-split', 0, null, { start: splitIssue() === 'load' ? 2 : 0 }),
  'split-how': () => { sheetClose(); const fl = $('#flow.open'); if (fl) flowClose(); guideOpen('am-split', 0, null, { start: 0 }); },
  'split-send': el => busy(el, async () => {
    await splitGet(); LS.set('splitAt', Date.now()); S.me.split.seen = true; haptic('ok');
    // скачать — ещё не всё: сразу показываем, как загрузить его в AmneziaVPN
    if (el.dataset.flow) { F.split = true; F.gb = 1; flowGo('banks'); } else { sheetClose(); if (!S.stack.length) go(S.tab, true); }
    guideOpen('am-split', 0, null, { start: 2 });   // скачал — инструкция со следующего шага
  }),
  inst: el => { LS.set('inst', '1'); A.link(el); if (el.dataset.flow) { F.inst = true; flowGo('app'); } else setTimeout(() => go(S.tab, true), 600); },
  'flow-start': el => APP ? (sheetClose(), vpnToggle(true)) : flowStart(+el.dataset.id || 0),
  'flow-go': el => { haptic(); flowGo(el.dataset.s); },
  'flow-next': () => { haptic(); flowGo(flowSteps().includes('banks') ? 'banks' : 'done'); },
  'flow-close': () => flowClose(),
  'flow-more': () => sheet(`<h2>Другие способы</h2><div class="group">${row(['qr', 'acc'], 'QR-код', '', '', 'guide', 'data-slug="am-qr"')}${row(['download', 'acc'], 'Файл ключа', '', '', 'guide', 'data-slug="am-file"')}
    ${row('send', 'Прислать в чат', '', '', 'k-chat', `data-dev="${amDev()}"`)}</div>`),
  'g-do': el => busy(el, async () => { const s = G.steps[G.i]; if (!s || !s.act) return; await s.act[2](); G.done[G.i] = 1; haptic('ok'); amFoot(); }),
  'g-more': () => { guideClose(); setTimeout(() => A['flow-more'](), 260); },
  'g-ch': el => { const v = el.dataset.v; G.kp = v; G.steps = amKeySteps(v); G.done[G.i] = 1; haptic(); guideNext(); },
  'g-open': el => guideOpen(el.dataset.slug),
  'g-skip': () => { const fl = $('#flow.open') ? F.step : ''; guideClose(); if (fl === 'banks') flowGo('done'); },
  'g-fs': () => { haptic(); amFull(!G.full); },
  'g-tip-dl': () => { $$('#guide .g-tip').forEach(e => e.remove()); const b = $('#guide [data-act=g-video]'); if (b) b.click(); },
  'g-tip-x': () => { haptic(); $$('#guide .g-tip').forEach(e => e.remove()); const b = $('#guide .g-vid'); if (!b) return;
    b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); clearTimeout(G.pulseT); G.pulseT = setTimeout(() => b.classList.remove('pulse'), 10000); },
  'g-video': el => busy(el, async () => { const v = AM_VIDS[G.slug]; if (!v) return; const [f, nm] = v(), url = SRV_ORIGIN() + '/media/' + f + '?v=' + AM_VID_V;
    if (canDl()) { dlFile(url, nm); toast('Видео скачивается', 'download'); } else A.link({ dataset: { url } }); }),
  'g-alt': el => { G.kp = el.dataset.v; G.steps = amKeySteps(G.kp); haptic(); guideStep(true); },
  'dev-open': el => devOpen(+el.dataset.id),
  'dev-other': el => devOpen(+el.dataset.id, true),
  'dev-add': el => addDevice(el.dataset.kind),
  'dl-copy': el => { copy(el.dataset.url).then(() => toast(`Ссылка для ${el.dataset.what} скопирована`, 'check'));
    el.classList.add('ok'); clearTimeout(el._ok); el._ok = setTimeout(() => el.classList.remove('ok'), 1500); },
  'kind-pick': el => { const name = $('#dv-name').value.trim(); if (name && !Object.values(KINDS).some(k => k.t === name)) S.newName = name; S.newKind = el.dataset.k; haptic(); addDraw(); },
  'dev-add-go': el => busy(el, async () => {
    const d = await api('/api/devices', { body: { op: 'add', name: $('#dv-name').value, kind: S.newKind } });
    if (d.code) S.dcode[d.id] = Object.assign({}, d.code, { apk: d.apk, win: d.win });   // окно нового устройства — сразу с кодом
    afterDev(d.sub); haptic('ok'); sheetClose(); setTimeout(() => devOpen(d.id), 260);
  }),
  'dev-rename': () => sheet(`<h2>Название</h2><input class="field" id="dv-name" value="${esc(S.dev.name)}" maxlength="40"><div class="cta-wrap"><button class="pill" data-act="dev-rename-go">Сохранить</button></div>`),
  'dev-rename-go': el => busy(el, async () => { const d = await api('/api/devices', { body: { op: 'rename', id: S.dev.id, name: $('#dv-name').value } }); sheetClose(); afterDev(d.sub); }),
  'dev-del': () => sheet(`<h2>Удалить «${esc(S.dev.name)}»?</h2><p class="sub">Ключ перестанет работать.</p>
    <div class="cta-wrap"><button class="pill danger" data-act="dev-del-go">Удалить</button></div>`),
  'dev-del-go': el => busy(el, async () => { const d = await api('/api/devices', { body: { op: 'delete', id: S.dev.id } }); if (myDev() === S.dev.id) LS.set('myDev', ''); sheetClose(); haptic('ok'); toast('Устройство удалено', 'check'); afterDev(d.sub); }),
  'k-open': keyAct(async (el, id) => { const k = await getKey(id); if (!k.open) throw new Error('Не получилось — возьмите файл ключа'); LS.set('myDev', id); haptic(); PF.openLink(k.open); }),
  'k-share': keyAct(async (el, id) => { if (await keyShare(id)) { LS.set('myDev', id); haptic('ok'); } }),
  'k-copy': keyAct(async (el, id) => { const k = await getKey(id); await copy(k.link);
    if (el.dataset.flow) { LS.set('myDev', id); amRemember('am-key', 1); setTimeout(() => guideOpen('am-key'), 450); } }),
  'k-qr': keyAct(async (el, id) => { const k = await getKey(id); $('#zoom img').src = k.qr; $('#zoom').classList.add('open'); }),
  'k-file': keyAct(async (el, id) => {
    const body = { fmt: el.dataset.fmt || 'file', device: id };
    if (canDl()) { const d = await api('/api/key/link', { body }); dlFile(d.url, d.name); haptic('ok'); toast('Файл скачивается', 'download'); }
    else { await api('/api/key/send', { body }); haptic('ok'); toast('Файл в чате бота', 'send'); }
  }),
  'k-chat': keyAct(async (el, id) => { await api('/api/key/send', { body: { fmt: 'file', device: id } }); haptic('ok'); toast('Ключ в чате бота — откройте его на нужном устройстве', 'send'); }),
  mine: () => push(pgMine),
  'clients-new': () => { S.userFilter = 'new'; go('clients'); },
  'set-prices': () => push(pgPrices), 'set-pay': () => push(pgPay), 'set-basics': () => push(pgBasics),
  'save-prices': el => busy(el, async () => { await api('/api/admin/settings', { body: { tariffs: S.tEdit } }); await reloadMe(); haptic('ok'); toast('Цены сохранены', 'check'); pop(); }),
  'save-pay': el => busy(el, async () => { await api('/api/admin/settings', { body: { pay_phone: $('#s-phone').value, pay_bank: $('#s-pbank').value, pay_name: $('#s-pname').value.trim(), pay_details: $('#s-pay').value, support: $('#s-sup').value } }); await reloadMe(); haptic('ok'); toast('Сохранено', 'check'); pop(); }),
  'save-basics': el => busy(el, async () => { await api('/api/admin/settings', { body: { server_name: $('#s-name').value, country: $('#s-country').value, change_bonus: $('#s-bonus').value } }); await reloadMe(); haptic('ok'); toast('Сохранено', 'check'); pop(); }),
  // рассылка
  nw: el => { newsDays = Math.max(0, Math.min(365, newsDays + (+el.dataset.d))); $('#nw-v').innerHTML = roll('nw', newsDays); newsGift(); newsPreview(); haptic(); },
  'nw-send': el => busy(el, async () => {
    const p = await api('/api/admin/broadcast', { body: newsBody('preview') }), test = p.audience === 'test';
    sheet(`<h2>Разослать ${p.recipients} ${plural(p.recipients, 'человеку', 'людям', 'людям')}?</h2>
      <p class="sub">${test ? 'Только тестовая группа и вы. ' : ''}${newsDays ? `Каждому начислится +${newsDays} дн. ` : ''}Отменить отправку будет нельзя.</p>
      <div class="cta-wrap"><button class="pill" data-act="nw-go">${ic('send', 's')}Разослать</button></div><button class="pill dark sm" style="margin-top:10px" data-act="sheet-close">Отмена</button>`);
  }),
  'nw-go': el => busy(el, async () => {
    const r = await api('/api/admin/broadcast', { body: newsBody('send') }); sheetClose(); haptic('ok');
    toast(`Разослано: ${r.sent}`, 'check'); newsDays = 0; newsFile = null; go('news', true);
  }),
  aud: el => busy(el, async () => {
    S.aud = await api('/api/admin/audience', { body: { mode: el.dataset.k } }); haptic('ok');
    const b = el.closest('#aud-box'); if (b) b.innerHTML = audSeg(); toast(S.aud.mode === 'test' ? 'Только тестовая группа' : 'Все клиенты', 'check'); newsCount();
  }),
  // превью: состояние демо-клиента и пример переписки
  'pv-state': async () => { let d; try { d = await api('/api/admin/demo'); } catch (e) { return fail(e); }
    sheet(`<h2>Что у клиента</h2>
      <div class="group">${Object.entries(d.states).map(([k, t]) => row(k === d.state ? ['check', 'acc'] : 'phone', t, '', '', 'pv-state-go', `data-k="${k}"`)).join('')}</div>
      <div class="cap">Подарок другу</div><div class="group">${[[0, 'Друзей пока нет'], [1, 'Один друг на подарочной неделе'], [3, 'Двое с подпиской, один на неделе'], [4, 'Четверо с подпиской — бесплатно']]
        .map(([k, t]) => row(k === d.gift ? ['check', 'acc'] : 'gift', t, '', '', 'pv-gift', `data-k="${k}"`)).join('')}${row('globe', 'Страница подарка', 'как её откроет друг', '', 'pv-giftpage')}</div>
      <div class="cap">Интро</div><div class="group">${row('eye', 'Показать интро', '', '', 'pv-intro')}</div>
      <div class="cap">Поддержка</div><div class="group">${row(['chat', d.chat ? 'acc' : ''], d.chat ? 'Убрать пример переписки' : 'Показать пример переписки',
        d.chat ? 'сейчас в чате демо-клиента есть сообщения' : 'вопрос клиента, ответы и инструкция — в «Поддержке» и в «Чатах»', '', 'pv-chat', `data-on="${d.chat ? 0 : 1}"`)}</div>`); },
  'pv-gift': el => busy(el, async () => { await api('/api/admin/demo', { body: { gift: +el.dataset.k } }); sheetClose(); haptic('ok'); await reloadMe(); repaint(); }),
  'pv-giftpage': () => { const p = S.me.user.id === 1 && S.me.gift && S.me.gift.page; if (!p) return toast('Подарки выключены', 'alert'); sheetClose(); PF.openLink(p + '?pv=1'); },   // в браузере, как у друга; «Получить» в превью ничего не заводит
  'pv-chat': el => busy(el, async () => { await api('/api/admin/demo', { body: { chat: +el.dataset.on } }); sheetClose(); haptic('ok'); toast(+el.dataset.on ? 'Пример переписки добавлен' : 'Пример убран', 'check'); repaint(); }),
  'srv-paid-go': el => busy(el, async () => { await api('/api/admin/settings', { body: { server_paid_until: $('#sp-date').value } }); await reloadMe(); sheetClose(); haptic('ok'); toast('Сохранено', 'check'); repaint(); }),
});
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const f = A[el.dataset.act]; if (f) { e.preventDefault(); f(el, e); } });

/* свайпы: шаги инструкции влево/вправо (шторку тянет её собственный обработчик) */
let tx = 0, ty = 0;
document.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  if ($('#guide').classList.contains('open') && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { dx < 0 ? guideNext() : A['g-prev'](); return; }
}, { passive: true });

/* ---------------- интро: первое открытие — «привычные приложения открываются влёт» ----------------
   Быстрый монтаж ударами: значок приложения влетает из глубины, на долю секунды на нём кружок загрузки — щелчок — открыто
   (лаймовая галочка), ударная волна в цвет бренда, лёгкая вибрация. Группа = один тезис-титр (слово за словом), группы листаются
   как сторис: полоски сверху, свайп, тап справа/слева, удержание — пауза, «Пропустить». В конце — удар нашего логотипа, и он
   улетает на своё место: в шапку главного экрана или на стартовый экран APK (introFinale).
   Сцена — функция от времени на transform/opacity (без WebGL: работает везде и держит 60 к/с); REDUCED — статичный кадр группы.
   Значки — Simple Icons (CC0), пути вшиты; у кого значка там нет (Ozon, Wildberries, Яндекс) — плитка в цвет бренда с названием.
   Последняя группа — российские приложения «не выключая VPN» — только там, где это правда: в APK и LayerTeam.exe (SPLIT_IN). */
const INTRO_KEY = 'intro1';
const IW = { w: null, host: null };   // 3D-сцена значков: интро и фон стартового экрана (iconWorld)
const IN = { i: -1, raf: 0, last: 0, paused: false, st: 0, slides: [], w: null };
const EZ = { out: x => 1 - Math.pow(1 - x, 3), in: x => x * x * x, inOut: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  quint: x => x < .5 ? 16 * Math.pow(x, 5) : 1 - Math.pow(-2 * x + 2, 5) / 2, sine: x => -(Math.cos(Math.PI * x) - 1) / 2,
  back: x => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); } };
const cl01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const seg = (t, a, b) => cl01((t - a) / (b - a));   // доля пути внутри отрезка времени [a, b]
const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let threeP = null;
const loadThree = () => threeP || (threeP = new Promise((ok, no) => {
  if (window.THREE) return ok();
  const s = document.createElement('script'); s.src = 'vendor/three.min.js?v=158'; s.onload = () => window.THREE ? ok() : no(new Error('3d')); s.onerror = () => { threeP = null; no(new Error('3d')); };
  document.head.appendChild(s); }));

const BR = {   // d — путь значка в поле 24×24 (Simple Icons, CC0); tx — название вместо значка
  instagram: { gr: ['#feda75', '#fa7e1e', '#d62976', '#962fbf', '#4f5bd5'], bg: 'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)', fg: '#fff', hit: '#e1306c', d: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077' },
  youtube: { bg: '#fff', fg: '#ff0000', hit: '#ff0000', d: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z' },
  tiktok: { bg: '#000', fg: '#fff', hit: '#25f4ee', cls: 'tt', d: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z' },
  facebook: { bg: '#0866ff', fg: '#fff', hit: '#0866ff', d: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z' },
  x: { bg: '#000', fg: '#fff', hit: '#ffffff', d: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z' },
  openai: { bg: '#fff', fg: '#000', hit: '#ffffff', d: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z' },
  claude: { bg: '#d97757', fg: '#fff', hit: '#d97757', d: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z' },
  googlegemini: { bg: '#fff', fg: 'url(#ib-gem)', hit: '#8e75b2', defs: '<defs><linearGradient id="ib-gem" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#4285f4"/><stop offset=".55" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs>', d: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81' },
  whatsapp: { bg: '#25d366', fg: '#fff', hit: '#25d366', d: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z' },
  telegram: { bg: '#fff', fg: '#26a5e4', hit: '#26a5e4', cls: 'lg', d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z' },
  discord: { bg: '#5865f2', fg: '#fff', hit: '#5865f2', d: 'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z' },
  roblox: { bg: '#111316', fg: '#fff', hit: '#ffffff', d: 'M18.926 23.998 0 18.892 5.075.002 24 5.108ZM15.348 10.09l-5.282-1.453-1.414 5.273 5.282 1.453z' },
  vk: { bg: '#0077ff', fg: '#fff', hit: '#0077ff', d: 'm9.489.004.729-.003h3.564l.73.003.914.01.433.007.418.011.403.014.388.016.374.021.36.025.345.03.333.033c1.74.196 2.933.616 3.833 1.516.9.9 1.32 2.092 1.516 3.833l.034.333.029.346.025.36.02.373.025.588.012.41.013.644.009.915.004.98-.001 3.313-.003.73-.01.914-.007.433-.011.418-.014.403-.016.388-.021.374-.025.36-.03.345-.033.333c-.196 1.74-.616 2.933-1.516 3.833-.9.9-2.092 1.32-3.833 1.516l-.333.034-.346.029-.36.025-.373.02-.588.025-.41.012-.644.013-.915.009-.98.004-3.313-.001-.73-.003-.914-.01-.433-.007-.418-.011-.403-.014-.388-.016-.374-.021-.36-.025-.345-.03-.333-.033c-1.74-.196-2.933-.616-3.833-1.516-.9-.9-1.32-2.092-1.516-3.833l-.034-.333-.029-.346-.025-.36-.02-.373-.025-.588-.012-.41-.013-.644-.009-.915-.004-.98.001-3.313.003-.73.01-.914.007-.433.011-.418.014-.403.016-.388.021-.374.025-.36.03-.345.033-.333c.196-1.74.616-2.933 1.516-3.833.9-.9 2.092-1.32 3.833-1.516l.333-.034.346-.029.36-.025.373-.02.588-.025.41-.012.644-.013.915-.009ZM6.79 7.3H4.05c.13 6.24 3.25 9.99 8.72 9.99h.31v-3.57c2.01.2 3.53 1.67 4.14 3.57h2.84c-.78-2.84-2.83-4.41-4.11-5.01 1.28-.74 3.08-2.54 3.51-4.98h-2.58c-.56 1.98-2.22 3.78-3.8 3.95V7.3H10.5v6.92c-1.6-.4-3.62-2.34-3.71-6.92Z' },
  ozon: { bg: '#005bff', fg: '#fff', hit: '#005bff', tx: 'OZON' },
  wildberries: { gr: ['#5a1e9c', '#a429c8', '#ed3cca'], bg: 'linear-gradient(135deg, #ed3cca, #a429c8 55%, #5a1e9c)', fg: '#fff', hit: '#cb11ab', tx: 'WB' },
  yandex: { bg: '#fc3f1d', fg: '#fff', hit: '#fc3f1d', tx: 'Я', cls: 'big' },
  bank: { bg: '#17171c', fg: '#b8f33c', hit: '#b8f33c', ic: 'wallet' } };
const SPLIT_IN = APP;   // APK и LayerTeam.exe: российские приложения и сайты идут мимо VPN сами (общий список; Windows — с этапа 2, проверено 2026-12-04)
function introSlides() {   // группа = тезис: *слово* — лаймом и вместе с последним ударом, | — новая строка
  const s = [
    { dur: 3.2, cap: 'Instagram и YouTube | *влёт*', ids: ['instagram', 'youtube', 'tiktok', 'facebook', 'x'] },
    { dur: 2.6, cap: 'ChatGPT, Claude, Gemini | *работают*', ids: ['openai', 'claude', 'googlegemini'] },
    { dur: 2.9, cap: 'Звонки снова | *проходят*', ids: ['whatsapp', 'telegram', 'discord', 'roblox'] }];
  if (SPLIT_IN) s.push({ dur: 3.2, cap: 'Ozon и банк — | *не* *выключая* *VPN*', ids: ['ozon', 'wildberries', 'yandex', 'vk', 'bank'] });
  return s;
}
const introEl = () => { let el = $('#intro'); if (!el) { el = document.createElement('div'); el.id = 'intro'; document.body.appendChild(el); introGestures(el); } return el; };
function introOpen() {
  IN.slides = introSlides(); IN.i = -1; IN.st = 0; IN.paused = false; IN.closing = false;
  const el = introEl();
  if (IN.w) { IN.w.stop(); IN.w = null; }
  gstStop(); gsClose(); gxDrop(); iwStop();
  el.innerHTML = `<div class="ib"><div class="ib-floor"><i></i></div><canvas class="ib-cv" aria-hidden="true"></canvas><div class="ib-st"><div class="in-cap ib-cap"></div><div class="ib-grid"></div></div></div><div class="in-vig"></div>
    <div class="in-top"><div class="in-bars">${IN.slides.map(() => '<i><b></b></i>').join('')}</div><button class="in-skip" data-act="intro-skip">Пропустить</button></div>`;
  el.classList.remove('closing', 'loading', 'fin', 'fin-out'); el.classList.add('open', 'w3');
  PF.back(true);
  // значки — в настоящем 3D (three.js); пока он грузится (не дольше трёх секунд), сцена ждёт. Не загрузился или WebGL нет — те же удары плоскими плитками
  let begun = false;
  const begin = w3 => { if (begun || !el.classList.contains('open') || IN.closing) { if (w3) w3.stop(); return; } begun = true;
    IN.w = introBam(el, IN.slides, w3); introGo(0); cancelAnimationFrame(IN.raf); IN.last = 0; IN.raf = requestAnimationFrame(introLoop); };
  const wd = setTimeout(() => begin(null), 3000);
  loadThree().then(() => { clearTimeout(wd); let w3 = null; if (!begun) { try { w3 = iconWorld($('.ib-cv', el), { mode: 'intro' }); el.querySelector('.ib').classList.add('d3'); } catch (e) { w3 = null; } } begin(w3); }).catch(() => { clearTimeout(wd); begin(null); });
}
function introGo(i) {
  const el = $('#intro'), n = IN.slides.length; if (!el || i < 0 || i >= n || i === IN.i) return;
  IN.i = i; IN.st = 0;
  el.querySelectorAll('.in-bars i').forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'on' : ''; b.firstChild.style.transform = k < i ? 'scaleX(1)' : 'scaleX(0)'; });
  if (IN.w) IN.w.go(i);
}
const introNext = () => { if (IN.i < IN.slides.length - 1) introGo(IN.i + 1); else introClose(true); };
function introLoop(now) {
  const el = $('#intro'); if (!el || !el.classList.contains('open')) return;
  const dt = IN.last ? Math.min(.05, (now - IN.last) / 1000) : 0; IN.last = now;
  const d = IN.paused || IN.closing ? 0 : dt; IN.st += d;
  if (IN.w) IN.w.tick(d, IN.st);
  const dur = (IN.slides[IN.i] || {}).dur || 3, bar = el.querySelector('.in-bars i.on b'); if (bar) bar.style.transform = `scaleX(${cl01(IN.st / dur)})`;
  if (!IN.paused && IN.st > dur && IN.i < IN.slides.length - 1) introGo(IN.i + 1);
  else if (!IN.paused && IN.st > dur && !IN.closing) introClose(true);   // последняя группа досмотрена — удар логотипа
  IN.raf = requestAnimationFrame(introLoop);
}
/* Значки в настоящем 3D (three.js): каждая плитка — объёмная пластина с фаской, глянцем и отражениями, на лицевой и обратной
   стороне — значок приложения. Плитка влетает из глубины, вращаясь вокруг своей оси (быстро → замедление), на ней кружок загрузки —
   щелчок: полный оборот с разгоном и торможением, плитка загорается, вспышка и кольцо в цвет бренда, лаймовая галочка.
   Два вида одной сцены: 'intro' — группы по тезисам (время ведёт introBam: set(ids…) и draw(t)); 'bg' — фон стартового экрана:
   карусель, значки по одному выходят вперёд и «открываются» (идёт сама). Фон прозрачный; stop() освобождает WebGL. */
function iconWorld(cv, o) {
  const T = window.THREE, TAU = Math.PI * 2, bg = o.mode === 'bg', mx = x => Math.max(.001, x);
  const ren = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.1; ren.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 10, 6000);
  let W = 1, H = 1, dist = 900, R = 220, dead = false;
  const fit = () => { W = cv.clientWidth || 1; H = cv.clientHeight || 1; ren.setSize(W, H, false); cam.aspect = W / H; const th = Math.tan(cam.fov * Math.PI / 360);
    if (bg) { dist = 900; R = Math.max(190, Math.min(330, 2 * dist * th * cam.aspect * .8)); cam.setViewOffset(W, H, 0, H * .045, W, H); }
    else { dist = Math.max(640, 392 / (2 * th * cam.aspect)); cam.setViewOffset(W, H, 0, -H * .06, W, H); }
    cam.position.set(0, bg ? 90 : 0, dist); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); };
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rr2 = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mkTex = (w, h, draw) => { const [c, g] = cnv(w, h); draw(g); return tex(c); };
  const FONT = '-apple-system, "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif';
  const glowTex = mkTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const ringTex = mkTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.stroke(); });
  const arcTex = mkTex(128, 128, g => { g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(64, 64, 46, 0, TAU * .3); g.stroke(); });
  const okTex = mkTex(128, 128, g => { g.fillStyle = '#08080a'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); g.fillStyle = '#b8f33c'; g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.fill();
    g.strokeStyle = '#0c1400'; g.lineWidth = 13; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(40, 66); g.lineTo(57, 83); g.lineTo(89, 47); g.stroke(); });
  const spr = (map, color, add) => new T.Sprite(new T.SpriteMaterial({ map, color: color == null ? 0xffffff : color, transparent: true, opacity: 0, depthWrite: false, depthTest: !add, blending: add ? T.AdditiveBlending : T.NormalBlending }));
  const faceTex = id => mkTex(256, 256, g => { const b = BR[id]; let f = b.bg;
    if (b.gr) { f = g.createLinearGradient(0, 256, 256, 0); b.gr.forEach((x, i) => f.addColorStop(i / (b.gr.length - 1), x)); }
    g.fillStyle = f; rr2(g, 3, 3, 250, 250, 60); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 4; rr2(g, 5, 5, 246, 246, 58); g.stroke();
    if (b.d) { const k = (b.cls === 'lg' ? .68 : .56) * 256 / 24, p = new Path2D(b.d), put = (dx, dy, col) => { g.save(); g.translate(128 - 12 * k + dx, 128 - 12 * k + dy); g.scale(k, k);
        if (col === 'gem') { col = g.createLinearGradient(0, 24, 24, 0); col.addColorStop(0, '#4285f4'); col.addColorStop(.55, '#9b72cb'); col.addColorStop(1, '#d96570'); } g.fillStyle = col; g.fill(p); g.restore(); };
      if (b.cls === 'tt') { put(-5, -4, '#25f4ee'); put(5, 4, '#fe2c55'); } put(0, 0, id === 'googlegemini' ? 'gem' : b.fg); }
    else if (b.tx) { g.fillStyle = b.fg; g.font = `800 ${b.cls === 'big' ? 150 : 66}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.tx, 128, b.cls === 'big' ? 136 : 132); }
    else { g.strokeStyle = b.fg; g.lineWidth = 11; g.lineJoin = g.lineCap = 'round'; rr2(g, 66, 84, 124, 92, 20); g.stroke(); g.beginPath(); g.moveTo(66, 118); g.lineTo(190, 118); g.stroke(); g.beginPath(); g.moveTo(150, 148); g.lineTo(164, 148); g.stroke(); } });
  const env = mkTex(64, 32, g => { const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#c9d0de'); gr.addColorStop(.42, '#30333c'); gr.addColorStop(.58, '#0c0c10'); gr.addColorStop(1, '#1b260b'); g.fillStyle = gr; g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#ffffff'; g.fillRect(6, 2, 14, 7); g.fillRect(38, 4, 5, 4); g.fillStyle = '#d9ff8a'; g.fillRect(48, 10, 8, 4); });
  env.mapping = T.EquirectangularReflectionMapping; scene.environment = env;
  scene.add(new T.HemisphereLight(0xb0b8d0, 0x08080a, .7));
  const key = new T.DirectionalLight(0xffffff, 1.7); key.position.set(-300, 500, 700); scene.add(key);
  const rim = new T.DirectionalLight(0xb8f33c, .7); rim.position.set(400, 100, -500); scene.add(rim);
  const rrShape = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const bodyG = (() => { const b = 5, g = new T.ExtrudeGeometry(rrShape(90, 90, 18), { depth: 8, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 10 }); g.center(); g.computeVertexNormals(); return g; })(), faceG = new T.PlaneGeometry(92, 92);
  const mk = id => { const b = BR[id], map = faceTex(id), Hh = new T.Group(), Ss = new T.Group(); Hh.add(Ss);
    Ss.add(new T.Mesh(bodyG, new T.MeshStandardMaterial({ color: new T.Color(b.hit).lerp(new T.Color(0x101014), .5), roughness: .26, metalness: .8, envMapIntensity: 1.4 })));
    const fm = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .5, roughness: .3, metalness: 0, envMapIntensity: .8, alphaTest: .5 });
    const f1 = new T.Mesh(faceG, fm); f1.position.z = 9.2; Ss.add(f1); const f2 = new T.Mesh(faceG, fm); f2.position.z = -9.2; f2.rotation.y = Math.PI; Ss.add(f2);
    const gl = spr(glowTex, b.hit, true); gl.position.z = -40; Hh.add(gl); const ring = spr(ringTex, b.hit, true); Hh.add(ring);
    const ld = spr(arcTex); ld.position.z = 40; ld.scale.set(38, 38, 1); Hh.add(ld); const ok = spr(okTex); ok.position.set(42, -42, 44); Hh.add(ok);
    Hh.visible = false; scene.add(Hh); return { id, H: Hh, S: Ss, fm, gl, ring, ld, ok, k: 0, x: 0, y: 0, sc: 1, t0: 0 }; };
  const FLY = .5, OPEN = .17, pool = {}; let tiles = [], DUR = 3;
  const fx = (o, v, op, out) => {   // вспышка, кольцо, кружок загрузки, галочка — по времени v от удара
    const rq = seg(v, 0, .5), gq = seg(v, 0, .8), ok = EZ.back(seg(v, OPEN + .3, OPEN + .56));
    o.ring.material.opacity = v >= 0 ? .9 * (1 - rq) : 0; o.ring.scale.setScalar(110 + 130 * EZ.out(rq));
    o.gl.material.opacity = v >= 0 ? (.8 * (1 - gq) + .2 * op) * (1 - out) : 0; o.gl.scale.setScalar(200 + 190 * EZ.out(gq));
    o.ld.material.opacity = (1 - op) * seg(v, -.12, -.02); o.ld.material.rotation = -performance.now() / 110;
    o.ok.scale.setScalar(mx(30 * ok)); o.ok.material.opacity = ok > .01 ? 1 - out : 0;
    const lit = .26 + .74 * op; o.fm.color.setScalar(lit); o.fm.emissiveIntensity = .5 * lit + .55 * Math.sin(Math.PI * seg(v, OPEN, OPEN + .5)); };
  function set(ids, t0, step, dur) {
    Object.keys(pool).forEach(k => { pool[k].H.visible = false; }); DUR = dur; tiles = [];
    const n = ids.length, rows = n === 5 ? [3, 2] : n === 4 ? [2, 2] : [n], sc = n === 4 ? 1.14 : n === 3 ? 1.04 : 1, P = 124 * sc; let k = 0;
    rows.forEach((c, r) => { for (let j = 0; j < c; j++, k++) { const t = pool[ids[k]] || (pool[ids[k]] = mk(ids[k])); t.k = k; t.x = (j - (c - 1) / 2) * P; t.y = ((rows.length - 1) / 2 - r) * P; t.sc = sc; t.t0 = t0 + k * step; tiles.push(t); } });
  }
  function draw(t, G) {
    if (dead) return 0; let n = 0; const out = REDUCED ? 0 : EZ.in(seg(t, DUR - .25, DUR));
    tiles.forEach(o => { const u = t - o.t0; if (u < 0) { o.H.visible = false; return; } o.H.visible = true;
      const p = seg(u, 0, FLY), e = 1 - Math.pow(1 - p, 4), v = u - FLY, dir = o.k % 2 ? 1 : -1, hit = Math.sin(Math.PI * seg(v, 0, .22)), op = seg(v, OPEN, OPEN + .2), flip = EZ.inOut(seg(v, OPEN - .03, OPEN + .52)), idle = seg(v, .7, 1.4);
      if (v >= 0) n++;
      o.H.position.set(o.x + dir * 260 * (1 - e), o.y + 320 * (1 - e) + Math.sin(G * 1.4 + o.k * 1.7) * 4 * idle + 420 * out, -1600 * (1 - e) + 760 * out);
      o.H.scale.setScalar(mx(o.sc * (1 - .1 * hit) * (1 - .4 * out)));
      o.S.rotation.set((1 - e) * 1.5 + Math.sin(G * .8 + o.k * 2) * .14 * idle - out * 1.6, dir * (1 - e) * TAU * 2.25 + flip * TAU + Math.sin(G * .95 + o.k) * .34 * idle + out * 5 * dir, (1 - e) * .5 * dir);
      fx(o, v, op, out); });
    ren.render(scene, cam); return n;
  }
  // фон стартового экрана: карусель; раз в шаг вперёд выходит следующий значок и «открывается»
  const N = bg ? o.ids.length : 0, STEP = 1.3; let raf = 0, last = 0, tt = 0, GG = 0;
  if (bg) tiles = o.ids.map((id, k) => { const t = mk(id); t.k = k; t.H.visible = true; return t; });
  function drawBg() {
    const i = Math.floor(tt / STEP), f = tt / STEP - i, ph = (i + EZ.inOut(seg(f, 0, .5))) * TAU / N, h = (i + 1) % N, hp = i % N;
    tiles.forEach(o => { let a = o.k / N * TAU - ph; a = Math.atan2(Math.sin(a), Math.cos(a));
      const z01 = (Math.cos(a) + 1) / 2, near = Math.pow(Math.max(0, Math.cos(a)), 8), hero = o.k === h, v = hero ? (f - .5) * STEP : o.k === hp ? 9 : -9;
      const op = hero ? seg(v, OPEN, OPEN + .2) : o.k === hp ? 1 - seg(f, .1, .45) : 0, flip = hero ? EZ.inOut(seg(v, OPEN - .03, OPEN + .52)) : 0;
      o.H.position.set(Math.sin(a) * R, Math.sin(a * 2 + GG * .5) * 12 + Math.sin(GG * 1.1 + o.k) * 5 + 14 * near, Math.cos(a) * R * .85 - R * .35);
      o.H.scale.setScalar(.36 + .16 * z01 + .4 * near - (hero ? .08 * Math.sin(Math.PI * seg(v, 0, .22)) : 0));
      o.S.rotation.set(Math.sin(GG * .7 + o.k * 2) * .16 - .12 * near, a * .85 + flip * TAU + Math.sin(GG * .8 + o.k) * .28 * (1 - near), 0);
      fx(o, hero ? v : -9, 0, 0);
      const lit = .16 + .34 * z01 + .5 * Math.max(op, near * .4); o.fm.color.setScalar(lit); o.fm.emissiveIntensity = .5 * lit + (hero ? .55 * Math.sin(Math.PI * seg(v, OPEN, OPEN + .5)) : 0);
      const ok = hero ? EZ.back(seg(v, OPEN + .3, OPEN + .56)) : o.k === hp ? 1 - seg(f, 0, .3) : 0; o.ok.scale.setScalar(mx(30 * ok)); o.ok.material.opacity = ok > .01 ? 1 : 0; });
    ren.render(scene, cam);
  }
  function loop(now) { if (dead) return; if (!cv.isConnected) return api.stop(); raf = requestAnimationFrame(loop);
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; if (document.hidden) return; tt += dt; GG += dt; drawBg(); }
  fit(); const ro = window.ResizeObserver ? new ResizeObserver(() => { fit(); if (bg && REDUCED) drawBg(); }) : null; if (ro) ro.observe(cv);
  const api = { set, draw, stop() {
    if (dead) return; dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); cv.style.visibility = 'hidden';
    scene.traverse(m => { if (m.geometry) m.geometry.dispose(); const ms = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; ms.forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); });
    env.dispose(); try { ren.dispose(); ren.forceContextLoss(); } catch (e) { /* нет */ } } };
  if (bg) { if (REDUCED) { tt = STEP * .97; drawBg(); } else raf = requestAnimationFrame(loop); }
  return api;
}
/* сцена монтажа: go(i) собирает плитки группы, tick(dt, t) расставляет всё по времени t от начала группы */
function introBam(el, slides, w3) {
  const st = $('.ib-st', el), grid = $('.ib-grid', el), capEl = $('.ib-cap', el), floor = $('.ib-floor i', el);
  let tiles = [], words = [], cur = -1, G = 0, hits = 0, dur = 3;
  const FLY = w3 ? .5 : .2, OPEN = .17;   // влёт до удара (в 3D — с вращением, дольше); кружок загрузки до щелчка
  function go(i) {
    const s = slides[i]; cur = i; hits = 0; dur = s.dur;
    const T0 = w3 ? .05 : .2, step = Math.min(.5, (s.dur - (w3 ? 1.45 : 1.05)) / Math.max(1, s.ids.length - 1)), last = T0 + step * (s.ids.length - 1) + FLY;
    if (w3) w3.set(s.ids, T0, step, s.dur);
    grid.className = 'ib-grid n' + s.ids.length;
    grid.innerHTML = s.ids.map(id => { const b = BR[id];
      return `<div class="ib-t ${b.cls || ''}" style="--bg:${b.bg};--fg:${b.fg};--hit:${b.hit}"><i class="ib-gl"></i><i class="ib-ring"></i>
        <div class="ib-in">${b.d ? `<svg viewBox="0 0 24 24" aria-hidden="true">${b.defs || ''}<path d="${b.d}"/></svg>` : b.ic ? ic(b.ic) : `<span class="ib-tx">${b.tx}</span>`}<i class="ib-ld"></i></div>
        <b class="ib-ok">${ic('check', 'xs')}</b></div>`; }).join('');
    tiles = [...grid.children].map((e, k) => ({ e, k, t0: T0 + k * step, gl: e.children[0], ring: e.children[1], inn: e.children[2], lg: e.children[2].firstElementChild, ld: e.children[2].lastElementChild, ok: e.children[3] }));
    let wt = .1, at = last + .04;
    capEl.innerHTML = s.cap.split(' ').map(w => w === '|' ? '<br>' : `<span class="${w[0] === '*' ? 'acc' : ''}">${esc(w.replace(/\*/g, ''))}</span>`).join(' ');
    words = [...capEl.querySelectorAll('span')].map(e => { const acc = e.classList.contains('acc'), t = acc ? at : wt; if (acc) at += .09; else wt += .08; return { e, t, acc }; });
  }
  function tick(dt, t) {
    if (cur < 0) return; G += dt; if (REDUCED) { t = dur - .35; G = 0; }
    const out = REDUCED ? 0 : EZ.in(seg(t, dur - .2, dur)); let shake = 0, n = 0;
    if (w3) { n = w3.draw(t, G); tiles.forEach(o => { const v = t - o.t0 - FLY; if (v >= 0 && v < .16) shake = Math.max(shake, Math.sin(v * 60) * 4 * (1 - v / .16)); }); }
    else tiles.forEach(o => { const u = t - o.t0, s = o.e.style;
      if (u < 0) { s.opacity = 0; return; }
      const p = seg(u, 0, FLY), far = 1 - p * p * p, v = u - FLY, hit = Math.sin(Math.PI * seg(v, 0, .2)), op = seg(v, OPEN, OPEN + .1), dir = o.k % 2 ? 1 : -1;
      if (v >= 0) n++;
      s.opacity = seg(u, 0, .07).toFixed(3);
      s.transform = `translate3d(${(dir * 26 * far).toFixed(1)}px,${(-70 * far + Math.sin(G * 1.5 + o.k * 1.7) * 2.2 * seg(v, .4, 1)).toFixed(1)}px,0) rotate(${(dir * 14 * far).toFixed(1)}deg) scale(${((1 + 2.3 * far) * (1 - .1 * hit)).toFixed(3)})`;
      s.filter = far > .02 ? `blur(${(far * 7).toFixed(1)}px)` : 'none'; s.zIndex = v < .5 ? 2 : 1;
      const rq = seg(v, 0, .46); o.ring.style.opacity = v >= 0 ? (.9 * (1 - rq)).toFixed(3) : 0; o.ring.style.transform = `scale(${(1 + 1.25 * EZ.out(rq)).toFixed(3)})`;
      const gq = seg(v, 0, .7); o.gl.style.opacity = v >= 0 ? (.75 * (1 - gq) + .16 * op).toFixed(3) : 0; o.gl.style.transform = `scale(${(.6 + .6 * EZ.out(gq)).toFixed(3)})`;
      o.ld.style.opacity = (1 - op).toFixed(3); o.lg.style.transform = `scale(${(.82 + .18 * EZ.back(seg(v, OPEN, OPEN + .26))).toFixed(3)})`;
      o.ok.style.transform = `scale(${Math.max(0, EZ.back(seg(v, OPEN + .04, OPEN + .3))).toFixed(3)})`;
      if (v >= 0 && v < .16) shake = Math.max(shake, Math.sin(v * 60) * 5 * (1 - v / .16)); });
    if (n > hits && !REDUCED && dt > 0) haptic('light'); hits = n;   // на каждый удар
    words.forEach(w => { const a = EZ.out(seg(t, w.t, w.t + (w.acc ? .3 : .42))), s = w.e.style; s.opacity = a.toFixed(3);
      s.transform = a > .998 ? 'none' : w.acc ? `scale(${(1.7 - .7 * a).toFixed(3)})` : `translateY(${((1 - a) * 22).toFixed(1)}px)`; s.filter = a > .998 ? 'none' : `blur(${((1 - a) * 7).toFixed(1)}px)`; });
    st.style.opacity = (1 - out).toFixed(3); st.style.transform = `translate3d(0,${(shake - 34 * out).toFixed(1)}px,0) scale(${(1 - .08 * out).toFixed(3)})`;
    if (floor) floor.style.transform = `translate3d(0,${((G * 110) % 56).toFixed(1)}px,0)`;
  }
  return { go, tick, stop() { tiles = []; words = []; cur = -1; if (w3) { w3.stop(); w3 = null; } } };
}
function introClose(fin) {   // fin — досмотрели до конца: сначала «Добро пожаловать»
  const el = $('#intro'); if (!el || !el.classList.contains('open') || IN.closing) return;
  LS.set(INTRO_KEY, '1');
  if (fin && !REDUCED) return introFinale(el);
  IN.closing = true; el.classList.add('closing');
  if (!S.stack.length) { go(S.tab, true); uiBuild(.12, 0); }
  setTimeout(introDone, 420);
}
function introDone() {
  cancelAnimationFrame(IN.raf); if (IN.w) { IN.w.stop(); IN.w = null; }
  const el = $('#intro'); if (el) { el.classList.remove('open', 'closing', 'loading', 'w3', 'fin', 'fin-out'); el.innerHTML = ''; }
  IN.i = -1; IN.closing = false; syncBack();
}
/* Финал (end card): 3D гаснет, крупно проявляется знак логотипа (лента протягивается, по ней пробегает блик), под ним — фирменная надпись,
   ниже, мельче, — «Добро пожаловать». Логотип — главный в кадре, текст — подпись к нему.
   Потом знак и надпись улетают каждый на своё место в шапке, интро растворяется, а главный экран собирается по элементам. */
function introFinale(el, after) {
  IN.closing = true;
  const f = document.createElement('div'); f.className = 'in-fin bam';
  f.innerHTML = `<div class="fin-bg"></div><div class="fin-c"><i class="fin-ring"></i><div class="fin-lg mk-sh"><img src="brand/mark-lime-hd.png" alt="" draggable="false"></div>
    <div class="fin-wm">${brandWm(S.me.server.name)}</div>
    <h2 class="fin-t">${['Добро', 'пожаловать'].map((w, k) => `<span style="--k:${k}">${w}</span>`).join(' ')}</h2></div>`;
  el.appendChild(f); el.classList.add('fin'); void f.offsetWidth; f.classList.add('on');
  setTimeout(() => haptic('ok'), 330);   // удар
  setTimeout(() => {
    if (!el.classList.contains('open')) return;
    if (!S.stack.length) go(S.tab, true);   // свежий экран под интро: кольцо дней наполнится и цифры докрутятся уже на глазах
    const sth = null, to = $('#view .nav .brand');
    f.classList.add('out'); el.classList.add('fin-out');
    uiBuild(.22, to ? .6 : 0);
    const fly = (a, b) => { if (!a || !b) return;   // a уменьшается и встаёт ровно на место b
      const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect(), k = r2.height / r1.height;
      a.style.animation = 'none'; a.style.opacity = '1'; void a.offsetWidth; a.classList.add('fly');
      a.style.transform = `translate(${(r2.left - r1.left).toFixed(1)}px, ${(r2.top - r1.top).toFixed(1)}px) scale(${k.toFixed(3)})`; a.style.opacity = '0'; };
    if (to) { fly($('.fin-lg', f), $(sth ? '.hero-lg img' : '.b-ic img', to)); fly($('.fin-wm .b-wm', f), $('.b-wm', to)); }
    setTimeout(() => { introDone(); if (after) after(); }, 1050);
  }, 2300);
}
/* Интерфейс собирается по элементам — шапка, кольцо дней, строки, кнопка — один за другим (после интро).
   navAt — шапка не выезжает, а проявляется ровно там, куда прилетело название сервера. */
function uiBuild(t0 = 0, navAt = 0) {
  if (REDUCED) return;
  const pg = $('#view .screen .pg'); if (!pg) return;
  const all = []; let k = 0;
  [...pg.children].forEach(x => { const nav = navAt && (x.classList.contains('nav') || x.classList.contains('st-hero'));
    x.style.setProperty('--bd', `${(nav ? navAt : t0 + Math.min(k++, 6) * .1).toFixed(2)}s`); x.classList.add(nav ? 'bi-f' : 'bi'); all.push(x); });
  const d = $('#dock'); if (d && d.childElementCount) { d.style.setProperty('--bd', `${(t0 + Math.min(k, 6) * .1 + .15).toFixed(2)}s`); d.classList.add('bi'); all.push(d); }
  setTimeout(() => all.forEach(x => x.classList.remove('bi', 'bi-f')), (t0 + 2.2) * 1000);
}
function introGestures(el) {   // свайп — листать; короткое касание справа — дальше, слева — назад; удержание — пауза
  let sx = 0, sy = 0, st = 0, on = false;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; on = true; sx = e.clientX; sy = e.clientY; st = performance.now(); IN.paused = true; });
  el.addEventListener('pointerup', e => {
    if (!on) return; on = false; IN.paused = false;
    const dx = e.clientX - sx, dy = e.clientY - sy, quick = performance.now() - st < 260;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? introNext() : introGo(IN.i - 1);
    if (quick && Math.abs(dx) < 10 && Math.abs(dy) < 10) e.clientX > innerWidth * .33 ? introNext() : introGo(IN.i - 1);
  });
  el.addEventListener('pointercancel', () => { on = false; IN.paused = false; });
}

/* ---------------- старт ---------------- */
/* ---------------- Android-приложение (APK) ----------------
   Тот же интерфейс, но VPN встроен: вместо «скопируйте ключ → откройте AmneziaVPN» — одна кнопка «Включить VPN».
   Мост из Kotlin — window.LayerApp (NATIVE): getToken/setToken, connect/disconnect/vpnState, apps/getExcluded/setExcluded,
   haptic, openLink, download, info. Состояние VPN приходит событиями: PF._ev({state, since, rx, tx, hs, err}). */
S.vpn = { state: 'off' };
const appJ = (fn, def) => { try { return JSON.parse(NATIVE[fn]() || '') || def; } catch (e) { return def; } };
function appInit() {
  document.body.classList.add('app');
  window.PF = PF;                 // const на верхнем уровне не попадает в window — а натив зовёт window.PF._ev
  window.__layerBack = backAct;   // системная «Назад»: true — закрыли что-то у себя, иначе приложение свернётся
  PF._ev = o => {
    if (S.vpnSim) return;   // превью: показываем состояние VPN для примера — настоящие события не мешают
    const was = S.vpn.state; S.vpn = Object.assign({}, S.vpn, o);
    if (o.state && o.err === undefined) delete S.vpn.err;   // причина прошлой ошибки к новому состоянию не прилипает
    if (o.state && o.state !== was) {
      if (o.state === 'on') { haptic('ok'); giftWowArm(); }
      if (o.state === 'error') { haptic('err'); toast(o.err || 'Не удалось подключиться', 'alert'); }
    }
    appPaint();
  };
  S.vpn = Object.assign(S.vpn, appJ('vpnState', {}));
  setInterval(appPaint, 1000);   // часы «VPN включён · 12:34»
  // уведомления: натив нашёл новое, пока экран открыт; нажали уведомление в шторке; ответ на разрешение (Android 13+)
  PF._inbox = () => ntPoll();
  PF._notif = st => ntPerm(st);
  PF.route = () => { const t = ntNative('takeOpen'); if (t) ntRoute(new URLSearchParams(t), true); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { ntPoll(); tgLinkCheck(); } });
  setInterval(() => { if (!document.hidden) ntPoll(); }, 60000);
}
/* /api/me + к какому ключу привязан этот телефон. Нет связи — показываем последнее, что видели: VPN включается и без сервера */
async function appMe() {
  try {
    const [me, inf] = await Promise.all([api('/api/me'), api('/api/app/info').catch(() => null)]);
    S.me = me; S.app = inf || S.app || {}; memoSet('/api/me', me); if (inf) memoSet('/api/app/info', inf);
  } catch (e) {
    const me = !e.auth && memoGet('/api/me'); if (!me) throw e;
    S.me = me; S.app = memoGet('/api/app/info') || {}; setTimeout(() => toast('Нет связи с сервером', 'alert'), 600); beaconCheck(true);
  }
  if (S.app && S.app.device) LS.set('myDev', S.app.device);
  if (S.app && S.app.base) try { NATIVE.setBase(S.app.base); } catch (e) { /* старый мост */ }
  if (PREVIEW && !(S.app && S.app.admin)) {   // «Админ/Клиент» — только админу; у клиента прошлый выбор «Клиент» забываем
    const s = $('#pv .pv-seg'); if (s) s.remove(); try { localStorage.removeItem('pvAs'); } catch (e) { /* нет */ }
  }
  renderTabs();
  if (S.me.user.is_admin) api('/api/admin/overview').then(ov => { S.overview = ov; renderTabs(); }).catch(() => { /* нет */ });
  if (S.nt.boot) ntPoll(true);   // точка отсчёта: что уже есть во входящих (не звеним)
}
const appVpnOk = () => S.me && S.me.sub && (S.me.user.is_admin ? S.me.sub.has_key : S.me.sub.active);
const appHere = () => !S.stack.length && (S.tab === 'home' || S.tab === 'today');
function appClock(t) { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
/* почему не включился — словами службы/телефона («Сначала отключите AmneziaVPN»), а не общей фразой */
const appErr = () => esc((S.vpn && S.vpn.err) || 'Не удалось подключиться');
function appSt() {
  const v = S.vpn, st = v.state;
  const quiet = st === 'on' && !v.hs && v.since && Date.now() - v.since > 12000;   // туннель поднят, а сервер так и не ответил
  const cls = st === 'on' && !quiet ? 'on' : st === 'connecting' || quiet ? 'new' : '';
  const tx = st === 'on' ? (quiet ? 'Сервер не отвечает' : `<span>VPN включён · <span class="num">${appClock(v.since || Date.now())}</span></span>`)
    : st === 'connecting' ? 'Подключение…' : st === 'error' ? appErr() : 'VPN выключен';
  return { cls, tx, on: st === 'on' || st === 'connecting' };
}
/* у админа внизу таб-капсула — VPN этого телефона строкой на «Сегодня» */
function appAdmRow() { const s = appSt();
  return `<div class="group ap-adm"><button class="row" data-act="vpn-toggle"><span class="ic ${s.cls === 'on' ? 'acc' : ''}">${ic('power')}</span><span class="tx"><b>VPN на ${KINDS[HERE].here}</b><small><i class="dot-s ${s.cls}"></i>${s.tx}</small></span><span class="switch ${s.on ? 'on' : ''}"></span></button></div>`; }
function appTab(tab) {
  if (!isAdm() || tab !== 'today' || !appVpnOk()) return;
  const td = $('#scr .td'); if (td) td.insertAdjacentHTML('beforebegin', appAdmRow());
}
/* Кнопка включения — она же показывает состояние (как в VPN-приложениях), без отдельной плашки:
   выключен — лаймовая «Включить VPN»; подключается — «Подключение…»; включён — тёмная, значок питания светится, «Включён · 12:34»
   (нажатие выключает); сервер молчит — значок янтарный, «Сервер не отвечает». */
function appDockHtml() {
  const v = S.vpn, st = v.state, quiet = st === 'on' && !v.hs && v.since && Date.now() - v.since > 12000;
  if (st === 'connecting') return `<button class="pill dark ap-pw wait" data-act="vpn-toggle"><span class="spin"></span>Подключение…</button>`;
  if (st === 'on') return `<button class="pill dark ap-pw ${quiet ? 'quiet' : 'on'}" data-act="vpn-toggle" aria-label="Выключить VPN"><i class="pw-ic">${ic('power', 's')}</i>${quiet ? 'Сервер не отвечает' : `Включён · <span class="num pw-t">${appClock(v.since || Date.now())}</span>`}</button>`;
  return `<button class="pill ap-pw" data-act="vpn-toggle">${ic('power', 's')}Включить VPN</button>`;
}
function appHome(el, st) {
  if (!appVpnOk() || (!isAdm() && !['ok', 'fresh', 'credit', 'grace'].includes(st))) return;   // «в долг» и льгота — VPN работает
  dock(appDockHtml());
}
/* перерисовать только строку состояния и кнопку — без перерисовки экрана (кольцо и цифры не прыгают) */
function appPaint() {
  if (!S.me || !appHere() || !appVpnOk()) return;
  const ar = $('#scr .ap-adm'); if (ar) { const n = appAdmRow(); if (ar.outerHTML !== n) ar.outerHTML = n; }
  const d = $('#dock'); if (d && $('.ap-pw', d)) {
    const h = appDockHtml(), key = h.replace(/<span class="num pw-t">[^<]*<\/span>/, '');
    if (d.dataset.h !== key) { d.innerHTML = h; d.dataset.h = key; }
    else { const t = $('.pw-t', d); if (t) t.textContent = appClock(S.vpn.since || Date.now()); }
  }
}
async function vpnToggle(want) {
  if (S.vpnSim) { S.vpnSim = null; S.vpn = appJ('vpnState', { state: 'off' }); appPaint(); }   // выйти из примера — к настоящему VPN
  const on = S.vpn.state === 'on' || S.vpn.state === 'connecting';
  if (want === undefined) want = !on;
  haptic('medium');
  if (!want) { NATIVE.disconnect(); return; }
  if (S.app && S.app.choose) return appDevPick();   // несколько ключей, а этот телефон ещё ни к одному не привязан
  S.vpn = Object.assign({}, S.vpn, { state: 'connecting' }); appPaint();
  NATIVE.connect();
}
/* какое это устройство: свой ключ на каждый телефон, иначе два телефона на одном ключе мешают друг другу */
function appDevPick(sim) {   // sim — превью: только показать, ключи не трогать
  const { sub } = S.me, free = sub.max_devices - sub.devices.length > 0 || isAdm() || sim, act = sim ? 'sheet-close' : 'ap-dev';
  sheet(`<h2>Какое это устройство?</h2><div class="group">
    ${sub.devices.map(d => row(devIc(d), esc(d.name), devLine(d), '', act, `data-id="${d.id}"`)).join('')}
    ${free ? row(['plus', 'acc'], 'Новое устройство', '', '', act, 'data-id="new"') : ''}</div>`);
}
/* «Приложения без VPN»: Android пускает мимо VPN целые приложения — банки, Госуслуги, маркетплейсы.
   Российские (a.r — правило RuApps в APK) исключены по умолчанию; щит у названия: зелёный — мимо VPN, жёлтый — вернули в VPN */
const AP_RU = ['ru.sberbankmobile', 'ru.sberbank.sberbankir', 'com.idamob.tinkoff.android', 'ru.vtb24.mobilebanking.android', 'ru.alfabank.mobile.android',
  'ru.gazprombank.android.mobilebank.app', 'ru.raiffeisennews', 'ru.rosbank.android', 'ru.sovcomcard.halva.v1', 'ru.pochta.bank', 'ru.psbank.mobile', 'ru.mkb.mobile',
  'ru.rshb.dbo', 'ru.ozon.fintech.finance', 'com.yandex.bank', 'ru.rostel', 'ru.gosuslugi.goskey', 'ru.nalog.www', 'ru.fns.lkfl', 'ru.ozon.app.android',
  'com.wildberries.ru', 'com.avito.android', 'ru.yandex.taxi', 'ru.yandex.searchplugin', 'com.yandex.browser', 'ru.yandex.market', 'ru.yandex.music',
  'com.vkontakte.android', 'ru.ok.android', 'ru.mail.mailapp', 'ru.dublgis.dgismobile', 'ru.rzd.pass', 'ru.kinopoisk', 'ru.hh.android', 'ru.mos.app',
  'ru.mts.mymts', 'ru.megafon.mlk', 'ru.beeline.services', 'ru.tele2.mytele2', 'ru.rutube.app', 'ru.mobile.dzen', 'ru.vk.store'];
const apRu = a => a.r || AP_RU.includes(a.p) || /bank|banking|sber|tinkoff|gosuslugi|rostel|ozon|wildberries/i.test(a.p) || /банк|госуслуг|налог/i.test(a.n);
function appSplitRow() {
  const n = appJ('getExcluded', []).length;
  return row(['split', n ? 'acc glow-ic' : ''], 'Приложения без VPN', '', n ? `<span class="val">${n}</span>` : '', 'ap-open');
}
function pgApps(el) {
  const ex = new Set(appJ('getExcluded', [])), all = appJ('apps', []).sort((a, b) => a.n.localeCompare(b.n, 'ru'));
  const r = a => `<button class="row ap-row" data-act="ap-tog" data-p="${esc(a.p)}" data-n="${esc(a.n.toLowerCase())}"><img class="ap-ic" src="/__appicon/${encodeURIComponent(a.p)}" alt="" loading="lazy">
    <span class="tx"><b>${esc(a.n)}</b></span>${apRu(a) ? `<span class="ap-ru ${ex.has(a.p) ? 'on' : ''}">${ic('shield', 's')}</span>` : ''}<span class="switch ${ex.has(a.p) ? 'on' : ''}"></span></button>`;
  const off = all.filter(a => ex.has(a.p)), ru = all.filter(a => !ex.has(a.p) && apRu(a)), rest = all.filter(a => !ex.has(a.p) && !apRu(a));
  const grp = (cap, list, extra = '') => list.length ? `<div class="cap ap-cap">${cap}${extra}</div><div class="group">${list.map(r).join('')}</div>` : '';
  el.innerHTML = `<h1 class="large">Приложения без VPN</h1><input class="field ap-q" type="search" placeholder="Поиск" autocomplete="off">
    ${grp('Без VPN', off)}${grp('Банки и российские сервисы', ru, ru.length > 1 ? '<button class="lnk ap-all" data-act="ap-all">Все</button>' : '')}${grp('Остальные', rest)}`;
  $('.ap-q', el).addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    $$('.ap-row', el).forEach(b => { b.style.display = !q || b.dataset.n.includes(q) ? '' : 'none'; });
    $$('.group', el).forEach(g => { const vis = [...g.children].some(b => b.style.display !== 'none'); g.style.display = vis ? '' : 'none'; if (g.previousElementSibling) g.previousElementSibling.style.display = vis ? '' : 'none'; });
  });
}
function apSave(el) {
  const pg = el.closest('.pg'), list = $$('.ap-row', pg).filter(b => $('.switch', b).classList.contains('on')).map(b => b.dataset.p);
  NATIVE.setExcluded(JSON.stringify([...new Set(list)]));
}
/* ---- Уведомления (входящие APK) ----
   Всё, что бот шлёт в Telegram (оплата, напоминания, ответы поддержки, рассылки), приходит и сюда: пуш на телефон
   (APK сам проверяет раз в 15 минут, с включённым VPN — чаще) и список. Людям без Telegram — только так.
   Колокольчик в шапке главного: число непрочитанных; новое, пока приложение открыто, — колокольчик качнётся. */
const NT_IC = { pay: ['check', 'acc'], pay_no: ['alert', 'dng'], remind: ['clock', 'warn'], access: ['shield', 'acc'], support: ['chat', 'acc'], news: ['mega', 'acc'], info: ['bell', ''] };
const ntOn = () => APP && !!S.me && !S.me.guest && !isAdm();
const ntNative = (fn, ...a) => { try { return NATIVE && typeof NATIVE[fn] === 'function' ? NATIVE[fn](...a) : undefined; } catch (e) { return undefined; } };   // старый APK — без этих методов
S.nt = { last: 0, items: null, boot: true };
function bellHtml() {
  const n = (S.me && S.me.inbox_unread) || 0;
  return `<button class="round bell${n ? ' has' : ''}" data-act="inbox" aria-label="Уведомления">${ic('bell', 's')}${n ? `<i class="bdg num">${n > 9 ? '9+' : n}</i>` : ''}</button>`;
}
function bellPaint(ring) {
  const b = $('#view .bell'); if (!b) return;
  const t = document.createElement('div'); t.innerHTML = bellHtml(); const nb = t.firstElementChild;
  if (!ring && b.outerHTML === nb.outerHTML) return;
  if (ring) nb.classList.add('ring');
  b.replaceWith(nb);
}
const ntPage = () => { const t = S.stack[S.stack.length - 1]; return t && t.render === pgInbox ? t.el.querySelector('.pg') : null; };
/* новое с сервера: колокольчик, а если список открыт — новые сверху */
async function ntPoll(quiet) {
  if (!ntOn() || S.nt.busy) return;
  S.nt.busy = true;
  try {
    const d = await api('/api/app/inbox?since=' + S.nt.last), was = S.me.inbox_unread || 0, first = S.nt.boot;
    S.nt.boot = false; S.me.inbox_unread = d.unread;
    const fresh = first ? [] : d.items.filter(x => x.id > S.nt.last);
    if (d.last > S.nt.last) S.nt.last = d.last;
    if (S.nt.items && fresh.length) S.nt.items = fresh.concat(S.nt.items.filter(x => !fresh.some(f => f.id === x.id)));
    // новое — значит, что-то поменялось (оплату подтвердили, выдали доступ, начислили дни): главный — по свежим данным
    if (fresh.length) { try { await appMe(); } catch (e) { /* покажем, что было */ } if (appHere()) go(S.tab, true); }
    const pg = ntPage();
    if (pg && fresh.length) { ntDraw(pg, fresh.map(x => x.id)); ntSeen(pg); hapticSel(); }
    else if (fresh.length && !quiet) { bellPaint(true); hapticSel(); }
    else bellPaint();
  } catch (e) { /* нет связи — в следующий раз */ }
  S.nt.busy = false;
}
function pgInbox(el) {
  el.innerHTML = `<h1 class="large">Уведомления</h1><div class="nt-perm-w"></div><div class="nt-list">${S.nt.items ? '' : '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'}</div>`;
  ntPermPaint(el);
  if (S.nt.items) { ntDraw(el); ntSeen(el); }
  return api('/api/app/inbox').then(d => {   // без since — последние 100
    S.nt.items = d.items; S.me.inbox_unread = d.unread; if (d.last > S.nt.last) S.nt.last = d.last;
    if (el.isConnected) { ntDraw(el); ntSeen(el); }
  }).catch(e => { if (!S.nt.items && el.isConnected) $('.nt-list', el).innerHTML = `<div class="empty">${ic('alert')}<b>${esc(e.message)}</b></div>`; });
}
/* куда ведёт уведомление: переписка, инструкция, продление; остальное — просто прочитать */
function ntAct(x) {
  if (/open=support/.test(x.path)) return 'data-act="support"';
  const g = /open=guide&slug=([\w-]+)/.exec(x.path); if (g) return `data-act="guide" data-slug="${g[1]}"`;
  if (/^(Продлить|Оформить подписку)$/.test(x.button) && S.me.sub && !S.me.sub.own && !S.me.pending) return 'data-act="renew"';
  return '';
}
/* HTML рассылки (тот, что понимает Telegram): только b i u s code a, скрытый текст — по нажатию */
function ntRich(h) {
  const t = document.createElement('template'); t.innerHTML = String(h).replace(/\n/g, '<br>');
  const ok = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, CODE: 1 };
  const walk = n => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return esc(c.textContent);
    if (c.nodeType !== 1) return '';
    const tag = c.tagName, inner = walk(c);
    if (tag === 'BR') return '<br>';
    if (tag === 'A') { const href = c.getAttribute('href') || ''; return /^(https?:|tg:)/i.test(href) ? `<a href="${esc(href)}">${inner}</a>` : inner; }
    if (tag === 'TG-SPOILER') return `<span class="spoiler" data-act="spoiler">${inner}</span>`;
    return ok[tag] ? `<${tag.toLowerCase()}>${inner}</${tag.toLowerCase()}>` : inner;
  }).join('');
  return walk(t.content);
}
function ntItem(x, d) {
  const [icn, tone] = NT_IC[x.kind] || NT_IC.info, act = ntAct(x), tag = act ? 'button' : 'div';
  const body = x.html ? ntRich(x.html) : esc(x.text), img = x.file && /\.(jpe?g|png|webp|gif)$/i.test(x.file);
  return `<${tag} class="nt${x.read ? '' : ' unread'}${d >= 0 ? ' in' : ''}" ${act} data-id="${x.id}" style="--d:${Math.max(0, d) * 45}ms">
    <span class="nt-ic ${tone}">${ic(icn, 's')}</span>
    <span class="nt-tx"><span class="nt-h"><b>${esc(x.title)}</b><time class="num">${hhmm(x.ts)}</time></span>
      ${body ? `<span class="nt-body${x.html ? ' rich' : ''}">${body}</span>` : ''}
      ${img ? `<img class="nt-img" src="${esc(x.file)}" alt="" loading="lazy" data-act="zoom" data-src="${esc(x.file)}">`
        : x.file ? `<span class="att-file nt-file" data-act="nt-file" data-url="${esc(x.file)}" data-name="${esc(x.file_name)}">${ic('file', 's')}<span>${esc(x.file_name || 'Файл')}</span></span>` : ''}
    </span>${act ? `<span class="chev">${ic('chev', 's')}</span>` : ''}</${tag}>`;
}
/* fresh — id новых (въезжают только они); без него — весь список лесенкой */
function ntDraw(el, fresh) {
  const box = $('.nt-list', el); if (!box) return;
  const list = S.nt.items || [];
  if (!list.length) { box.innerHTML = `<div class="empty nt-empty">${ic('bell')}<b>Пока пусто</b></div>`; return; }
  let html = '', day = '';
  list.forEach((x, i) => {
    const dn = dayName(x.ts);
    if (dn !== day) { html += (day ? '</div>' : '') + `<div class="cap">${dn}</div><div class="group nt-g">`; day = dn; }
    html += ntItem(x, fresh ? (fresh.includes(x.id) ? 0 : -1) : i < 14 ? i : -1);
  });
  box.innerHTML = html + '</div>';
  $$('.nt-body a', box).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); PF.openLink(a.href); }));
}
/* открыли список — через мгновение точки «не прочитано» гаснут; уведомления в шторке телефона убираем */
function ntSeen(el) {
  const items = S.nt.items || [], un = items.filter(x => !x.read), max = items.reduce((m, x) => Math.max(m, x.id), 0);
  if (max) ntNative('inboxSeen', String(max));
  if (!un.length) { S.me.inbox_unread = 0; return; }
  clearTimeout(S.nt.seenT);
  S.nt.seenT = setTimeout(async () => {
    try { const d = await api('/api/app/inbox/read', { body: { upto: max } }); S.me.inbox_unread = d.unread; } catch (e) { return; }
    un.forEach(x => { x.read = 1; });
    if (el.isConnected) $$('.nt.unread:not(.seen)', el).forEach((n, i) => setTimeout(() => n.classList.add('seen'), i * 70));
  }, 1300);
}
/* Android 13+: уведомления — с разрешения. Выключены — строка с переключателем, включил — она уезжает */
function ntPermPaint(el) {
  const w = $('.nt-perm-w', el); if (!w) return;
  w.innerHTML = ntNative('notifState') === 'off' ? `<div class="group nt-perm"><button class="row" data-act="nt-on"><span class="ic warn">${ic('bell')}</span><span class="tx"><b>Уведомления ${WIN ? 'на компьютере' : 'на телефоне'}</b></span><span class="switch"></span></button></div>` : '';
}
function ntPerm(st) {
  const pg = ntPage(); if (!pg) return;
  if (st !== 'on' || !$('.nt-perm', pg)) return ntPermPaint(pg);   // натив сообщает и просто при возврате на экран
  haptic('ok'); const s = $('.nt-perm .switch', pg); if (s) s.classList.add('on');
  setTimeout(() => { const g = $('.nt-perm', pg); if (g) g.classList.add('gone'); setTimeout(() => ntPermPaint(pg), 360); }, 500);
}
/* нажали на уведомление в шторке телефона: приложение открывается на нужном экране (?open=…&nid=…) */
async function ntRoute(q, live) {
  const open = q.get('open'), nid = +q.get('nid') || 0;
  if (nid && S.me && !S.me.guest) api('/api/app/inbox/read', { body: { ids: [nid] } }).then(d => { S.me.inbox_unread = d.unread; bellPaint(); }).catch(() => { /* нет */ });
  if (!ntOn()) return;
  if (live) {   // приложение было свёрнуто: данные могли устареть (оплату подтвердили) — заново, и с главного
    sheetClose(); S.stack.splice(0).forEach(t => t.el.remove()); syncBack();
    try { await appMe(); } catch (e) { /* нет связи */ }
    go('home', true);
  }
  if (!open || open === 'home') return;
  if (open === 'inbox') push(pgInbox);
  else if (!live) return;   // при запуске поддержку и инструкцию открывает init
  else if (open === 'support') push(pgSupport);
  else if (open === 'guide') guideOpen(q.get('slug'));
  else if (open === 'giftpay') gpOpen(q.get('to'));
}
/* «Привязать Telegram»: аккаунт телефона (без Telegram) → ссылка в бота; вернулся в приложение — проверяем, привязался ли */
const tgRow = () => APP && S.me && !S.me.guest && S.me.user.id < 0 ? `<div class="group ap-tgl">${row(['send', 'acc'], 'Привязать Telegram', '', '', 'tg-link')}</div>` : '';
async function tgLinkCheck() {
  if (!S.tgWait || Date.now() - S.tgWait > 15 * 60000) return;
  for (let i = 0; i < 6 && S.tgWait; i++) {
    try {
      const me = await api('/api/me');
      if (me.user.id > 0) { S.tgWait = 0; S.me = me; memoSet('/api/me', me); haptic('ok'); toast('Telegram привязан', 'check'); if (!S.stack.length) go(S.tab, true); return; }
    } catch (e) { return; }
    await new Promise(r => setTimeout(r, 2500));
  }
}
Object.assign(A, {
  inbox: () => push(pgInbox),
  spoiler: el => el.classList.add('open'),
  'nt-file': el => dlFile(new URL(SRV(el.dataset.url), location.href).href, el.dataset.name),
  'nt-on': () => { hapticSel(); ntNative('notifAsk'); },
  'tg-link': el => busy(el, async () => {
    const d = await api('/api/app/link', { method: 'POST' });
    if (d.linked) { await appMe(); go(S.tab, true); return; }
    S.tgWait = Date.now(); PF.openTg(d.url);
  }),
});

/* экран входа: в одно нажатие через Telegram (бот спросит «Войти?») или кодом из бота (/app) */
let apPollT = 0;
function appLogin(again, sim) {
  S.loginSim = !!sim;
  clearTimeout(apPollT); document.body.classList.add('solo'); $('#tabbar').innerHTML = ''; dock('');
  const inf = appJ('info', {});
  $('#view').innerHTML = `<div class="screen ap-login" id="scr"><div class="pg">
    <div class="hero ap-hero" style="--glow:184, 243, 60"><span class="halo h3"></span><span class="halo h2"></span><span class="halo h1"></span>
      <span class="hero-lock"><span class="hero-lg mk-sh"><img src="brand/mark-lime-hd.png" alt="" draggable="false"></span>${brandWm((S.me && S.me.server && S.me.server.name) || inf.name || 'VPN')}</span></div>
    <div class="status"><b>Вход</b>${again ? '<span>Войдите ещё раз</span>' : ''}</div>
    <div class="cta-wrap"><button class="pill" data-act="ap-tg">${ic('send', 's')}Войти через Telegram</button></div>
    <div class="cap ap-cap">Код входа</div>${apCodeHtml()}
  </div></div>`;
  apCodeBind();
}
const apCodeHtml = () => `<div class="ap-code"><input class="field num" id="ap-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000"><button class="pill dark" data-act="ap-code">Войти</button></div>`;
function apCodeBind() {   // 6 цифр набраны — входим сами, без кнопки
  const inp = $('#ap-code'); if (!inp) return;
  inp.addEventListener('input', () => { const d = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; if (d.length === 6) A['ap-code']($('[data-act="ap-code"]')); });
}

/* ---- APK до входа: сразу главный экран, как в приложениях VPN ----
   S.me-заглушка «без подписки»: те же кольцо и тарифы; оплата и ключ ведут ко входу (оплата — только из аккаунта). */
function appGuestMe(pub) {
  return { guest: true, user: { id: 0, name: '', username: '', is_admin: false, gift_from: '' },
    sub: { has_key: false, active: false, devices: [], max_devices: 1, period_days: 30, days_left: 0, total_days: 30 },
    server: pub.server || { name: appJ('info', {}).name || 'VPN' }, tariffs: pub.tariffs || [], pending: null, pay: {}, split: {}, guides: {}, gift: null };
}
async function appGuest() {
  let pub;
  try { pub = await appLoginRaw('/app/public'); memoSet('/app/public', pub); }
  catch (e) { pub = memoGet('/app/public') || {}; setTimeout(() => toast('Нет связи с сервером', 'alert'), 600); beaconCheck(true); }
  S.me = appGuestMe(pub); S.app = {}; renderTabs();
  if (PREVIEW) { const s = $('#pv .pv-seg'); if (s) s.remove(); }   // «Админ/Клиент» гостю не нужен
}
/* Стартовый экран APK без входа: крупно наш логотип и главное — «Введите код»: шесть цифр (3 + 3) из подарка или с личной страницы.
   Набраны все шесть — вход сам; код в буфере — подставляем. «У меня нет кода» → прежний главный экран гостя («0 дней»,
   «Подключить VPN», «У меня есть ключ»); системное «Назад» оттуда возвращает к коду. */
const appStartOn = () => APP && !!S.me && !!S.me.guest && !S.noCode;
function appStart(el) {
  const inf = appJ('info', {});
  el.innerHTML = `<canvas class="st-bg" aria-hidden="true"></canvas>
    <div class="st-top"><span class="st-lg mk-sh"><img src="brand/mark-lime-hd.png" alt="" draggable="false"></span>${brandWm((S.me.server && S.me.server.name) || inf.name || 'VPN')}</div>
    <div class="st-mid"></div>
    <label class="st-code"><b class="st-t">Введите код</b>
      <span class="st-cells">${[0, 1, 2, 3, 4, 5].map(k => `<i style="--i:${k}"></i>${k === 2 ? '<em></em>' : ''}`).join('')}</span>
      <input id="ap-code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="7" aria-label="Код входа"></label>
    <div class="st-acts"><button class="pill st-go" data-act="ap-enter">Войти</button><button class="st-no" data-act="ap-nocode">У меня нет кода</button></div>`;
  dock('');
  const inp = $('#ap-code', el), box = $('.st-cells', el), goB = $('.st-go', el), cells = [...box.querySelectorAll('i')]; let sent = false;
  const paint = () => { const d = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value !== d) inp.value = d;
    const foc = document.activeElement === inp;
    cells.forEach((c, k) => { const ch = d[k] || ''; if (c.textContent !== ch) { c.textContent = ch; c.classList.remove('pop'); if (ch) { void c.offsetWidth; c.classList.add('pop'); } }
      c.classList.toggle('on', !!ch); c.classList.toggle('cur', foc && k === Math.min(d.length, 5)); });
    goB.classList.toggle('dim', d.length < 6); return d; };
  const send = async () => {   // шесть цифр — входим сами; кнопка «Войти» делает то же
    if (sent) return; if (inp.value.length < 6) { inp.focus(); return; }
    sent = true; box.classList.add('busy'); inp.blur();
    try {
      const d = await appLoginRaw('/app/login', { method: 'POST', body: JSON.stringify({ code: inp.value, name: inf.model || '' }) });
      if (S.loginSim) { S.loginSim = false; if (S.meSaved) { S.me = S.meSaved; S.meSaved = null; } S.noCode = true; }   // превью: пример входа — возвращаемся в демо-аккаунт
      else { clearTimeout(apPollT); NATIVE.setToken(d.token); await appMe(); }
      box.classList.remove('busy'); box.classList.add('ok'); haptic('ok'); renderTabs();
      setTimeout(() => hello(), 380);   // приветствие — и логотип улетает в шапку главного экрана
    } catch (e) { box.classList.remove('busy'); box.classList.add('err'); fail(e); setTimeout(() => { box.classList.remove('err'); inp.value = ''; paint(); sent = false; }, 560); } };
  el._send = send;
  inp.addEventListener('input', () => { const n = inp.value.replace(/\D/g, '').length, d = paint(); if (n) hapticSel(); if (d.length === 6) send(); });
  inp.addEventListener('focus', paint); inp.addEventListener('blur', paint);
  inp.addEventListener('focus', async () => {   // код скопирован со страницы подарка — подставляем сами, вход идёт сразу
    try { const c = ((await navigator.clipboard.readText()) || '').trim(); if (/^\d{3}\s?\d{3}$/.test(c) && !inp.value && inp.isConnected) { inp.value = c.replace(/\D/g, ''); paint(); send(); } } catch (e) { /* буфер не дали — введёт сам */ }
  }, { once: true });
  paint(); iwStart($('.st-bg', el));
}
/* фон стартового экрана — та же 3D-сцена значков, что в интро, каруселью (iconWorld 'bg'); без 3D экран просто без фона */
function iwStop() { if (IW.w) { try { IW.w.stop(); } catch (e) { /* уже */ } } IW.w = null; IW.host = null; }
function iwStart(cv) {
  iwStop(); if (!cv) return; gxDrop(); IW.host = cv;
  loadThree().then(() => { if (IW.host !== cv || !cv.isConnected || $('#intro.open')) return;
    try { IW.w = iconWorld(cv, { mode: 'bg', ids: introSlides().reduce((a, x) => a.concat(x.ids), []) }); cv.classList.add('on'); } catch (e) { IW.w = null; } }).catch(() => {});
}
/* приветствие (код принят или «У меня нет кода»): удар логотипа, «Добро пожаловать», логотип улетает на своё место в шапке */
function hello(after) {
  iwStop(); LS.set(INTRO_KEY, '1');
  if (REDUCED) { go('home', true); if (after) after(); return; }
  const el = introEl(); cancelAnimationFrame(IN.raf); if (IN.w) { IN.w.stop(); IN.w = null; }
  el.innerHTML = ''; el.classList.remove('closing', 'loading', 'w3', 'fin', 'fin-out'); el.classList.add('open'); PF.back(true);
  introFinale(el, after);
}
/* подписки нет (гость или вошёл без ключа): то же кольцо — «0 дней»; «Подключить VPN» → тариф; ключ из бота — «У меня есть ключ» */
function appHomeNew(el, top) {
  if (appStartOn()) return appStart(el);
  const from = monthFrom(), g = '150, 150, 160';
  el.innerHTML = top + `<div class="hero" style="--glow:${g}"><span class="halo h3"></span><span class="halo h2"></span><span class="halo h1"></span>
      <div class="ring-w">${ring(0, 30, true, g)}</div></div>
    <div class="status"><b>Нет подписки</b><span>${from ? `от ${rub(from)} в месяц` : ''}</span></div>${gpBlock()}`;
  animateRings(el);
  dock(`<button class="pill" data-act="buy">${ic('bolt', 's')}Подключить VPN</button><button class="ap-have" data-act="ap-key">${ic('key', 's')}У меня есть ключ</button>`);
}
/* гость выбрал тариф и нажал «Оплатить»: Telegram не нужен — заводим аккаунт этого телефона и сразу показываем перевод.
   Скриншот уходит админу в Telegram, как от всех; ключ появится после подтверждения. */
async function appRegPay(btn) {
  await busy(btn, async () => {
    const id = S.tariff, inf = appJ('info', {});
    const d = await appLoginRaw('/app/register', { method: 'POST', body: JSON.stringify({ name: inf.model || '' }) });
    NATIVE.setToken(d.token); haptic('ok');
    await appMe(); go('home', true);
    if (S.me.tariffs.some(t => t.id === id)) payOpen({ tariffId: id });
  });
}
/* «У меня есть ключ» — как в AmneziaVPN: QR-код, вставить, файл, код входа (с личной страницы или из бота).
   Telegram — только по желанию, отдельной строкой: приложение самостоятельное (оплата, скриншот, поддержка, уведомления — внутри) */
function appKeySheet() {
  sheet(`<h2>У меня есть ключ</h2><div class="group">
    ${row(['qr', 'acc'], 'Отсканировать QR-код', '', '', 'ap-scan')}
    ${row(['copy', 'acc'], 'Вставить ключ', '', '', 'ap-paste')}
    ${row(['file', 'acc'], 'Файл ключа', '', '', 'ap-kfile')}
    ${row(['key', 'acc'], 'Код входа', '', '', 'ap-codes')}</div>
    <div class="cap">Telegram</div><div class="group">
    ${row(['send', 'acc'], 'Войти через Telegram', '', '', 'ap-tg')}</div>
    <input type="file" id="ap-kin" hidden>`);
  $('#ap-kin').onchange = async e => { const f = e.target.files[0]; if (!f) return;
    try { const tx = await f.text(); sheetClose(); toast('Проверяем ключ…', 'key'); await appKeyGo(tx); } catch (er) { fail(er); } };
}
async function appPaste() {
  sheet(`<h2>Вставить ключ</h2><textarea class="field ap-ktx" id="ap-ktx" rows="4" placeholder="vpn://…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
    <div class="cta-wrap"><button class="pill" id="ap-kgo" data-act="ap-kgo" disabled>Готово</button></div>`);
  const ta = $('#ap-ktx'), b = $('#ap-kgo'), sync = () => { b.disabled = !ta.value.trim(); };
  ta.addEventListener('input', sync);
  try {   // ключ уже скопирован из бота — подставляем сами
    const c = ((await navigator.clipboard.readText()) || '').trim();
    if (/^vpn:\/\/|PrivateKey|\/k\//.test(c)) { ta.value = c; sync(); hapticSel(); return; }
  } catch (e) { /* буфер не дали — вставит сам */ }
  ta.focus();
}
/* ключ в любом виде → сервер находит, чей он, и выдаёт этому телефону вход (устройство = устройство ключа) */
async function appKeyGo(text) {
  const s = String(text || '').trim(); if (!s) return;
  if (/^(https?:\/\/)?t\.me\//i.test(s)) { PF.openTg(/^https?:/i.test(s) ? s : 'https://' + s); return; }   // QR открытки-подарка и прочее из Telegram
  const inf = appJ('info', {}), d = await appLoginRaw('/app/key', { method: 'POST', body: JSON.stringify({ key: s, name: inf.model || '' }) });
  if (PF.token()) try { await api('/api/app/logout', { method: 'POST' }); } catch (e) { /* прежний вход уже недействителен */ }
  appSignedIn(d.token);
}
/* сканер QR в самом приложении: камера через WebView (разрешение спрашивает APK).
   Распознаёт BarcodeDetector (на Android — модуль Google Play Services, есть не везде) и jsQR (vendor/, свой — работает всегда):
   кто первым прочитал. jsQR смотрит только область рамки в полном разрешении камеры — плотный QR ключа так читается. */
const SC = { stream: null, raf: 0, gen: 0, busy: false };
let jsqrP = null;
const loadJsQR = () => jsqrP || (jsqrP = new Promise((ok, no) => {
  if (window.jsQR) return ok(window.jsQR);
  const s = document.createElement('script'); s.src = 'vendor/jsQR.js?v=140';
  s.onload = () => window.jsQR ? ok(window.jsQR) : no(new Error('qr')); s.onerror = () => { jsqrP = null; no(new Error('qr')); };
  document.head.appendChild(s);
}));
function scanFrame(v, fr, cv, cx, J) {   // кадр под рамкой (object-fit: cover) → jsQR
  const w = v.videoWidth, h = v.videoHeight; if (!w || !h) return '';
  const vr = v.getBoundingClientRect(), k = Math.max(vr.width / w, vr.height / h);
  const ox = (vr.width - w * k) / 2, oy = (vr.height - h * k) / 2, f = fr.getBoundingClientRect();
  let side = f.width / k * 1.3, sx = (f.left - vr.left - ox) / k - f.width / k * .15, sy = (f.top - vr.top - oy) / k - f.width / k * .15;
  side = Math.min(side, w, h); sx = Math.max(0, Math.min(w - side, sx)); sy = Math.max(0, Math.min(h - side, sy));
  const out = Math.round(Math.min(side, 640));   // QR ключа (~100 модулей) уверенно читается уже с 330 px; больше — только медленнее
  cv.width = cv.height = out; cx.drawImage(v, sx, sy, side, side, 0, 0, out, out);
  const r = J(cx.getImageData(0, 0, out, out).data, out, out, { inversionAttempts: 'attemptBoth' });
  return r ? r.data : '';
}
async function appScan() {
  sheetClose();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Камера недоступна — вставьте ключ', 'alert'); return appPaste(); }
  const my = ++SC.gen, jq = loadJsQR().catch(() => null);
  let box = $('#scan'); if (!box) { box = document.createElement('div'); box.id = 'scan'; document.body.appendChild(box); }
  box.className = '';
  box.innerHTML = `<video playsinline muted autoplay></video>
    <div class="sc-frame"><i></i><i></i><i></i><i></i><b class="sc-line"></b></div>
    <button class="round sc-x" data-act="scan-close" aria-label="Закрыть">${ic('x')}</button><div class="sc-t">QR-код ключа</div>`;
  requestAnimationFrame(() => box.classList.add('open')); haptic();
  let st;
  try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
  catch (e) { if (SC.gen === my) { scanClose(); toast('Нет доступа к камере', 'alert'); } return; }
  if (SC.gen !== my) { st.getTracks().forEach(t => t.stop()); return; }   // закрыли, пока спрашивали разрешение
  SC.stream = st;
  try { await st.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { /* камера без автофокуса */ }
  const v = $('video', box); v.srcObject = st; try { await v.play(); } catch (e) { /* muted autoplay */ }
  box.classList.add('live');
  let det = null; try { if ('BarcodeDetector' in window) det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { /* нет */ }
  const J = await jq, fr = $('.sc-frame', box), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  if (SC.gen !== my) return;
  if (!det && !J) { scanClose(); toast('Сканер недоступен — вставьте ключ', 'alert'); return appPaste(); }
  let last = 0;
  const tick = async t => {
    if (SC.gen !== my) return;
    if (t - last > 220 && v.readyState >= 2 && !SC.busy) {
      last = t; SC.busy = true;
      let raw = '';
      if (det) try { const r = await det.detect(v); raw = r.length ? r[0].rawValue : ''; } catch (e) { det = null; }   // модуль не скачан — дальше один jsQR
      if (!raw && J && SC.gen === my) try { raw = scanFrame(v, fr, cv, cx, J); } catch (e) { /* кадр не готов */ }
      SC.busy = false;
      if (raw && SC.gen === my) {
        box.classList.add('hit'); haptic('ok');
        await new Promise(res => setTimeout(res, 320)); scanClose();
        toast('Проверяем ключ…', 'key');
        try { await appKeyGo(raw); } catch (e) { fail(e); }
        return;
      }
    }
    SC.raf = requestAnimationFrame(tick);
  };
  SC.raf = requestAnimationFrame(tick);
}
function scanClose() {
  SC.gen++; cancelAnimationFrame(SC.raf); SC.busy = false;
  if (SC.stream) { SC.stream.getTracks().forEach(t => t.stop()); SC.stream = null; }
  const box = $('#scan'); if (!box) return;
  box.classList.remove('open'); setTimeout(() => { if (!box.classList.contains('open')) { box.innerHTML = ''; box.className = ''; } }, 320);
}
async function appLoginRaw(path, opts) {   // вход идёт мимо api(): без токена и с понятной ошибкой
  const r = await fetch(SRV(path), Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts));
  let d = {}; try { d = await r.json(); } catch (e) { /* не json */ }
  if (!r.ok || d.error) throw new Error(d.error || 'Нет связи с сервером');
  return d;
}
function appSignedIn(token) { clearTimeout(apPollT); NATIVE.setToken(token); haptic('ok'); location.reload(); }
function appPoll(nonce, until) {
  clearTimeout(apPollT);
  if (Date.now() > until) return;
  apPollT = setTimeout(async () => {
    try { const d = await appLoginRaw('/app/poll?nonce=' + encodeURIComponent(nonce)); if (d.token) return appSignedIn(d.token); if (d.state === 'no' || d.state === 'gone') return; }
    catch (e) { /* связь мигнула — пробуем дальше */ }
    appPoll(nonce, until);
  }, document.hidden ? 4000 : 1500);
}
/* выйти: токен телефона гасится на сервере, VPN выключается, снова экран входа */
const appOutRow = () => `<div class="group ap-out">${row(['x', 'dng'], 'Выйти из приложения', '', '', 'ap-out')}</div>`;
function appHomeBack() { S.loginSim = false; if (S.meSaved) { S.me = S.meSaved; S.meSaved = null; } renderTabs(); go(isAdm() ? 'today' : 'home', true); }
/* превью APK: прощёлкать экраны и состояния (подписка демо-клиента — по-настоящему, VPN и вход — для примера) */
const AP_VPN = [['off', 'Выключен'], ['connecting', 'Подключение…'], ['on', 'Включён'], ['quiet', 'Сервер не отвечает'], ['error', 'Не удалось подключиться']];
async function appScreens() {
  if (!S.me) return toast('Сначала войдите', 'alert');
  const demoUrl = S.app && S.app.admin ? '/api/admin/demo' : S.me.user.id === 1 ? '/api/app/demo' : '';
  let d = null; if (demoUrl) try { d = await api(demoUrl); } catch (e) { /* без подписки */ }
  const cur = S.vpnSim || '';
  sheet(`<h2>Экраны приложения</h2>
    <div class="cap">Первый запуск</div><div class="group">
      ${row(['shield', 'acc'], 'Без входа · нет подписки', '', '', 'ap-sim-guest')}${row('key', 'У меня есть ключ', '', '', 'ap-key')}${row('qr', 'Сканер QR-кода', '', '', 'ap-scan')}
      ${row('eye', 'Интро', '', '', 'pv-intro')}</div>
    ${d ? `<div class="cap">Подписка демо-клиента</div><div class="group">${Object.entries(d.states).filter(([k]) => !/^banks/.test(k))
      .map(([k, t]) => row(k === d.state ? ['check', 'acc'] : 'phone', t, '', '', 'ap-sim-sub', `data-k="${k}" data-u="${demoUrl}"`)).join('')}</div>` : ''}
    <div class="cap">VPN</div><div class="group">${AP_VPN.map(([k, t]) => row(k === cur ? ['check', 'acc'] : 'power', t, '', '', 'ap-sim-vpn', `data-k="${k}"`)).join('')}
      ${cur ? row('x', 'Настоящее состояние', '', '', 'ap-sim-vpn', 'data-k=""') : ''}</div>
    <div class="cap">Прочее</div><div class="group">
      ${row('alert', 'Нет связи с сервером', '', '', 'ap-sim-off')}${row('phone', 'Какое это устройство?', '', '', 'ap-sim-dev')}${row('split', 'Приложения без VPN', '', '', 'ap-sim-apps')}
      ${row('bell', 'Уведомления', '', '', 'ap-sim-inbox')}${S.me.user.id === 1 && S.me.gift && S.me.gift.page ? row('globe', 'Страница подарка', 'как её откроет друг', '', 'pv-giftpage') : ''}</div>`);
}
Object.assign(A, {
  'vpn-toggle': () => vpnToggle(),
  'ap-out': () => sheet(`<h2>Выйти из приложения?</h2><p class="sub">VPN на ${KINDS[HERE].here} выключится</p>
    <div class="cta-wrap"><button class="pill danger" data-act="ap-out-go">Выйти</button></div>`),
  'ap-out-go': el => busy(el, async () => { try { await api('/api/app/logout', { method: 'POST' }); } catch (e) { /* уже недействителен */ }
    try { Object.keys(localStorage).filter(k => k.startsWith('m1:app:')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* нет */ }   // чужие данные следующему аккаунту не показываем
    NATIVE.setToken(''); location.reload(); }),
  'ap-screens': () => appScreens(),
  'ap-sim-login': el => { sheetClose(); appLogin(!!el.dataset.again, true); },
  'ap-sim-guest': el => busy(el, async () => { const pub = await appLoginRaw('/app/public'); sheetClose();
    if (!S.meSaved) S.meSaved = S.me; S.me = appGuestMe(pub); S.loginSim = true; S.noCode = false; S.stack.splice(0).forEach(t => t.el.remove()); go('home', true); }),
  'ap-key': () => appKeySheet(),
  'ap-nocode': () => { S.noCode = true; haptic(); hello(() => { if (cState() === 'new' && !SH.open) A.buy(); }); },   // приветствие — и сразу тариф
  'ap-enter': () => { const p = $('#view .screen .pg'); if (p && p._send) p._send(); },
  'ap-scan': () => appScan(),
  'ap-paste': () => appPaste(),
  'ap-kfile': () => { const i = $('#ap-kin'); if (i) i.click(); },
  'ap-kgo': el => busy(el, () => appKeyGo($('#ap-ktx').value)),
  'ap-codes': () => { sheet(`<h2>Код входа</h2>${apCodeHtml()}`); apCodeBind();
    setTimeout(async () => { const i = $('#ap-code'); if (!i) return; i.focus();
      try {   // код скопирован на личной странице или в боте — подставляем сами, вход идёт сразу
        const c = ((await navigator.clipboard.readText()) || '').replace(/\D/g, '');
        if (c.length === 6 && !i.value) { i.value = c; i.dispatchEvent(new Event('input')); }
      } catch (e) { /* буфер не дали — введёт сам */ }
    }, 350); },
  'scan-close': () => scanClose(),
  'ap-sim-sub': el => busy(el, async () => { await api(el.dataset.u, { body: { state: el.dataset.k } }); sheetClose(); haptic('ok'); await appMe(); appHomeBack(); }),
  'ap-sim-vpn': el => { const k = el.dataset.k; sheetClose();
    if (!k) { S.vpnSim = null; S.vpn = appJ('vpnState', { state: 'off' }); }
    else { S.vpnSim = k; const now = Date.now();
      S.vpn = k === 'quiet' ? { state: 'on', since: now - 20000, hs: 0 } : k === 'on' ? { state: 'on', since: now - 754000, hs: now }
        : k === 'error' ? { state: k, since: 0, err: 'Сначала отключите AmneziaVPN' } : { state: k, since: 0 };
      if (k === 'error') toast(S.vpn.err, 'alert'); }
    S.stack.splice(0).forEach(t => t.el.remove()); syncBack(); appHomeBack(); },
  'ap-sim-off': () => { sheetClose(); setTimeout(() => toast('Нет связи с сервером', 'alert'), 300); },
  'ap-sim-dev': () => { sheetClose(); setTimeout(() => appDevPick(true), 320); },
  'ap-sim-apps': () => { sheetClose(); setTimeout(() => push(pgApps), 320); },
  'ap-sim-inbox': () => { sheetClose(); setTimeout(() => push(pgInbox), 320); },
  'ap-open': () => push(pgApps),
  'ap-tog': el => { const s = $('.switch', el), on = s.classList.toggle('on'), r = $('.ap-ru', el); if (r) r.classList.toggle('on', on); hapticSel(); apSave(el); },
  'ap-all': el => { const g = el.closest('.cap').nextElementSibling; $$('.switch, .ap-ru', g).forEach(s => s.classList.add('on')); haptic('ok'); apSave(g); },
  'ap-dev': el => busy(el, async () => {
    const id = el.dataset.id, body = id === 'new' ? { add: (KINDS[HERE] || KINDS.phone).t } : { id: +id };   // в Windows-клиенте — «Компьютер»
    const d = await api('/api/app/device', { body });
    S.app = Object.assign({}, S.app, { device: d.device, choose: false, bound: true }); LS.set('myDev', d.device); memoSet('/api/app/info', S.app);
    sheetClose(); if (id === 'new') await appMe(); repaint(); vpnToggle(true);
  }),
  'ap-tg': el => busy(el, async () => {
    const inf = appJ('info', {}), d = await appLoginRaw('/app/nonce', { method: 'POST', body: JSON.stringify({ name: inf.model || '' }) });
    PF.openLink(d.url); appPoll(d.nonce, Date.now() + 600000);
  }),
  'ap-code': el => busy(el, async () => {
    const code = ($('#ap-code').value || '').replace(/\D/g, '');
    if (code.length !== 6) throw new Error('Введите 6 цифр из бота');
    const inf = appJ('info', {}), d = await appLoginRaw('/app/login', { method: 'POST', body: JSON.stringify({ code, name: inf.model || '' }) });
    appSignedIn(d.token);
  }),
});

function pvBar() { /* полоса превью сверху: чья роль, состояние демо-клиента, выход в рабочую версию */
  if (!PREVIEW) return;
  document.body.classList.add('pv');
  const b = document.createElement('div'); b.id = 'pv';
  b.innerHTML = `<span class="pv-tag">Превью</span>
    <div class="seg pv-seg">${[['admin', 'Админ'], ['client', 'Клиент']].map(([k, t]) => `<button class="${(VIEW_AS ? 'client' : 'admin') === k ? 'on' : ''}" data-act="pv-as" data-k="${k}">${t}</button>`).join('')}</div>
    ${VIEW_AS && !APP ? `<button class="pv-btn" data-act="pv-state">${ic('gear', 'xs')}Состояние</button>` : ''}
    ${APP ? `<button class="pv-btn" data-act="ap-screens">${ic('phone', 'xs')}Экраны</button>` : ''}
    ${!APP && !PAGES ? `<button class="pv-btn" data-act="pv-pages" aria-label="Версия с GitHub Pages">${ic('globe', 'xs')}GitHub</button>` : ''}
    ${APP || PAGES ? '' : `<button class="pv-btn" data-act="pv-exit" aria-label="Рабочая версия">${ic('x', 'xs')}</button>`}`;   // APK превью из превью не уходит: рабочая версия — отдельный APK
  document.body.appendChild(b);
}
(async function init() {
  pvBar();
  if (tg) {
    try { tg.ready(); tg.expand(); tg.setHeaderColor('#08080a'); tg.setBackgroundColor('#08080a'); tg.disableVerticalSwipes && tg.disableVerticalSwipes();
      // на телефоне — на весь экран, как приложение (шапка Telegram поверх, отступы — --tg-content-safe-area-inset-*);
      // на компьютере не трогаем: там «весь экран» = весь монитор
      if (/^(ios|android)$/.test(tg.platform) && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')) {
        if (!tg.isFullscreen) tg.requestFullscreen();
        tg.setBottomBarColor && tg.setBottomBarColor('#08080a');
      }
      tg.BackButton.onClick(backAct);
    } catch (e) { /* старый клиент */ }
  }
  ptrInit(); swbInit();
  if (APP) appInit();
  $('#view').innerHTML = `<div class="screen"><div class="skel" style="height:300px;margin-top:60px"></div><div class="skel"></div><div class="skel"></div></div>`;
  try {
    // APK без входа — сразу главный экран: «0 дней», «Подключить VPN» (тариф), «У меня есть ключ»; вход — когда понадобится
    if (APP && !PF.token()) await appGuest(); else if (APP) await appMe(); else await reloadMe();
    let RQ = QS;   // APK: открыли нажатием на уведомление — куда, говорит натив (страницу грузим всегда одну и ту же)
    if (APP && !QS.get('open')) { const t = ntNative('takeOpen'); if (t) RQ = new URLSearchParams(t); }
    const open = RQ.get('open'), adm = isAdm();
    go(adm ? 'today' : 'home', true);
    const INTRO_LIVE = false;   // интро-ролик (значки по тезисам: «Звонки снова проходят»…) убран — решение владельца 04.12
    // интро — один раз: новому (ещё без ключа) — сразу, чем мы отличаемся; у кого ключ уже есть — после того, как VPN заработал,
    // а не между подарком и первым включением
    const inSt = adm ? '' : cState();
    if (INTRO_LIVE && !adm && !open && !LS.get(INTRO_KEY) && (inSt === 'new' || inSt === 'ok') && !appStartOn()) introOpen();
    if (open === 'connect' && !adm && cState() === 'fresh') flowStart();
    else if (open === 'split' && !adm && S.me.split.has_file) splitSheet();
    else if (open === 'support') push(pgSupport);
    else if (open === 'guide') guideOpen(RQ.get('slug'));
    else if (open === 'thread' && adm) { go('chats', true); push(pgThread(RQ.get('id'))); }
    else if (open === 'giftpay' && !adm) gpOpen(RQ.get('to'));   // подарочный срок: «подарок готов — отправьте» / «продлить подарок»
    if (APP) ntRoute(RQ, false);   // ?open=inbox и отметка «прочитано» у уведомления, по которому открыли
    setTimeout(() => bootReport(), 1200);
    if (PAGES && API_BASE) try { localStorage.setItem('apiBase', API_BASE); } catch (e) { /* без хранилища */ }
  } catch (e) {
    setTimeout(() => bootReport(e.message || 'error'), 300);
    if (APP && e.auth) {   // телефон вышел из аккаунта (токен погашен) — снова главный экран без входа
      try { NATIVE.setToken(''); await appGuest(); go('home', true); setTimeout(() => toast('Войдите ещё раз', 'key'), 500); return; } catch (e2) { return appLogin(true); }
    }
    if (!e.auth) { const bc = await beaconCheck(true); if (bc === 'move' || bc === 'down') return; }   // маяк: переехали или неполадки
    $('#view').innerHTML = `<div class="screen"><div class="empty" style="margin-top:30vh">${ic('alert')}<b>Не удалось открыть</b>${esc(e.message)}</div></div>`;
  }
})();
