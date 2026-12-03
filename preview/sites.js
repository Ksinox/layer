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
.cn-app { display: flex; align-items: center; gap: 12px; padding: 14px 4px 6px; }
.cn-av { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--surface-3); font-weight: 700; font-size: 15px; flex: none; }
.cn-app b { flex: 1; font-size: 15px; }
.cn-app .round { width: 36px; height: 36px; }
.cn-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; margin-right: 2px; background: var(--accent); box-shadow: 0 0 10px var(--accent); transition: background .3s, box-shadow .3s; }
.cn-dot.direct { background: #6aa8ff; box-shadow: 0 0 10px #6aa8ff; }
.cn-dot.wait { background: #ffb23f; box-shadow: 0 0 10px #ffb23f; animation: cn-pulse 1.4s ease-in-out infinite; }
.cn-dot.refused { background: #ff4d5e; box-shadow: 0 0 10px #ff4d5e; }
@keyframes cn-pulse { 50% { opacity: .35; } }
.cn-row .tx small { font-variant-numeric: tabular-nums; }
.cn-empty { text-align: center; opacity: .55; padding: 40px 0; }
.cn-empty svg { width: 34px; height: 34px; margin-bottom: 10px; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const SITES = { d: null, conns: null, filter: 'all', timer: 0 };
  const nat = (fn, ...a) => { try { return typeof NATIVE !== 'undefined' && NATIVE && typeof NATIVE[fn] === 'function' ? NATIVE[fn](...a) : undefined; } catch (e) { return undefined; } };
  const hasConns = () => typeof nat('conns') === 'string';
  const changed = () => { nat('sitesChanged'); };   // устройство заберёт новый итоговый список сразу
  const kindIc = e => e.kind === 'subnet' ? 'layers' : e.kind === 'ip' ? 'server' : 'globe';
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); };

  /* строка на главном (вызывает app.js из extrasBlock) */
  window.sitesRow = function (stt) {
    const live = stt === 'ok' || stt === 'fresh';
    if (!live || !S.me || S.me.guest) return '';
    if (!SITES.d && !SITES.boot) {   // число своих сайтов — после первой загрузки, главный перерисуется тихо
      SITES.boot = true;
      load().then(d => { if (d.mine.length && !S.stack.length && S.tab === 'home') go('home', true); }).catch(() => {});
    }
    const n = SITES.d ? SITES.d.mine.length : 0;
    return row(['split', n ? 'acc glow-ic' : ''], 'Сайты мимо VPN', '', n ? `<span class="num">${n}</span>` : '', 'st-open');
  };

  async function load() { SITES.d = await api('/api/sites'); return SITES.d; }

  function pgSites(el) {
    const d = SITES.d;
    const mine = d ? d.mine : null;
    const r = (e, i) => `<button class="row st-row st-in" style="animation-delay:${Math.min(i, 12) * 28}ms" data-act="st-item" data-h="${esc(e.host)}">
      <span class="ic ${e.in_ours ? '' : 'acc'}">${ic(kindIc(e))}</span><span class="tx"><b>${esc(e.host)}</b>${e.ips && e.ips.length ? `<small>${esc(e.ips.slice(0, 3).join(', '))}${e.ips.length > 3 ? ' …' : ''}</small>` : ''}</span>
      ${e.src === 'file' ? `<span class="val st-ic-sub">${ic('file', 's')}</span>` : e.src === 'conn' ? `<span class="val st-ic-sub">${ic('bolt', 's')}</span>` : ''}</button>`;
    el.innerHTML = `<h1 class="large">Сайты мимо VPN</h1>
      <div class="st-add"><input class="field" id="st-q" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Сайт или адрес">
        <button class="round" data-act="st-find" aria-label="Найти адреса">${ic('plus')}</button></div>
      ${mine === null ? '<div class="skel"></div><div class="skel"></div>' : mine.length ? `<div class="cap">Свои · ${mine.length}</div><div class="group">${mine.map(r).join('')}</div>` : ''}
      <div class="group">
        ${hasConns() ? row(['bolt', 'acc'], 'Соединения', '', '', 'cn-open') : ''}
        ${row('layers', 'Общий список LAYER TEAM', '', d ? `<span class="num">${d.ours.count - d.off.length}</span>` : '', 'st-ours')}
      </div>
      <div class="group">
        ${row('upload', 'Загрузить свой файл', '', '', 'st-import')}
        ${row('download', 'Файл для AmneziaVPN', '', '', 'st-dl')}
      </div>
      <input type="file" id="st-file" accept=".json,.txt,application/json,text/plain" hidden>`;
    const q = $('#st-q', el);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A['st-find']($('[data-act="st-find"]', el)); } });
    $('#st-file', el).addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); });
    if (!d) load().then(() => { if (el.isConnected) pgSites(el); }).catch(fail);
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
  function connsRead() { try { return JSON.parse(nat('conns') || '[]'); } catch (e) { return []; } }
  const cnState = c => c.state === 'refused' ? 'refused' : c.state === 'wait' ? 'wait' : c.route === 'direct' ? 'direct' : '';
  const CN_F = [['all', 'Все'], ['bad', 'Не открываются'], ['vpn', 'Через VPN'], ['direct', 'Мимо VPN']];
  function pgConns(el) {
    const all = connsRead();
    SITES.conns = all;
    const pass = c => SITES.filter === 'all' || (SITES.filter === 'bad' ? c.state === 'wait' || c.state === 'refused' : SITES.filter === 'direct' ? c.route === 'direct' : c.route !== 'direct');
    const cnt = f => all.filter(c => f === 'all' || (f === 'bad' ? c.state === 'wait' || c.state === 'refused' : f === 'direct' ? c.route === 'direct' : c.route !== 'direct')).length;
    const list = all.filter(pass);
    const apps = {};
    list.forEach(c => { (apps[c.app || '?'] = apps[c.app || '?'] || []).push(c); });
    const names = Object.keys(apps).sort((a, b) => apps[b].filter(c => c.state !== 'ok').length - apps[a].filter(c => c.state !== 'ok').length || a.localeCompare(b));
    const rowC = (c, i) => `<button class="row cn-row st-in" style="animation-delay:${Math.min(i, 10) * 20}ms" data-act="cn-one" data-k="${esc(c.k)}">
      <span class="cn-dot ${cnState(c)}"></span><span class="tx"><b>${esc(c.host || c.ip)}</b><small>${esc(c.host ? c.ip : '')}${c.port ? ':' + c.port : ''}</small></span></button>`;
    let k = 0;
    const body = names.length ? names.map(n => `<div class="cn-app"><span class="cn-av">${esc((n[0] || '?').toUpperCase())}</span><b>${esc(n)}</b>
        <button class="round" data-act="cn-app" data-app="${esc(n)}" aria-label="Мимо VPN">${ic('split', 's')}</button></div>
        <div class="group">${apps[n].map(c => rowC(c, k++)).join('')}</div>`).join('') : `<div class="cn-empty">${ic('bolt')}</div>`;
    const sc = el.closest('.screen'); const y = sc ? sc.scrollTop : 0;
    el.innerHTML = `<h1 class="large">Соединения</h1><div class="st-chips">${CN_F.map(([f, t]) => `<button class="${SITES.filter === f ? 'on' : ''}" data-act="cn-f" data-f="${f}">${t}<span class="n">${cnt(f)}</span></button>`).join('')}</div>${body}`;
    if (sc) sc.scrollTop = y;
    clearTimeout(SITES.timer);
    SITES.timer = setTimeout(() => { if (el.isConnected && !SH.open) pgConns(el); else if (el.isConnected) SITES.timer = setTimeout(() => el.isConnected && pgConns(el), 2000); }, 2000);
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
        sheetClose(); haptic('ok'); toast(r.added ? 'Мимо VPN: ' + plural(r.added, 'запись', 'записи', 'записей') : 'Уже в списке', 'check');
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
    'cn-f': b => { SITES.filter = b.dataset.f; hapticSel(); const pg = b.closest('.pg'); if (pg) pgConns(pg); },
    'cn-one': b => {
      const c = (SITES.conns || []).find(x => x.k === b.dataset.k); if (!c) return;
      const t = c.host ? baseOf(c.host) : c.ip;
      const stTxt = { refused: 'Не пускает', wait: 'Не отвечает', ok: c.route === 'direct' ? 'Мимо VPN' : 'Через VPN' }[c.state] || '';
      sheet(`<h2>${esc(c.host || c.ip)}</h2><div class="group">${row(['bolt', c.state === 'ok' ? 'acc' : 'warn'], esc(stTxt), esc(c.app || ''), '')}${row('server', esc(c.ip + (c.port ? ':' + c.port : '')), '', '')}</div>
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
