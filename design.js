/* Новый дизайн (макет vpn-mockups/app-nav.html, «главный экран K + вкладки снизу»). Отдельный файл, грузится после
   app.js и sites.js и пользуется их общими функциями (go, push, row, ic, S, A, LS, vpnToggle…).

   Каркас: у всех внизу вкладки. Клиент — «VPN», «Без VPN», «Подписка», «Ещё»; админ — «VPN», «Без VPN», «Сегодня»,
   «Клиенты», «Чаты» (рассылка и настройки — строками на «Сегодня»). Первая вкладка у всех одна: кольцо со знаком,
   дни — кружок на конце дуги, кнопка «Включить / Подключаюсь… / Выключить». Экран не листается.
   Состояние VPN — на <body data-vs="off|connecting|on">: от него светятся кольцо, знак в шапке и вкладка «VPN». */
(function () {
  if (typeof scrHome !== 'function' || typeof go !== 'function' || typeof SCREENS === 'undefined') return;   // старый app.js
  // только в программах, где VPN включается кнопкой (APK, LayerTeam.exe). В мини-аппе Telegram и в браузере включить нечего —
  // там прежний дизайн app.js (владелец 04.12: «в миниапе вкладку вкл впн не нужно… наш тот дизайн подойдет»)
  if (!APP) return;
  document.body.classList.add('kd');

  /* ---------- самообновление: APK и LayerTeam.exe держат страницу в памяти днями, а выкаченную версию человек должен
     получить сам, без переустановки и без «закройте и откройте». Раз в 10 минут и при каждом возврате в приложение
     сверяем метки всех скриптов и стилей (app.js, sites.js, design.js, app.css, design.css — выкат одного CSS тоже дойдёт)
     в свежей странице; вышла новая — перезагружаемся тихо: когда приложение свёрнуто
     или человек на главном экране без открытых окон, шторок, ввода и выбора файла (оплата скриншотом не сорвётся). ---------- */
  // «файл?v=метка» (метка — 8 знаков md5); снимок страницы — сейчас, до подгружаемых позже скриптов (three.min.js?v=158 и т. п.)
  const tagsOf = src => (src.match(/[\w.-]+\.(?:js|css)\?v=[0-9a-f]{8}\b/g) || []).sort().join(' ');
  const MY = tagsOf([...document.querySelectorAll('script[src], link[rel=stylesheet][href]')].map(e => e.getAttribute('src') || e.getAttribute('href')).join(' '));
  let upReady = false, upBusy = false, upHidAt = 0;
  const upCalm = () => !S.stack.length && !(typeof SH !== 'undefined' && SH.open) && !document.querySelector('#flow.open, #guide.open, #gsend.open, #intro.open, #zoom.open, #scan.open, #sheet.open') && !(S.vpn && S.vpn.state === 'connecting')
    && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) && !(typeof payFile !== 'undefined' && payFile);
  function upTry() {
    if (!upReady || !upCalm()) return;
    if (document.hidden ? Date.now() - upHidAt > 1500 : S.tab === 'home') location.reload();   // свёрнуто (не выбор файла на миг) или главный экран
  }
  async function upCheck() {
    if (upBusy || upReady || !MY) return; upBusy = true;
    try {
      const r = await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' });
      if (r.ok) { const n = tagsOf(await r.text());
        if (n && n !== MY) { upReady = true; upTry(); } }   // пусто — пришла не наша страница (ошибка, заглушка): не трогаем
    } catch (e) { /* нет сети — проверим позже */ }
    upBusy = false;
  }
  setInterval(() => { if (upReady) upTry(); else upCheck(); }, 10 * 60 * 1000);
  setInterval(() => { if (upReady) upTry(); }, 15000);   // ждём спокойного момента
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { upHidAt = Date.now(); setTimeout(upTry, 2000); } else upCheck();
  });
  setTimeout(upCheck, 30000);

  P.dots = '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>';
  P.chart = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';

  // «VPN» — главная функция, поэтому вкладка посередине (решение владельца 04.12)
  const T_CLIENT = [{ id: 'bypass', icon: 'split', label: 'Без VPN' }, { id: 'sub', icon: 'layers', label: 'Подписка' },
    { id: 'home', icon: 'power', label: 'VPN' }, { id: 'help', icon: 'chat', label: 'Помощь' }, { id: 'more', icon: 'dots', label: 'Ещё' }];
  const T_ADMIN = [{ id: 'bypass', icon: 'split', label: 'Без VPN' }, { id: 'today', icon: 'chart', label: 'Сегодня' },
    { id: 'home', icon: 'power', label: 'VPN' }, { id: 'clients', icon: 'users', label: 'Клиенты' }, { id: 'chats', icon: 'chat', label: 'Чаты' }];
  const tabsNow = () => isAdm() ? T_ADMIN : T_CLIENT;
  const EXTRA = ['news', 'settings'];   // у админа без вкладок, открываются со «Сегодня»
  const BTN = { off: 'Включить', connecting: 'Подключаюсь…', on: 'Выключить' };

  /* ---------- состояние VPN ---------- */
  function vs() {
    if (APP && appVpnOk()) { const v = S.vpn || {}; return v.state === 'on' ? 'on' : v.state === 'connecting' ? 'connecting' : 'off'; }
    if (!S.me || isAdm()) return 'off';
    const st = cState(); return ['ok', 'credit', 'grace'].includes(st) ? 'on' : 'off';   // в браузере VPN — в AmneziaVPN: «включён», пока подписка работает
  }
  function stText(s) {
    if (APP && appVpnOk()) { const a = appSt(); return s === 'on' ? a.tx : s === 'connecting' ? 'Подключение…' : S.vpn && S.vpn.state === 'error' ? `<em class="k-er">${appErr()}</em>` : 'Выключен'; }
    if (isAdm()) return 'VPN — в приложении';
    const st = cState(), sub = S.me.sub;
    if (st === 'credit') return 'Проверяем оплату';
    if (st === 'grace') return 'Подписка закончилась';
    if (st === 'expired') return S.me.user.gift_from ? 'Подарочная неделя закончилась' : 'Подписка закончилась';
    if (st === 'off') return 'Доступ приостановлен';
    if (st === 'fresh') return 'Подключите VPN';
    return sub.unlim ? 'Доступ без срока' : 'Защищён · до ' + dLong(sub.exp);
  }
  // кнопка под кольцом: в приложении — включить/выключить; в браузере — то, что сейчас нужно (подключить, продлить)
  function btnHtml(s) {
    if (APP && appVpnOk()) return `<button class="k-btn" data-act="vpn-toggle"><span class="k-bt">${BTN[s]}</span></button>`;
    if (isAdm()) return '';
    const st = cState(), sub = S.me.sub;
    if (st === 'fresh') return `<button class="k-btn" data-act="flow-start"><span class="k-bt">Подключить VPN</span></button>`;
    if (st === 'expired' || st === 'grace' || (st === 'ok' && !sub.unlim && sub.days_left <= 7)) return `<div class="k-renew">${renewBtn()}</div>`;
    if (st === 'off') return `<button class="k-btn dark" data-act="support"><span class="k-bt">Написать в поддержку</span></button>`;
    return '';
  }

  /* ---------- вкладки ---------- */
  // вкладки — когда есть что показывать: у гостя APK и на экранах «первый вход / ждём оплату» их нет
  const noTabs = () => !S.me || S.me.guest || S.loginSim || (!isAdm() && ['new', 'pending'].includes(cState()));
  renderTabs = function () {
    if (noTabs()) { document.body.classList.add('solo'); $('#tabbar').innerHTML = ''; return; }
    document.body.classList.remove('solo');
    const o = S.overview || {}, dot = { today: o.pending && o.pending.length, chats: o.support_unread, help: S.me && S.me.support_unread };
    $('#tabbar').innerHTML = tabsNow().map(t => `<button class="${S.tab === t.id || (EXTRA.includes(S.tab) && t.id === 'today') ? 'on' : ''}" data-act="tab" data-id="${t.id}" data-t="${t.id}" aria-label="${t.label}"><span class="ti">${ic(t.icon)}</span><span class="tl">${t.label}</span>${dot[t.id] ? '<i class="dot"></i>' : ''}</button>`).join('');
  };
  const goOld = go;
  go = function (tab, quiet) {
    if (!S.me) return goOld(tab, quiet);
    const ok = tabsNow().map(t => t.id).concat(isAdm() ? EXTRA : []);
    if (!ok.includes(tab) || (!S.kFirst && tab === 'today')) tab = 'home';   // первым у всех открывается «VPN»
    S.kFirst = 1;
    S.tab = tab; if (!quiet) haptic(); renderTabs(); dock('');
    // стартовый экран («Введите код») прячет нижнюю панель; вошли — снимаем (кольцо K само его не трогает, и панель пропадала до перезапуска).
    // Экран первого входа (scrHome) поставит его снова, если он нужен
    document.body.classList.remove('ap-start');
    $('#view').innerHTML = `<div class="screen${quiet ? ' quiet' : ''}${tab === 'home' ? ' k-scr' : ''}" id="scr"><div class="pg"></div></div>`;
    SCREENS[tab]($('#scr .pg'));
    if (APP) appTab(tab);
    kSync();
    $('#glow').style.setProperty('--glow', tab === 'home' ? (isAdm() ? '184, 243, 60' : clientGlow()) : '120, 130, 160');
    $('#glow').style.opacity = tab === 'home' ? (vs() === 'on' ? 1 : .35) : .3;
  };

  /* ---------- «VPN»: кольцо K ---------- */
  const scrHomeOld = scrHome;
  SCREENS.home = el => {
    if (!isAdm()) { const st = cState(); if (st === 'new' || st === 'pending') return scrHomeOld(el); }   // первый вход и ожидание оплаты — как было
    document.body.classList.remove('ap-start');   // и при перерисовке без go() — кольцо K всегда с нижней панелью
    if (document.body.classList.contains('solo')) renderTabs();
    kHome(el);
  };
  function kHome(el) {
    const adm = isAdm(), sub = S.me.sub, st = adm ? 'ok' : cState(), s = vs();
    const days = !adm && !sub.unlim ? (st === 'expired' || st === 'off' ? 0 : st === 'grace' ? 0 : sub.days_left) : null;
    const total = Math.max(1, sub.total_days || 30);
    const C = 2 * Math.PI * 120, f = days === null ? 1 : Math.max(0, Math.min(1, days / total));
    const top = `<div class="nav k-bar"><div class="brand"><i class="b-ic k-mk"><img src="brand/mark-lime.png" alt="" draggable="false"></i>${brandWm(S.me.server.name)}</div>
      <span class="nav-r"><span class="chip">${flag(S.me.server.country)}${esc(countryName(S.me.server))}</span>${ntOn() ? bellHtml() : ''}</span></div>`;
    el.innerHTML = `${top}<div class="k-home"><div class="k-flash"></div><div class="k-side l"></div><div class="k-side r"></div>
      <div class="k-stage">
        <div class="k-ring"><span class="k-halo k-h3"></span><span class="k-halo k-h2"></span><span class="k-halo k-h1"></span>
          <svg class="k-r" viewBox="-30 -30 312 312"><circle class="k-trk" cx="126" cy="126" r="120"/><circle class="k-arcg" cx="126" cy="126" r="120" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}"/><circle class="k-arc" cx="126" cy="126" r="120" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}"/></svg>
          <div class="k-ticks">${Array.from({ length: 60 }, (_, i) => `<i style="transform:rotate(${i * 6}deg)"></i>`).join('')}</div>
          <button class="k-core" ${APP && appVpnOk() ? 'data-act="vpn-toggle"' : ''} aria-label="VPN"><img class="g" src="brand/mark-grey.png" alt=""><img class="a" src="brand/mark-amber.png" alt=""><img class="l" src="brand/mark-lime.png" alt=""></button>
          ${days !== null ? `<div class="k-bead" data-f="${f}"><b class="num">${roll('kd', days, true)}</b><small>${daysW(days)}</small></div>` : ''}
          <div class="k-burst"></div>
        </div>
        <div class="k-below"><div class="k-st"><span>${stText(s)}</span></div><div class="k-act">${btnHtml(s)}</div></div>
        ${adm ? '' : alertCard(st)}
      </div>
      ${peekHtml(st)}</div>`;
    // дуга и кружок с днями едут от нуля к своему месту
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.querySelectorAll('.k-arc,.k-arcg').forEach(c => { c.style.strokeDashoffset = c.dataset.off; });
      const b = el.querySelector('.k-bead'); if (b) { const th = +b.dataset.f * 2 * Math.PI; b.style.left = (126 + 120 * Math.sin(th)) + 'px'; b.style.top = (126 - 120 * Math.cos(th)) + 'px'; }
    }));
    peekWire(el);
    if (st === 'ok' && !REDUCED) setTimeout(gxWarm, 700);
  }
  /* ---------- «Подарить другу» на главном: выезжает в хороший момент (VPN работает), скрывается крестиком или смахиванием ---------- */
  const peekHidden = () => +LS.get('kPeekHide') > Date.now();
  function peekHtml(st) {
    if (st !== 'ok' || !giftCan() || peekHidden()) return '';
    return `<button class="k-peek" data-act="gift-quick"><span class="pc"><i class="chip"></i><img src="brand/mark-lime.png" alt=""><em>7 ДНЕЙ VPN</em><i class="sheen"></i></span>
      <span class="ptx"><b>Подарить другу</b><small>неделя VPN бесплатно</small></span><span class="pkx" data-pkx aria-label="Скрыть">${ic('x', 's')}</span></button>`;
  }
  function peekWire(el) {
    const pk = el.querySelector('.k-peek'); if (!pk) return;
    const show = () => { if (pk.isConnected && vs() === 'on') { pk.classList.add('in'); el.querySelector('.k-home').classList.add('gift-on'); } };
    setTimeout(show, 1600);
    const hide = () => { LS.set('kPeekHide', Date.now() + 30 * 864e5); pk.classList.add('gone'); el.querySelector('.k-home').classList.remove('gift-on'); setTimeout(() => pk.remove(), 460); };
    pk.addEventListener('click', e => { if (e.target.closest('[data-pkx]')) { e.stopPropagation(); e.preventDefault(); hide(); } }, true);
    let y0 = null, dy = 0;
    pk.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; });
    pk.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); if (dy > 4) pk.style.transform = `translateY(${dy}px)`; });
    const end = () => { if (y0 === null) return; y0 = null; pk.style.transform = ''; if (dy > 40) { pk.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); hide(); } };
    pk.addEventListener('pointerup', end); pk.addEventListener('pointercancel', end);
  }
  /* живое состояние: перерисовываем только надпись, кнопку и свечение — кольцо и цифры не прыгают */
  let vsPrev = '';
  function kSync() {
    if (!S.me) return;
    if (noTabs()) { delete document.body.dataset.vs; vsPrev = ''; return; }   // до входа состояния VPN нет (у телефона на стартовом экране — своё)
    const s = vs(); document.body.dataset.vs = s;
    const scr = $('#scr.k-scr'); if (!scr) { vsPrev = s; return; }
    const stEl = $('.k-st', scr), act = $('.k-act', scr);
    if (stEl) { const t = stText(s), cur = stEl.querySelector('span:not(.out)');
      if (!cur || cur.innerHTML !== t) {
        const erFlip = cur && !!cur.querySelector('.k-er') !== t.includes('k-er');   // «Выключен» ↔ причина ошибки — тоже прокруткой
        if (cur && (vsPrev !== s || erFlip)) { cur.classList.add('out'); setTimeout(() => cur.remove(), 500); const n = document.createElement('span'); n.className = 'in'; n.innerHTML = t; stEl.appendChild(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.remove('in'))); }
        else if (cur) cur.innerHTML = t; else stEl.innerHTML = `<span>${t}</span>`;
      } }
    if (act) { const b = act.querySelector('.k-bt'); if (b && APP && appVpnOk()) b.textContent = BTN[s]; }
    if (vsPrev && vsPrev !== 'on' && s === 'on') {   // включился: вспышка из центра и волна от кольца
      const fl = $('.k-flash', scr), bu = $('.k-burst', scr);
      [fl, bu].forEach(x => { if (!x) return; x.classList.remove('go'); void x.offsetWidth; x.classList.add('go'); });
      haptic('ok');
      const pk = $('.k-peek', scr); if (pk && !pk.classList.contains('in')) setTimeout(() => { if (pk.isConnected && vs() === 'on') { pk.classList.add('in'); $('.k-home', scr).classList.add('gift-on'); } }, 2200);
    }
    $('#glow').style.opacity = S.tab === 'home' ? (s === 'on' ? 1 : .35) : .3;
    vsPrev = s;
  }
  const appPaintOld = typeof appPaint === 'function' ? appPaint : null;
  appPaint = function () { if (appPaintOld) appPaintOld(); kSync(); };
  setInterval(() => { if (S.tab === 'home' && vs() === 'on' && APP) kSync(); }, 1000);   // часы «VPN включён · 12:34»

  /* ---------- «Без VPN»: в Android — приложения, в Windows и браузере — сайты ---------- */
  SCREENS.bypass = el => {
    if (APP && !WIN && typeof pgApps === 'function') return pgApps(el);
    if (typeof window.pgSites === 'function') return window.pgSites(el);
    el.innerHTML = `<h1 class="large">Без VPN</h1>${typeof sitesRow === 'function' ? `<div class="group">${sitesRow(cState())}</div>` : ''}`;
  };

  /* ---------- «Подписка»: срок, устройства, подарок, оплаты ---------- */
  SCREENS.sub = el => {
    const st = cState(), sub = S.me.sub;
    if (st === 'new' || st === 'pending') { el.innerHTML = '<h1 class="large">Подписка</h1>'; return; }
    const C = 2 * Math.PI * 36, f = sub.unlim ? 1 : Math.max(0, Math.min(1, (sub.days_left || 0) / Math.max(1, sub.total_days || 30)));
    const early = !sub.own && !sub.unlim && !S.me.pending;
    el.innerHTML = `<h1 class="large">Подписка</h1>
      <div class="k-subhero"><div class="k-mring"><svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="36" class="t"/><circle cx="43" cy="43" r="36" class="b" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}"/></svg>
        <b class="num">${sub.unlim ? '∞' : Math.max(0, sub.days_left || 0)}<small>${sub.unlim ? 'без срока' : daysW(sub.days_left || 0)}</small></b></div>
        <div class="tx"><b>${sub.unlim ? 'Без срока' : st === 'expired' ? 'Закончилась ' + dLong(sub.exp) : 'до ' + dLong(sub.exp)}</b><small>${esc((S.me.tariff && S.me.tariff.title) || '')}</small></div></div>
      ${early || st === 'expired' || st === 'grace' ? `<div class="k-renew wide">${renewBtn()}</div>` : ''}
      ${alertCard(st)}${gpBlock()}${devicesBlock(st)}${giftBlock(st)}
      ${sub.own ? '' : `<div class="cap">Оплаты</div><div class="group">${row('wallet', 'История оплат', '', '', 'history')}</div>`}`;
  };
  /* ---------- «Ещё»: помощь, инструкции, приложения ---------- */
  SCREENS.help = el => {
    el.innerHTML = `<h1 class="large">Помощь</h1><div class="group">
        ${row(['chat', S.me.support_unread ? 'acc' : ''], 'Написать в поддержку', '', S.me.support_unread ? `<span class="badge">${S.me.support_unread}</span>` : '', 'support')}
        ${row('book', 'Инструкции', '', '', 'guides-open')}</div>`;
  };
  /* ---------- «Ещё»: приложения, Telegram, выход ---------- */
  SCREENS.more = el => {
    const apps = `${!APP && PLATFORM === 'android' ? row(['android', 'andr'], 'Приложение для Android', '', '', 'apk-me') : ''}${!APP && PLATFORM === 'desktop' && ON_WIN ? row(['windows', 'winc'], 'Приложение для Windows', '', '', 'win-me') : ''}`;
    el.innerHTML = `<h1 class="large">Ещё</h1>
      ${apps ? `<div class="cap">Приложение</div><div class="group">${apps}</div>` : ''}
      ${APP ? tgRow() + appOutRow() : ''}
      ${S.me.sub && !S.me.sub.own ? `<div class="cap">Оплаты</div><div class="group">${row('wallet', 'История оплат', '', '', 'history')}</div>` : ''}`;
  };
  /* ---------- «Сегодня» у админа: внизу рассылка и настройки (вкладок под них больше нет) ---------- */
  const today = SCREENS.today;
  SCREENS.today = el => {
    const r = today(el);
    const add = () => { if (!el.isConnected || el.querySelector('.k-adm-more')) return;
      el.insertAdjacentHTML('beforeend', `<div class="k-adm-more"><div class="cap">Управление</div><div class="group">${row('mega', 'Рассылка', '', '', 'tab', 'data-id="news"')}${row('gear', 'Настройки', '', '', 'tab', 'data-id="settings"')}</div></div>`); };
    if (r && typeof r.then === 'function') r.then(add); else add();
    new MutationObserver((m, o) => { if (!el.isConnected) return o.disconnect(); if (!el.querySelector('.k-adm-more')) add(); }).observe(el, { childList: true });
    return r;
  };
  // открыть «Рассылку» и «Настройки» поверх: назад — на «Сегодня»
  const tabAct = A.tab;
  A.tab = el => { const id = el.dataset.id; if (isAdm() && EXTRA.includes(id) && S.tab === 'today') { push(SCREENS[id]); return; } tabAct(el); };

  /* ---------- стартовый экран APK: телефон в три четверти с нашим интерфейсом внутри ----------
     Петля: выключен → нажали «Включить» → подключение → включён (дольше всего) — значки сервисов подлетают и медленно
     кружат вокруг телефона, не заходя на него → выключили — значки резко падают → снова. Вместо 3D-карусели значков. */
  const ORB = ['instagram', 'youtube', 'telegram', 'openai', 'whatsapp', 'discord', 'tiktok', 'claude', 'x', 'facebook'];
  const brIc = id => { const b = BR[id]; if (!b) return '';
    return `<i class="so-i ${b.cls || ''}" style="--bg:${b.bg};--fg:${b.fg}">${b.d ? `<svg viewBox="0 0 24 24" aria-hidden="true">${b.defs || ''}<path d="${b.d}"/></svg>` : `<span>${b.tx || ''}</span>`}</i>`; };
  function stPhone(host) {
    if (!host) return;
    host.classList.add('sp-host');
    // внутри телефона — тот же экран K, что в приложении (та же разметка и стили), уменьшенный под экран телефона
    const C = 2 * Math.PI * 120, F = .7;
    const tabs = T_CLIENT.map(t => `<span class="${t.id === 'home' ? 'on' : ''}" data-t="${t.id}"><span class="ti">${ic(t.icon)}</span><span class="tl">${t.label}</span></span>`).join('');
    host.innerHTML = `<div class="sp-orb">${ORB.map(brIc).join('')}</div>
      <div class="sp-ph" data-vs="off"><div class="sp-scr"><div class="sp-in">
        <div class="nav k-bar"><div class="brand"><i class="b-ic k-mk"><img src="brand/mark-lime.png" alt=""></i><img class="b-wm" src="brand/wordmark.png" alt=""></div>
          <span class="nav-r"><span class="chip">${typeof flag === 'function' ? flag('FI') : ''}Финляндия</span></span></div>
        <div class="k-home"><div class="k-flash"></div><div class="k-side l"></div><div class="k-side r"></div>
          <div class="k-stage"><div class="k-ring"><span class="k-halo k-h3"></span><span class="k-halo k-h2"></span><span class="k-halo k-h1"></span>
            <svg class="k-r" viewBox="-30 -30 312 312"><circle class="k-trk" cx="126" cy="126" r="120"/><circle class="k-arcg" cx="126" cy="126" r="120" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - F)}"/><circle class="k-arc" cx="126" cy="126" r="120" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - F)}"/></svg>
            <div class="k-ticks">${Array.from({ length: 60 }, (_, i) => `<i style="transform:rotate(${i * 6}deg)"></i>`).join('')}</div>
            <div class="k-core"><img class="g" src="brand/mark-grey.png" alt=""><img class="a" src="brand/mark-amber.png" alt=""><img class="l" src="brand/mark-lime.png" alt=""></div>
            <div class="k-bead" style="left:${126 + 120 * Math.sin(F * 2 * Math.PI)}px;top:${126 - 120 * Math.cos(F * 2 * Math.PI)}px"><b class="num">21</b><small>день</small></div><div class="k-burst"></div></div>
            <div class="k-below"><div class="k-st"><span>Выключен</span></div><div class="k-act"><div class="k-btn"><span class="k-bt">Включить</span><i class="sp-tap"></i></div></div></div>
          </div></div>
        <div class="sp-tb">${tabs}</div>
      </div></div></div>`;
    const ph = host.querySelector('.sp-ph'), st = host.querySelector('.k-st'), bt = host.querySelector('.k-bt'), tap = host.querySelector('.sp-tap');
    // внутренний экран — под ширину телефона; сам телефон — под высоту места (низкое окно: телефон меньше, кнопки входа видны)
    const fit = () => { const sc = host.querySelector('.sp-scr'); if (sc) ph.style.setProperty('--k', sc.clientWidth / 390);
      ph.style.scale = Math.min(1, Math.max(.5, (host.clientHeight - 14) / 364)).toFixed(3); };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(host);
    const icons = [...host.querySelectorAll('.so-i')].map((e, k) => ({ e, a0: k / ORB.length * Math.PI * 2, m: 'gone', t: 0, y: 0, vy: 0, r: 0 }));
    const TXT = { off: ['Выключен', 'Включить'], connecting: ['Подключение…', 'Подключаюсь…'], on: ['VPN включён · 0:01', 'Выключить'] };
    const set = s => { ph.dataset.vs = s; const [a, b] = TXT[s];
      const cur = st.querySelector('span:not(.out)'); if (cur) { cur.classList.add('out'); setTimeout(() => cur.remove(), 450); }
      const n = document.createElement('span'); n.className = 'in'; n.textContent = a; st.appendChild(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.remove('in')));
      bt.textContent = b;
      if (s === 'on') { host.querySelectorAll('.k-burst,.k-flash').forEach(x => { x.classList.remove('go'); void x.offsetWidth; x.classList.add('go'); });
        icons.forEach((o, k) => { o.m = 'in'; o.t = -k * .12; }); }
      if (s === 'off') icons.forEach(o => { if (o.m !== 'gone') { o.m = 'fall'; o.vy = -60 - Math.random() * 80; o.vr = (Math.random() - .5) * 600; } }); };
    const press = () => { tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go'); };
    // петля: дольше всего — включён
    const LOOP = [[0, () => set('off')], [1.6, press], [1.9, () => set('connecting')], [3.4, () => set('on')], [13.4, press], [13.7, () => set('off')]], LEN = 16;
    let t0 = performance.now(), last = t0, fired = -1, rot = 0;
    const W = () => host.clientWidth, H = () => host.clientHeight;
    if (REDUCED) { set('on'); icons.forEach(o => { o.m = 'orb'; o.t = 9; }); }
    function frame(now) {
      if (!host.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!REDUCED) { const lt = ((now - t0) / 1000) % LEN; let idx = -1; LOOP.forEach((x, k) => { if (lt >= x[0]) idx = k; });
        if (idx !== fired) { if (idx < fired) fired = -1; for (let k = fired + 1; k <= idx; k++) LOOP[k][1](); fired = idx; } }
      rot += dt * (Math.PI * 2 / 46);   // полный круг — 46 с: медленно, внимание на телефоне
      const rx = Math.min(W() / 2 - 20, 160), ry = Math.max(70, Math.min(H() / 2 - 19, 210)), cx = W() / 2, cy = H() / 2;
      icons.forEach(o => {
        const a = o.a0 + rot, depth = (Math.sin(a) + 1) / 2;   // сверху — дальше (мельче, тусклее), снизу — ближе
        let x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, sc = .78 + depth * .3, op = .55 + depth * .45, ex = 0;
        if (o.m === 'gone') { o.e.style.opacity = 0; return; }
        if (o.m === 'in') { o.t += dt; const p = Math.max(0, Math.min(1, o.t / 1.3)), e = 1 - Math.pow(1 - p, 3);
          ex = (1 - e) * 1.6; op *= e; if (p >= 1) o.m = 'orb'; x = cx + Math.cos(a) * rx * (1 + ex); y = cy + Math.sin(a) * ry * (1 + ex); o.y = y; o.x = x; o.r = 0; }
        else if (o.m === 'orb') { o.x = x; o.y = y; o.r = 0; }
        else if (o.m === 'fall') { o.vy += 2600 * dt; o.y += o.vy * dt; o.r += o.vr * dt; x = o.x; y = o.y; op = Math.max(0, 1 - (o.y - cy) / (H() * .7)); if (o.y > H() + 60) o.m = 'gone'; }
        o.e.style.opacity = op; o.e.style.transform = `translate(${x - 17}px,${y - 17}px) scale(${sc}) rotate(${o.r}deg)`;
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (typeof appStart === 'function') {
    const appStartOld = appStart;
    appStart = function (el) { appStartOld(el); if (typeof iwStop === 'function') iwStop(); const bg = el.querySelector('.st-bg'); if (bg) bg.remove(); stPhone(el.querySelector('.st-mid')); };
  }

  if (S.me) go('home', true);
})();
