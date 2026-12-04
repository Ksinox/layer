/* Сайты мимо VPN (раздельное туннелирование по аккаунту) и «Соединения». Отдельный файл, грузится после app.js
   и пользуется его общими функциями (push, sheet, row, ic, api, toast, A…). Сервер — bot/sites.py.

   Слои: «наш» общий список + «свой» (сайты, адреса, файлы человека — привязаны к аккаунту и приходят на все его
   устройства: Android, Windows) − записи общего списка, которые человек вернул в VPN для себя.
   Добавление: сайт → сервер находит сопутствующие адреса (логика AmneziaSplit) → человек отмечает нужное → «Добавить».
   Ничего не добавляется само и пачкой. iPhone/AmneziaVPN — готовый файл «наш + свой».

   «Соединения» (Windows, позже Android): что сейчас идёт и что не открывается — приложение, сайт, адрес, через VPN или
   мимо. Выбрал сайт или приложение → те же сопутствующие адреса → «Добавить». Нативная часть: LayerApp.conns(). */
(function () {
  if (typeof A === 'undefined' || typeof push !== 'function') return;   // старый app.js
  const css = `
.st-add { display: flex; gap: 10px; align-items: center; margin: 4px 0 18px; }
.st-add .field { flex: 1; margin: 0; }
.st-add .round { flex: none; width: 48px; height: 48px; }
.st-add .round.busy svg { animation: st-spin 1s linear infinite; }
@keyframes st-spin { to { transform: rotate(360deg); } }
.st-pg .group { margin-bottom: 8px; }
.st-pg .cap { margin-top: 18px; }
.st-conn { margin: 2px 0 6px; }
.st-card { width: 100%; display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: var(--r-card); border: 1px solid var(--line);
  background: radial-gradient(120% 140% at 0% 0%, rgba(184,243,60,.10), transparent 60%), var(--surface); color: inherit; font: inherit; text-align: left; transition: transform .15s; }
.st-card:active { transform: scale(.98); }
.st-card-ic { width: 42px; height: 42px; border-radius: 13px; display: grid; place-items: center; background: rgba(184,243,60,.14); color: var(--accent); flex: none;
  animation: st-glow 3s ease-in-out infinite; }
@keyframes st-glow { 50% { box-shadow: 0 0 22px rgba(184,243,60,.28); } }
.st-card-tx { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.st-card-tx b { font-size: 16px; }
.st-card-tx small { display: flex; align-items: center; gap: 6px; color: var(--dim); font-size: 13px; }
.st-card-tx small .cn-dot { width: 7px; height: 7px; }
.st-card-tx small .cn-dot.refused { margin-left: 8px; }
.st-row .tx small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-ic-sub { opacity: .55; }
.st-in { animation: st-up .38s cubic-bezier(.2,.8,.2,1) both; }
@keyframes st-up { from { opacity: 0; transform: translateY(8px); } }
.st-cand .row { min-height: 54px; }
.st-cand .tx b { word-break: break-all; }
.st-chips { display: flex; gap: 8px; overflow-x: auto; margin: 2px 0 14px; scrollbar-width: none; }
.st-chips button { flex: none; padding: 7px 14px; border-radius: 999px; background: var(--surface-2); color: var(--text-2, #aaa); font: inherit; font-size: 14px; border: 0; transition: background .2s, color .2s; }
.st-chips button.on { background: var(--accent); color: #111; }
.st-chips button .n { opacity: .7; margin-left: 6px; font-variant-numeric: tabular-nums; }
.cn-app { display: flex; align-items: center; gap: 12px; padding: 18px 4px 8px; }
.cn-av { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--surface-3); font-weight: 700; font-size: 15px; flex: none; }
.cn-app b { flex: 1; font-size: 15px; }
.cn-split { display: flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 999px; border: 0; background: rgba(184,243,60,.14); color: var(--accent); font: inherit; font-size: 13.5px; font-weight: 600; transition: transform .15s; }
.cn-split:active { transform: scale(.95); }
img.cn-av { object-fit: cover; background: none; }
.cn-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; margin-right: 2px; background: var(--accent); box-shadow: 0 0 10px var(--accent); transition: background .3s, box-shadow .3s; }
.cn-dot.direct { background: #6aa8ff; box-shadow: 0 0 10px #6aa8ff; }
.cn-dot.wait { background: #ffb23f; box-shadow: 0 0 10px #ffb23f; animation: cn-pulse 1.4s ease-in-out infinite; }
.cn-dot.refused { background: #ff4d5e; box-shadow: 0 0 10px #ff4d5e; }
@keyframes cn-pulse { 50% { opacity: .35; } }
.cn-row .tx small { font-variant-numeric: tabular-nums; }
.cn-off { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 48px 0 20px; }
.cn-off b { font-size: 17px; }
.cn-off-ic { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--dim); }
.cn-off-ic svg { width: 28px; height: 28px; }
.cn-off .pill { min-width: 180px; }
.cn-empty { text-align: center; opacity: .55; padding: 40px 0; }
.cn-empty svg { width: 34px; height: 34px; margin-bottom: 10px; }
.st-apv { display: grid; place-items: center; width: 24px; height: 24px; flex: none; }
.st-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(184,243,60,.22); border-top-color: var(--accent); animation: st-spin .8s linear infinite; }
.st-apv.ok { color: var(--accent); border-radius: 50%; background: rgba(184,243,60,.12); animation: st-pop .45s cubic-bezier(.2,.9,.3,1.35) both, st-glow 1.6s ease-in-out infinite; }
.st-apv.bad { color: var(--warn); animation: st-pop .35s ease-out both; }
.st-ap { transition: color .3s; }
.st-ap.ok { color: var(--accent); }
.st-ap.bad { color: var(--warn); }
@keyframes st-pop { from { transform: scale(.4); opacity: 0; } }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const SITES = { d: null, conns: null, filter: 'all', timer: 0 };
  const nat = (fn, ...a) => { try { return typeof NATIVE !== 'undefined' && NATIVE && typeof NATIVE[fn] === 'function' ? NATIVE[fn](...a) : undefined; } catch (e) { return undefined; } };
  const hasConns = () => typeof nat('conns') === 'string';
  const changed = () => { nat('sitesChanged'); };   // устройство заберёт новый итоговый список сразу
  const kindIc = e => e.kind === 'subnet' ? 'layers' : e.kind === 'ip' ? 'server' : 'globe';
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); };

  /* Применение на устройстве: после sitesChanged служба Windows / APK отвечают PF._sites('{"items":N,"routes":N,"ok":true}').
     У добавленных строк (у админа — у строки «Общий список»): кружок «Применяю…» → галочка «работает без VPN» на 3 с,
     нет ответа 25 с или ok:false — значок предупреждения. Старые сборки не отвечают: пока устройство ни разу не ответило
     (флаг stAck), по тайм-ауту молча возвращаем обычную строку, а не пугаем предупреждением. */
  const APPLY = { hosts: new Set(), shared: 0, st: '', t: 0 };
  const hasApply = () => typeof NATIVE !== 'undefined' && NATIVE && typeof NATIVE.sitesChanged === 'function';
  const ackSeen = () => { try { return localStorage.getItem('stAck') === '1'; } catch (e) { return false; } };
  const APPLY_TX = { ok: 'работает без VPN', bad: 'не применилось — проверьте связь' };
  function applyStart(hosts, shared) {
    clearTimeout(APPLY.t);
    applyClear();
    Object.assign(APPLY, { hosts: new Set(hosts), shared, st: 'wait' });
    APPLY.t = setTimeout(() => applyEnd(false, true), 25000);
  }
  function applyEnd(ok, timeout) {
    if (APPLY.st !== 'wait') return;
    clearTimeout(APPLY.t);
    if (!ok && timeout && !ackSeen()) { applyClear(); return; }
    APPLY.st = ok ? 'ok' : 'bad';
    haptic(ok ? 'ok' : 'err');
    applyPaint();
    if (ok) APPLY.t = setTimeout(applyClear, 3000);
  }
  function applyClear() {
    if (!APPLY.st) return;
    APPLY.st = '';
    applyPaint();
    APPLY.hosts = new Set(); APPLY.shared = 0;
  }
  PF._sites = s => {
    let j; try { j = JSON.parse(s || '{}'); } catch (e) { j = {}; }
    try { localStorage.setItem('stAck', '1'); } catch (e) { /* нет */ }
    applyEnd(!!j.ok, false);
  };
  const aOf = h => APPLY.st && APPLY.hosts.has(h) ? APPLY.st : '';
  const apSmall = (a, wait) => `<small class="st-ap ${a}">${esc(a === 'wait' ? wait : APPLY_TX[a])}</small>`;
  const apVal = a => a === 'wait' ? '<span class="val st-apv"><i class="st-spin"></i></span>'
    : `<span class="val st-apv ${a}">${ic(a === 'ok' ? 'check' : 'alert', 's')}</span>`;
  const subOf = e => e.kind === 'subnet' ? 'подсеть' : e.ips && e.ips.length ? e.ips.slice(0, 2).join(', ') + (e.ips.length > 2 ? ` +${e.ips.length - 2}` : '') : '';
  const mineRow = (e, i, anim) => {
    const a = aOf(e.host), sub = subOf(e);
    return `<button class="row st-row${anim ? ' st-in' : ''}" style="${anim ? `animation-delay:${Math.min(i, 12) * 28}ms` : ''}" data-act="st-item" data-h="${esc(e.host)}">
      <span class="ic acc">${ic(kindIc(e))}</span><span class="tx"><b>${esc(e.host)}</b>${a ? apSmall(a, 'Применяю…') : sub ? `<small>${esc(sub)}</small>` : ''}</span>
      ${a ? apVal(a) : e.src === 'file' ? `<span class="val st-ic-sub">${ic('file', 's')}</span>` : e.src === 'conn' ? `<span class="val st-ic-sub">${ic('bolt', 's')}</span>` : ''}</button>`;
  };
  const oursRow = d => {
    const a = APPLY.st && APPLY.shared ? APPLY.st : '';
    const n = d ? d.ours.count - d.off.length : 0;
    return `<button class="row" data-act="st-ours"><span class="ic">${ic('layers')}</span><span class="tx"><b>LAYER TEAM</b>${a ? apSmall(a, 'В общий список: ' + APPLY.shared)
      : d && d.off.length ? `<small>${plural(d.off.length, 'сайт', 'сайта', 'сайтов')} вы вернули в VPN</small>` : ''}</span>
      ${a ? apVal(a) : ''}${d ? `<span class="val num">${n}</span>` : ''}<span class="chev">${ic('chev', 's')}</span></button>`;
  };
  function applyPaint() {   // на месте, без перерисовки экрана (строки не мигают)
    const pg = document.querySelector('.st-pg'); if (!pg || !SITES.d) return;
    (SITES.d.mine || []).forEach(e => {
      if (!APPLY.hosts.has(e.host)) return;
      const b = [...pg.querySelectorAll('[data-act="st-item"]')].find(x => x.dataset.h === e.host);
      if (b) b.outerHTML = mineRow(e, 0, false);
    });
    const o = pg.querySelector('[data-act="st-ours"]'); if (o) o.outerHTML = oursRow(SITES.d);
  }

  /* строка на главном (вызывает app.js из extrasBlock) */
  window.pgSites = el => pgSites(el);   // вкладка «Без VPN» (design.js) открывает этот же экран
  window.sitesRow = function (stt) {
    const live = stt === 'ok' || stt === 'fresh';
    if (!live || !S.me || S.me.guest) return '';
    if (!SITES.d && !SITES.boot) {   // число своих сайтов — после первой загрузки, главный перерисуется тихо
      SITES.boot = true;
      load().then(d => { if (d.mine.length && !S.stack.length && S.tab === 'home') go('home', true); }).catch(() => {});
    }
    const n = SITES.d ? SITES.d.mine.length : 0;
    return row(['globe', n ? 'acc glow-ic' : ''], 'Сайты без VPN', '', n ? `<span class="num">${n}</span>` : '', 'st-open');
  };

  async function load() { SITES.d = await api('/api/sites'); return SITES.d; }

  /* живые числа на карточке «Соединения»: сколько идёт и сколько не открывается */
  function cnCounts() {
    const l = connsRead();
    return { all: l.length, bad: l.filter(c => c.state === 'wait' || c.state === 'refused').length };
  }
  function cnCard() {
    const n = cnCounts();
    return `<button class="st-card" data-act="cn-open"><span class="st-card-ic">${ic('bolt')}</span>
      <span class="st-card-tx"><b>Соединения</b><small><i class="cn-dot"></i><span class="num">${n.all}</span>${n.bad ? `<i class="cn-dot refused"></i><span class="num">${n.bad}</span>` : ''}</small></span>
      <span class="chev">${ic('chev', 's')}</span></button>`;
  }

  function pgSites(el) {
    const d = SITES.d;
    const mine = d ? d.mine : null;
    const r = (e, i) => mineRow(e, i, true);
    el.classList.add('st-pg');
    el.innerHTML = `<h1 class="large">Сайты без VPN</h1>
      <div class="st-add"><input class="field" id="st-q" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Сайт или адрес">
        <button class="round add" data-act="st-find" aria-label="Найти адреса">${ic('plus')}</button></div>
      ${hasConns() ? `<div class="st-conn">${cnCard()}</div>` : ''}
      ${mine === null ? '<div class="skel"></div><div class="skel"></div>' : mine.length ? `<div class="cap">Мои сайты · ${mine.length}</div><div class="group">${mine.map(r).join('')}</div>` : ''}
      <div class="cap">Общий список</div><div class="group">${oursRow(d)}</div>
      <input type="file" id="st-file" accept=".json,.txt,application/json,text/plain" hidden>`;
    // файлы — значками в шапке (загрузить свой / скачать для AmneziaVPN), без длинных строк
    const nav = el.closest('.screen') && el.closest('.screen').querySelector('.nav > span');
    if (nav) nav.outerHTML = `<div class="nav-r"><button class="round" data-act="st-import" aria-label="Загрузить свой файл">${ic('upload', 's')}</button>
      <button class="round" data-act="st-dl" aria-label="Скачать файл для AmneziaVPN">${ic('download', 's')}</button></div>`;
    const q = $('#st-q', el);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A['st-find']($('[data-act="st-find"]', el)); } });
    $('#st-file', el).addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); });
    if (!d) load().then(() => { if (el.isConnected) pgSites(el); }).catch(fail);
    // карточка «Соединения» живая, пока экран открыт
    clearTimeout(SITES.cardT);
    if (hasConns()) {
      const tick = () => { const c = $('.st-conn', el); if (!c || !el.isConnected) return; if (!SH.open) c.innerHTML = cnCard(); SITES.cardT = setTimeout(tick, 2000); };
      SITES.cardT = setTimeout(tick, 1200);
    }
  }

  /* предложение адресов: человек отмечает, что добавить */
  function candSheet(entries, src, title) {
    const fresh = entries.filter(e => !e.in_ours);
    if (!entries.length) { haptic('err'); toast('Адреса не нашлись', 'alert'); return; }
    if (!fresh.length) { haptic('ok'); toast('Уже в общем списке — идёт мимо VPN', 'check'); return; }
    SITES.cand = { entries: fresh, src };
    const r = (e, i) => `<button class="row st-in" style="animation-delay:${Math.min(i, 14) * 24}ms" data-act="st-ctog" data-i="${i}">
      <span class="ic ${e.sub ? 'st-ic-sub' : ''}">${ic(kindIc(e))}</span><span class="tx"><b>${esc(e.host)}</b><small>${esc([e.ips && e.ips.length ? e.ips.slice(0, 2).join(', ') + (e.ips.length > 2 ? ' …' : '') : '', e.note].filter(Boolean).join(' · '))}</small></span>
      <span class="switch ${e.checked ? 'on' : ''}"></span></button>`;
    const main = fresh.filter(e => !e.sub), subs = fresh.filter(e => e.sub);
    sheet(`<h2>${esc(title || fresh[0].host)}</h2><div class="st-cand">
      <div class="group">${main.map(e => r(e, fresh.indexOf(e))).join('')}</div>
      ${subs.length ? `<div class="cap">Поддомены · ${subs.length}</div><div class="group">${subs.map(e => r(e, fresh.indexOf(e))).join('')}</div>` : ''}</div>
      <div class="cta-wrap"><button class="pill" data-act="st-cadd">${ic('plus', 's')}<span class="st-cn">Добавить ${fresh.filter(e => e.checked).length}</span></button></div>`);
  }
  const candCount = () => { const b = $('#sheet .st-cn'); if (b) b.textContent = 'Добавить ' + SITES.cand.entries.filter(e => e.checked).length; };

  async function analyze(targets, hosts, src, title, btn) {
    if (btn) { btn.classList.add('busy'); btn.disabled = true; btn.innerHTML = ic('search'); }
    try {
      const r = await api('/api/sites/analyze', { body: { targets, hosts: hosts || [] } });
      candSheet(r.entries, src, title);
    } catch (e) { fail(e); }
    if (btn) { btn.classList.remove('busy'); btn.disabled = false; btn.innerHTML = ic('plus'); }
  }

  async function importFile(f) {
    if (f.size > 5 << 20) return fail(new Error('Файл больше 5 МБ'));
    const fd = new FormData(); fd.append('file', f, f.name);
    try {
      const r = await api('/api/sites/import', { body: fd });
      haptic('ok');
      toast(r.added ? `Добавлено ${r.added}${r.dup_ours ? ` · уже в общем ${r.dup_ours}` : ''}` : r.dup_ours || r.dup_mine ? 'Всё это уже есть в списке' : 'Нечего добавить', r.added ? 'check' : 'info');
      if (r.added || r.dup_ours) { changed(); await load(); repaint(); }
    } catch (e) { fail(e); }
  }

  function pgOurs(el) {
    el.innerHTML = `<h1 class="large">Общий список</h1><input class="field" id="so-q" type="search" placeholder="Поиск" autocomplete="off"><div class="so-list"><div class="skel"></div><div class="skel"></div></div>`;
    let t = 0;
    const draw = async q => {
      try {
        const r = await api('/api/sites/ours?q=' + encodeURIComponent(q || ''));
        const list = $('.so-list', el); if (!list) return;
        list.innerHTML = r.items.length ? `<div class="group">${r.items.map((x, i) => `<button class="row st-in" style="animation-delay:${Math.min(i, 12) * 22}ms" data-act="so-tog" data-h="${esc(x.host)}">
          <span class="ic">${ic(/\/\d+$/.test(x.host) ? 'layers' : /^\d+\.\d+\.\d+\.\d+$/.test(x.host) ? 'server' : 'globe')}</span><span class="tx"><b>${esc(x.host)}</b></span>
          <span class="switch ${x.off ? '' : 'on'}"></span></button>`).join('')}</div>` : `<div class="cn-empty">${ic('search')}</div>`;
      } catch (e) { fail(e); }
    };
    $('#so-q', el).addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => draw(e.target.value.trim()), 250); });
    draw('');
  }

  /* ---------------- Соединения ---------------- */
  /* соединения одного сайта сводим в строку: худшее состояние сверху (не пускает > не отвечает > идёт), ×N */
  function connsRead() {
    let raw; try { raw = JSON.parse(nat('conns') || '[]'); } catch (e) { raw = []; }
    const rank = { refused: 0, wait: 1, ok: 2 }, by = {};
    raw.forEach(c => {
      if (/^LAYER TEAM/.test(c.app || '')) return;   // служебное: само приложение и его сервер
      const k = (c.app || '?') + '|' + (c.host || c.ip);
      const x = by[k];
      if (!x) by[k] = Object.assign({}, c, { k, n: 1 });
      else { x.n++; if ((rank[c.state] ?? 2) < (rank[x.state] ?? 2)) x.state = c.state; if (c.route !== 'direct') x.route = c.route; }
    });
    return Object.values(by);
  }
  const cnState = c => c.state === 'refused' ? 'refused' : c.state === 'wait' ? 'wait' : c.route === 'direct' ? 'direct' : '';
  const isBad = c => c.state === 'wait' || c.state === 'refused';
  // «Мимо VPN» показываем там, где устройство видит такие соединения (Windows); Android видит только туннель
  const cnFilters = () => [['all', 'Все'], ['bad', 'Не открываются']].concat(WIN ? [['vpn', 'VPN'], ['direct', 'Мимо']] : []);
  const cnPass = f => c => f === 'all' || (f === 'bad' ? isBad(c) : f === 'direct' ? c.route === 'direct' : c.route !== 'direct');
  function pgConns(el) {
    const all = connsRead();
    SITES.conns = all;
    const list = all.filter(cnPass(SITES.filter));
    const apps = {};
    list.forEach(c => { (apps[c.app || '?'] = apps[c.app || '?'] || []).push(c); });
    const names = Object.keys(apps).sort((a, b) => apps[b].filter(isBad).length - apps[a].filter(isBad).length || apps[b].length - apps[a].length || a.localeCompare(b));
    const rank = { refused: 0, wait: 1, ok: 2 };
    const stTxt = c => c.state === 'refused' ? 'не пускает' : c.state === 'wait' ? 'не отвечает' : c.route === 'direct' ? 'мимо VPN' : '';
    const first = !el.dataset.cn;   // плавное появление — только при открытии экрана, обновления раз в 2 с без мигания
    const rowC = (c, i) => `<button class="row cn-row${first ? ' st-in' : ''}" style="${first ? `animation-delay:${Math.min(i, 10) * 20}ms` : ''}" data-act="cn-one" data-k="${esc(c.k)}">
      <span class="cn-dot ${cnState(c)}"></span><span class="tx"><b>${esc(c.host || c.ip)}</b><small>${esc([stTxt(c), c.host ? c.ip : ''].filter(Boolean).join(' · '))}</small></span>
      ${c.n > 1 ? `<span class="val num">×${c.n}</span>` : ''}</button>`;
    const av = n => { const c = apps[n][0]; return c.pkg ? `<img class="cn-av" src="/__appicon/${encodeURIComponent(c.pkg)}" alt="">` : `<span class="cn-av">${esc((n[0] || '?').toUpperCase())}</span>`; };
    let k = 0;
    const vpnOff = !WIN && (() => { try { return JSON.parse(nat('vpnState') || '{}').state !== 'on'; } catch (e) { return true; } })();
    const body = vpnOff ? `<div class="cn-off st-in"><span class="cn-off-ic">${ic('power')}</span><b>VPN выключен</b>
        <button class="pill" data-act="cn-on">${ic('power', 's')}<span>Включить</span></button></div>` : names.length ? names.map(n => {
      const rows = apps[n].sort((a, b) => (rank[a.state] ?? 2) - (rank[b.state] ?? 2) || (a.host || a.ip).localeCompare(b.host || b.ip));
      const canSplit = rows.some(c => c.route !== 'direct');
      return `<div class="cn-app">${av(n)}<b>${esc(n)}</b>${canSplit ? `<button class="cn-split" data-act="cn-app" data-app="${esc(n)}">${ic('split', 's')}<span>Мимо VPN</span></button>` : ''}</div>
        <div class="group">${rows.map(c => rowC(c, k++)).join('')}</div>`;
    }).join('') : `<div class="cn-empty">${ic(SITES.filter === 'bad' ? 'check' : 'bolt')}</div>`;
    const sc = el.closest('.screen'); const y = sc ? sc.scrollTop : 0;
    const html = `<h1 class="large">Соединения</h1><div class="st-chips">${cnFilters().map(([f, t]) => `<button class="${SITES.filter === f ? 'on' : ''}" data-act="cn-f" data-f="${f}">${t}<span class="n">${all.filter(cnPass(f)).length}</span></button>`).join('')}</div>${body}`;
    if (el._cnHtml !== html) { el.innerHTML = html; el._cnHtml = html; el.dataset.cn = '1'; if (sc) sc.scrollTop = y; }
    clearTimeout(SITES.timer);
    const again = () => { if (!el.isConnected) return; if (SH.open) { SITES.timer = setTimeout(again, 2000); return; } pgConns(el); };
    SITES.timer = setTimeout(again, 2000);
  }
  // базовый домен: «мимо VPN» для сайта целиком (поддомены найдёт сервер)
  const baseOf = h => { const p = h.split('.'); return p.length > 2 && ['co', 'com', 'net', 'org', 'msk', 'spb'].includes(p[p.length - 2]) ? p.slice(-3).join('.') : p.slice(-2).join('.'); };

  Object.assign(A, {
    'st-open': () => { push(pgSites); },
    'st-find': btn => {
      const v = ($('#st-q') || {}).value || '';
      const t = v.split(/[\s,;]+/).filter(Boolean).slice(0, 10);
      if (!t.length) { const q = $('#st-q'); if (q) q.focus(); return; }
      analyze(t, [], 'manual', t.join(', '), btn);
    },
    'st-ctog': b => { const e = SITES.cand.entries[+b.dataset.i]; e.checked = !e.checked; $('.switch', b).classList.toggle('on', e.checked); hapticSel(); candCount(); },
    'st-cadd': async b => {
      const list = SITES.cand.entries.filter(e => e.checked);
      if (!list.length) { sheetClose(); return; }
      b.disabled = true;
      try {
        const r = await api('/api/sites/add', { body: { entries: list.map(e => ({ host: e.host, ips: e.ips, note: e.note })), src: SITES.cand.src } });
        sheetClose(); haptic('ok'); toast(r.added ? r.shared ? 'Общий список: +' + r.added : 'Мимо VPN: ' + plural(r.added, 'запись', 'записи', 'записей') : 'Уже в списке', 'check');
        if (r.added && hasApply()) applyStart(r.shared ? [] : list.map(e => e.host), r.shared ? r.added : 0);   // до changed(): ответ устройства может прийти сразу
        changed(); const q = $('#st-q'); if (q) q.value = '';
        await load(); repaint();
      } catch (e) { b.disabled = false; fail(e); }
    },
    'st-item': b => {
      const h = b.dataset.h, e = (SITES.d.mine || []).find(x => x.host === h); if (!e) return;
      sheet(`<h2>${esc(h)}</h2><div class="group">${e.ips && e.ips.length ? row(kindIc(e), esc(e.ips.join(', ')), '', '') : ''}${e.note ? row('info', esc(e.note), '', '') : ''}</div>
        <div class="cta-wrap"><button class="pill dng" data-act="st-del" data-h="${esc(h)}">${ic('trash', 's')}<span>Вернуть в VPN</span></button></div>`);
    },
    'st-del': async b => {
      try { await api('/api/sites/remove', { body: { hosts: [b.dataset.h] } }); sheetClose(); haptic('ok'); changed(); await load(); repaint(); } catch (e) { fail(e); }
    },
    'st-ours': () => push(pgOurs),
    'so-tog': async b => {
      const sw = $('.switch', b), on = !sw.classList.contains('on');
      sw.classList.toggle('on', on); hapticSel();
      try { await api('/api/sites/off', { body: { host: b.dataset.h, off: !on } }); changed(); SITES.d = null; } catch (e) { sw.classList.toggle('on', !on); fail(e); }
    },
    'st-import': () => { const f = $('#st-file'); if (f) f.click(); },
    'st-dl': async () => {
      try { const r = await api('/api/sites/link', { body: {} }); PF.download(r.url, r.name); haptic('ok'); } catch (e) { fail(e); }
    },
    'cn-open': () => { SITES.filter = 'all'; push(pgConns); },
    'cn-on': () => { haptic('medium'); nat('connect'); },
    'cn-f': b => { SITES.filter = b.dataset.f; hapticSel(); const pg = b.closest('.pg'); if (pg) pgConns(pg); },
    'cn-one': b => {
      const c = (SITES.conns || []).find(x => x.k === b.dataset.k); if (!c) return;
      const t = c.host ? baseOf(c.host) : c.ip;
      const stTxt = { refused: 'Не пускает', wait: 'Не отвечает', ok: c.route === 'direct' ? 'Мимо VPN' : 'Через VPN' }[c.state] || '';
      sheet(`<h2>${esc(c.host || c.ip)}</h2><div class="group">${row(['bolt', c.state === 'ok' ? 'acc' : 'warn'], esc(stTxt), esc(c.app || ''), '')}${row('server', esc(c.ip + (c.port ? ':' + c.port : '')), c.n > 1 ? esc('соединений: ' + c.n) : '', '')}</div>
        ${c.route === 'direct' ? '' : `<div class="cta-wrap"><button class="pill" data-act="cn-go" data-t="${esc(t)}" data-h="${esc(c.host || '')}">${ic('split', 's')}<span>Мимо VPN</span></button></div>`}`);
    },
    'cn-go': b => { sheetClose(); setTimeout(() => analyze([b.dataset.t], b.dataset.h ? [b.dataset.h] : [], 'conn', b.dataset.t), 280); },
    'cn-app': b => {
      // приложение целиком: все его сайты и адреса, кроме уже идущих мимо VPN
      const list = (SITES.conns || []).filter(c => (c.app || '?') === b.dataset.app && c.route !== 'direct');
      const hosts = [...new Set(list.map(c => c.host).filter(Boolean))];
      const targets = [...new Set(hosts.map(baseOf))].concat([...new Set(list.filter(c => !c.host).map(c => c.ip))]).slice(0, 10);
      if (!targets.length) { toast('Всё уже идёт мимо VPN', 'check'); return; }
      analyze(targets, hosts, 'conn', b.dataset.app);
    },
  });
})();
