/* «Без VPN» — живые соединения (APK и программа для Windows). Отдельный файл, грузится после design.js и подменяет
   вкладку «Без VPN», если устройство отдаёт соединения (NATIVE.conns). В Telegram и старых сборках — как раньше.

   Экран: сверху лунка «Без VPN», внизу полоса «Сейчас» — что прямо сейчас ходит в интернет через VPN.
   Плитка = сервис: адреса одного сервиса склеены (yastatic.net, mc.yandex.ru → «Яндекс»), приложение — одной плиткой.
   Сайт — круглый значок с планетой и адресом, приложение — скруглённый квадрат с названием.
   Взмах плитки вверх (или перетаскивание в лунку) — сервис сразу идёт мимо VPN:
     · приложение на Android — исключение приложения целиком (NATIVE.setExcluded);
     · сайт (и приложение на Windows) — сервер находит адреса сервиса (/api/sites/analyze) и добавляет их (/api/sites/add).
   Вытащить из лунки вниз — обратно в VPN. Что в нашем общем списке — закреплено (замок), клиент его не достаёт.
   Наш общий список в приложении не показываем; экран «Список» — только своё.
   Новое встаёт в конец, ушедшее тает на месте, соседи доезжают плавно (FLIP) — ничего не дёргается. */
(function () {
  if (typeof SCREENS === 'undefined' || typeof push !== 'function' || typeof api !== 'function' || !APP) return;

  // превью в браузере (/preview/?apk): живые соединения-примеры, чтобы экран было видно без телефона
  if (!window.LayerApp && NATIVE && typeof NATIVE.conns !== 'function') bvDemo();
  if (typeof NATIVE.conns !== 'function') return;

  const css = `
.bv-scr { overflow: hidden !important; display: flex; flex-direction: column; }
.bv-scr > .pg { flex: 1; display: flex; flex-direction: column; min-height: 0; padding-bottom: 0 !important; }
.bv { position: relative; display: flex; flex-direction: column; min-height: 0; user-select: none; -webkit-user-select: none; --ice: 150, 200, 255; }
.bv-bar { display: flex; align-items: center; gap: 10px; flex: none; }
.bv-bar h1 { margin: 0; flex: 1; }
.bv-lb { height: 40px; padding: 0 13px 0 11px; border-radius: 14px; background: var(--surface); display: flex; align-items: center; gap: 7px; color: var(--dim); border: 0; font: inherit; }
.bv-lb .num { font-weight: 700; color: var(--text); font-size: 14.5px; }
.bv-lb svg { width: 19px; height: 19px; }
.bv-well { position: relative; flex: 1; min-height: 150px; margin: 14px 0 10px; border-radius: 28px; display: flex; flex-direction: column;
  background: radial-gradient(120% 70% at 50% 0%, rgba(0,0,0,.55), rgba(0,0,0,.15) 70%), #0c0c0f;
  box-shadow: inset 0 10px 24px rgba(0,0,0,.75), inset 0 -1px 0 rgba(255,255,255,.05), inset 0 0 0 1px rgba(255,255,255,.04); transition: transform .35s var(--ease); }
.bv-well::before { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity .35s;
  box-shadow: inset 0 0 0 1.5px rgba(var(--ice),.75), inset 0 0 38px rgba(var(--ice),.22), 0 0 30px rgba(var(--ice),.18); }
.bv.drag-in .bv-well::before { opacity: .35; animation: bv-breathe 1.6s ease-in-out infinite; }
.bv-well.over { transform: scale(1.02); }
.bv-well.over::before { opacity: 1 !important; animation: none !important; }
@keyframes bv-breathe { 50% { opacity: .12; } }
.bv-wh { display: flex; align-items: center; gap: 8px; padding: 14px 12px 6px 14px; font-size: 15px; font-weight: 700; flex: none; white-space: nowrap; }
.bv-wh .bv-ic { width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; background: rgba(var(--ice),.12); color: rgb(var(--ice)); }
.bv-wh .bv-ic svg { width: 17px; height: 17px; }
.bv-wh .bv-wt { white-space: normal; line-height: 1.2; min-width: 0; }
.bv-wh .num { color: var(--dim); font-size: 14px; font-weight: 600; }
.bv-wh .sp { flex: 1; }
.bv-add { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; color: var(--dim); background: var(--surface); border: 0; }
.bv-add svg { width: 17px; height: 17px; }
.bv-wb { position: relative; flex: 1; overflow-y: auto; scrollbar-width: none; padding: 4px 8px 12px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 0; align-content: start; }
.bv-wb::-webkit-scrollbar { display: none; }
.bv-empty { position: absolute; left: 50%; top: 42%; margin: -37px 0 0 -37px; width: 74px; height: 74px; border-radius: 24px; border: 1.5px dashed rgba(var(--ice),.28);
  display: grid; place-items: center; color: rgba(var(--ice),.45); animation: bv-em 3s ease-in-out infinite; transition: opacity .4s; pointer-events: none; }
.bv-empty svg { width: 26px; height: 26px; }
.bv-wb.has .bv-empty { opacity: 0; }
@keyframes bv-em { 50% { transform: translateY(-4px); border-color: rgba(var(--ice),.45); } }
.bv-now { flex: none; position: relative; padding-bottom: 8px; }
.bv-now::before { content: ""; position: absolute; inset: 0 -6px 4px; border-radius: 24px; pointer-events: none; opacity: 0; transition: opacity .3s; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.25); }
.bv-now.over::before { opacity: 1; }
.bv-nh { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 0 6px 4px; }
.bv-nh b { font-size: 16px; }
.bv-nh .num { color: var(--dim); font-size: 14.5px; }
.bv-nh .bv-bad { display: none; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border-radius: 999px; background: rgba(255,178,63,.12); color: var(--warn); font-size: 12.5px; font-weight: 700; }
.bv-nh .bv-bad.on { display: flex; }
.bv-nh .bv-bad svg { width: 14px; height: 14px; stroke-width: 2.2; }
.bv-nh .sp { flex: 1; }
.bv-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 0; padding: 6px 8px 4px; min-height: 96px; align-content: start; }
.bv-more { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 6px 0 0; border: 0; background: none; color: var(--text); font: inherit; cursor: pointer;
  animation: bv-in .35s var(--ease) both; }
.bv-more .st { position: relative; width: 54px; height: 54px; border-radius: 17px; background: var(--surface-2); display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 9px; box-sizing: border-box; }
.bv-more .st i { border-radius: 6px; background: var(--surface-3); overflow: hidden; display: grid; place-items: center; font-style: normal; font-size: 9px; font-weight: 800; color: #fff; }
.bv-more .st i { position: relative; }
.bv-more .st i img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.bv-more b { font-size: 11.5px; font-weight: 700; color: rgb(var(--ice)); }
.bv-more:active .st { transform: scale(.94); }
.bv-strip::-webkit-scrollbar { display: none; }
.bv-off { flex: 1; display: flex; align-items: center; justify-content: center; gap: 12px; color: var(--dim); }
.bv-off .round { width: 52px; height: 52px; }
.bv-t { position: relative; flex: none; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 76px; padding: 4px 0 2px; cursor: grab; touch-action: pan-x; }
.bv-wb .bv-t, .bv-grid .bv-t { width: auto; }
.bv-wb .bv-t { touch-action: none; }
.bv-lg { position: relative; width: 54px; height: 54px; border-radius: 17px; display: grid; place-items: center; font-weight: 800; font-size: 20px; letter-spacing: -.03em; color: #fff;
  box-shadow: 0 6px 16px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.16); transition: transform .3s var(--ease); overflow: visible; }
.bv-lg > img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: inherit; object-fit: cover; }
.bv-lg.site > img { inset: 9px; width: calc(100% - 18px); height: calc(100% - 18px); object-fit: contain; border-radius: 6px; }
.bv-lg.site { border-radius: 50%; }
.bv-lg.ip { background: var(--surface-3); color: var(--dim); }
.bv-lg.ip svg { width: 20px; height: 20px; }
.bv-lg.fav .bv-lt { visibility: hidden; }
.bv-lg.site.fav { background: #f4f4f5 !important; }
.bv-lg.exe.fav { background: var(--surface-3, #1c1c21) !important; }
.bv-lg.exe > img { inset: 8px; width: calc(100% - 16px); height: calc(100% - 16px); object-fit: contain; border-radius: 0; }
.bv-wb .bv-lg, .bv-grid .bv-lg { width: 46px; height: 46px; border-radius: 14px; font-size: 18px; }
.bv-wb .bv-lg.site, .bv-grid .bv-lg.site { border-radius: 50%; }
.bv-t:active .bv-lg { transform: scale(.94); }
.bv-ty { position: absolute; right: 50%; margin-right: -10px; bottom: -7px; width: 20px; height: 20px; border-radius: 50%; background: #1d1d22; border: 2px solid var(--bg);
  display: grid; place-items: center; color: #cfcfd6; }
.bv-well .bv-ty { border-color: #0c0c0f; }
.bv-ty.br { width: 22px; height: 22px; margin-right: -11px; bottom: -8px; background: #26262c; }
.bv-ty.br svg { display: none; }
.bv-ty.br img { width: 14px; height: 14px; object-fit: contain; }
.bv-ty svg { width: 11px; height: 11px; stroke-width: 2.2; }
.bv-nm { font-size: 11.5px; font-weight: 600; color: #d6d6dc; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 2px; margin-top: 2px; }
.bv-hs { font-size: 10.5px; color: var(--faint); margin-top: -4px; }
.bv-t.bad .bv-lg { box-shadow: 0 0 0 2px var(--bg), 0 0 0 3.5px rgba(255,178,63,.9), 0 0 16px rgba(255,178,63,.35); }
.bv-lk { position: absolute; top: 0; left: 50%; margin-left: 13px; width: 20px; height: 20px; border-radius: 50%; background: #1d1d22; border: 2px solid #0c0c0f;
  display: grid; place-items: center; color: var(--accent); z-index: 2; }
.bv-lk svg { width: 11px; height: 11px; stroke-width: 2.2; }
.bv-t.team { cursor: default; }
.bv-t.nope { animation: bv-nope .4s ease; }
@keyframes bv-nope { 20% { transform: translateX(-4px); } 40% { transform: translateX(4px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(2px); } }
.bv-t.busy .bv-lg { opacity: .55; }
.bv-t.in { animation: bv-pop .6s var(--ease) both; }
@keyframes bv-pop { from { opacity: 0; transform: scale(.7); } }
.bv-fade { position: fixed; z-index: 60; pointer-events: none; margin: 0; transition: opacity .35s, transform .35s var(--ease); }
.bv-fade.out { opacity: 0; transform: scale(.7); }
.bv-hide { visibility: hidden; }
.bv-ghost { position: fixed; z-index: 70; left: 0; top: 0; pointer-events: none; will-change: transform; }
.bv-ghost .bv-lg { transform: scale(1.16); box-shadow: 0 18px 40px rgba(0,0,0,.6), 0 0 0 2px rgba(255,255,255,.12); }
.bv-ghost.fly { transition: transform .42s var(--ease), opacity .42s; }
/* весь экран: все соединения */
.bv-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 0; align-content: start; padding-bottom: 110px; }
.bv-grid .bv-t { cursor: pointer; touch-action: auto; }
.bv-chk { position: absolute; top: 0; left: 50%; margin-left: -32px; width: 20px; height: 20px; border-radius: 50%; background: var(--accent); color: var(--accent-ink);
  display: grid; place-items: center; transform: scale(0); transition: transform .35s var(--ease); z-index: 2; }
.bv-chk svg { width: 13px; height: 13px; stroke-width: 3; }
.bv-grid .bv-t.sel .bv-chk { transform: scale(1); }
.bv-grid .bv-t.sel .bv-lg { transform: scale(.88); }
.bv-gsec { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 700; color: var(--dim); padding: 6px 4px 0; }
.bv-gsec:not(:first-child) { margin-top: 10px; }
.bv-gsec .num { color: var(--faint); font-weight: 600; }
.bv-gsec.direct { color: rgb(150, 200, 255); }
.bv-seg { display: flex; gap: 6px; margin: 12px 0 10px; }
.bv-seg button { height: 34px; padding: 0 13px; border-radius: 999px; background: var(--surface); color: var(--dim); font: inherit; font-size: 13.5px; font-weight: 600; border: 0;
  display: flex; align-items: center; gap: 6px; transition: background .25s, color .25s; }
.bv-seg button svg { width: 15px; height: 15px; }
.bv-seg button.on { background: var(--surface-3); color: var(--text); }
.bv-acts { position: fixed; left: 14px; right: 14px; bottom: calc(var(--safe-bottom, 0px) + 16px); z-index: 30; display: flex; gap: 8px; transform: translateY(160%); transition: transform .5s var(--ease); }
.bv-acts.on { transform: none; }
.bv-acts button { flex: 1; height: 54px; border-radius: 18px; display: flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: 15px; font-weight: 700; border: 0; }
.bv-acts .d { background: #e9f2ff; color: #0a1830; box-shadow: 0 10px 30px rgba(150,200,255,.25); }
.bv-acts .v { background: var(--accent); color: var(--accent-ink); box-shadow: 0 10px 30px rgba(184,243,60,.3); }
.bv-acts .x { flex: none; width: 54px; background: var(--surface-2); color: var(--dim); }
.bv-acts .bv-note { flex: 1; min-height: 54px; border-radius: 18px; display: flex; align-items: center; gap: 10px; padding: 8px 16px; background: var(--surface-2); color: var(--text); font-size: 14px; font-weight: 600; line-height: 1.25;
  animation: bv-in .35s var(--ease) both; }
.bv-acts .bv-note svg { width: 18px; height: 18px; flex: none; color: var(--warn); }
.bv-acts > button { animation: bv-in .35s var(--ease) both; }
@keyframes bv-in { from { opacity: 0; transform: translateY(8px) scale(.97); } }
.bv-acts .cnt { min-width: 22px; height: 22px; border-radius: 999px; background: rgba(0,0,0,.14); font-size: 12.5px; display: grid; place-items: center; padding: 0 6px; }
/* свой список */
.bv-lr { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 0 8px 0 10px; border-radius: 18px; background: var(--surface); margin-bottom: 8px; transition: opacity .3s, transform .35s var(--ease); }
.bv-lr.out { opacity: 0; transform: translateX(30px); }
.bv-lr .bv-lg { width: 42px; height: 42px; border-radius: 13px; font-size: 16px; box-shadow: none; flex: none; }
.bv-lr .bv-lg.site { border-radius: 50%; }
.bv-lr .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.bv-lr .tx b { font-size: 15px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bv-lr .tx small { font-size: 12.5px; color: var(--faint); }
.bv-lr .rm { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: var(--faint); background: none; border: 0; }
.bv-addf { display: flex; gap: 10px; align-items: center; margin: 4px 0 6px; }
.bv-addf .field { flex: 1; margin: 0; }
.bv-imp { display: flex; flex-direction: column; align-items: center; text-align: center; padding-top: 6px; }
.bv-amz { width: 64px; height: 64px; border-radius: 22px; display: grid; place-items: center; color: var(--lime, #b8f33c);
  background: radial-gradient(circle at 50% 30%, rgba(184,243,60,.16), rgba(184,243,60,.04)); box-shadow: inset 0 0 0 1px rgba(184,243,60,.22);
  animation: bv-amz 2.6s ease-in-out infinite; }
.bv-amz svg { width: 30px; height: 30px; }
@keyframes bv-amz { 50% { box-shadow: inset 0 0 0 1px rgba(184,243,60,.4), 0 0 26px rgba(184,243,60,.18); } }
.bv-imp h2 { margin: 14px 0 2px; }
.bv-impn b { display: block; font-size: 46px; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; line-height: 1.15; margin: 4px 0 18px; }
.bv-imp .cta-wrap { display: flex; gap: 10px; align-items: center; width: 100%; }
.bv-imp .cta-wrap .pill { flex: 1; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------------- значки ----------------
  const I = {
    split: '<path d="M3 12h5"/><path d="M8 12c3.2 0 4-5.5 8-5.5h4"/><path d="m17.5 4 2.5 2.5-2.5 2.5"/><path d="M8 12c3.2 0 4 5.5 8 5.5h3"/>',   // один путь расходится: в одну сторону стрелка (через VPN), в другую — просто путь (мимо)
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.3 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.3-3.6-8.5S9.5 6.1 12 3.5z"/>',
    app: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>',
    warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><path d="M12 17.2v.1"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/>',
    net: '<rect x="3.5" y="4" width="17" height="6.5" rx="2"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="2"/><path d="M7 7.25h.01M7 16.75h.01"/>',
    swap: '<path d="M7 4 3.5 7.5 7 11"/><path d="M3.5 7.5h13"/><path d="m17 13 3.5 3.5L17 20"/><path d="M20.5 16.5h-13"/>',
    chev: '<path d="m9.5 6 6 6-6 6"/>',
    power: '<path d="M12 3.5v8"/><path d="M6.5 6.8a8 8 0 1 0 11 0"/>',
    imp: '<path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15"/>',
    file: '<path d="M14 3.5H7.5A2 2 0 0 0 5.5 5.5v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5"/>',
  };
  const sv = k => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  if (typeof P === 'object') P.split = I.split;   // значок раздельного туннелирования везде: один поток расходится на два

  // ---------------- данные ----------------
  const nat = (fn, ...a) => { try { return typeof NATIVE[fn] === 'function' ? NATIVE[fn](...a) : undefined; } catch (e) { return undefined; } };
  const BROWSERS = /^(com\.android\.chrome|org\.mozilla\.\w+|com\.yandex\.browser\w*|com\.opera\.\w+|com\.microsoft\.emmx|com\.brave\.browser|com\.sec\.android\.app\.sbrowser|com\.vivaldi\.browser|com\.duckduckgo\.mobile\.android|ru\.yandex\.searchplugin)$|^(chrome|msedge|firefox|browser|opera|brave|vivaldi|yandex)(\.exe)?$/i;
  // служебные адреса, которые сайты подгружают в фоне (аналитика, реклама, A/B-тесты, CDN): человек их не открывал — не показываем
  const NOISE = new Set(['split.io', 'googletagmanager.com', 'google-analytics.com', 'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
    'gstatic.com', 'googleapis.com', 'sentry.io', 'segment.io', 'segment.com', 'amplitude.com', 'mixpanel.com', 'hotjar.com', 'hotjar.io', 'launchdarkly.com',
    'optimizely.com', 'newrelic.com', 'nr-data.net', 'datadoghq.com', 'datadoghq.eu', 'bugsnag.com', 'onesignal.com', 'appsflyer.com', 'adjust.com', 'branch.io',
    'cloudflareinsights.com', 'cloudfront.net', 'amazonaws.com', 'akamaihd.net', 'akamaized.net', 'fastly.net', 'jsdelivr.net', 'facebook.net', 'clarity.ms',
    'criteo.com', 'criteo.net', 'adnxs.com', 'rubiconproject.com', 'pubmatic.com', 'scorecardresearch.com', 'yieldmo.com', 'taboola.com', 'outbrain.com']);
  const SYS = /^(Другое|Android|Система|System|PID \d+|svchost|lsass|services|Службы Windows|MpDefenderCoreService|MsMpEng|SearchApp|SearchHost)$/i;
  const baseOf = h => { const p = String(h).toLowerCase().replace(/^www\./, '').split('.'); return p.length > 2 && ['co', 'com', 'net', 'org', 'msk', 'spb'].includes(p[p.length - 2]) ? p.slice(-3).join('.') : p.slice(-2).join('.'); };
  const isIP = h => /^\d+\.\d+\.\d+\.\d+$/.test(h || '');
  const nameOf = h => (typeof siteName === 'function' && siteName(h)) || baseOf(h);
  const addrN = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'адрес' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'адреса' : 'адресов');
  const PAL = ['#3b6cf6', '#e5484d', '#12a150', '#f5a524', '#8e4ec6', '#0091ff', '#e54666', '#00a2c7', '#d6409f', '#46a758'];
  const colorOf = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };

  const BV = {
    svc: new Map(),           // key → сервис {key, type, name, label, pkg, hosts:Set, ips:Set, bad, vpn, direct, first, last}
    order: 0,
    mine: null,               // свой список с сервера (/api/sites)
    ex: new Set(),            // исключённые приложения Android
    moved: loadMoved(),       // что человек сам перевёл «Без VPN» недавно: key → время (Android не видит трафик мимо VPN)
    busy: new Set(), timer: 0, sel: new Set(), filter: 'all', q: '',
  };
  function loadMoved() { try { return new Map(Object.entries(JSON.parse(localStorage.getItem('bvMoved') || '{}'))); } catch (e) { return new Map(); } }
  function saveMoved() { try { const o = {}; BV.moved.forEach((t, k) => { if (Date.now() - t < 864e5) o[k] = t; }); localStorage.setItem('bvMoved', JSON.stringify(o)); } catch (e) { /* нет */ } }
  // что именно внесли в список для соединения (анализ находит и поддомены) — «Запускать через VPN» убирает ровно это
  const addedGet = k => { try { return (JSON.parse(localStorage.getItem('bvAdded') || '{}')[k]) || []; } catch (e) { return []; } };
  const addedSet = (k, hs) => { try { const o = JSON.parse(localStorage.getItem('bvAdded') || '{}'); if (hs && hs.length) o[k] = hs; else delete o[k]; localStorage.setItem('bvAdded', JSON.stringify(o)); } catch (e) { /* нет */ } };
  // Android исключает из VPN только приложения со значком (список «Приложения без VPN»); фоновую службу без значка
  // вернуть потом нечем — её пускаем мимо VPN по адресам сайтов, как на Windows
  let shownAt = 0, shownSet = new Set();
  const shownPk = () => { if (Date.now() - shownAt > 6e4) { shownAt = Date.now(); shownSet = new Set(((typeof appJ === 'function' ? appJ('apps', []) : []) || []).map(a => a.p)); } return shownSet; };
  const wholeApp = s => s.type === 'app' && !WIN && !!s.pkg && shownPk().has(s.pkg);
  const exRead = () => { BV.ex = new Set((typeof appJ === 'function' ? appJ('getExcluded', []) : []) || []); };

  // соединения → сервисы. Браузер — по сайтам (каждый сайт своей плиткой), остальные приложения — целиком
  function ingest() {
    let raw; try { raw = JSON.parse(nat('conns') || '[]'); } catch (e) { raw = []; }
    const now = Date.now(), seen = new Set(), on = vpnOn();   // VPN выключен — «мимо VPN» сейчас всё, это не выбор человека
    for (const c of raw) {
      if (/^LAYER TEAM/.test(c.app || '')) continue;
      const pkg = c.pkg || c.exe || (WIN ? (c.path ? String(c.path).split(/[\\/]/).pop().toLowerCase() : c.app) : '') || '', host = c.host && !isIP(c.host) ? String(c.host).toLowerCase() : '';
      let key, type, name, label;
      // Windows: steam.exe и steamwebhelper.exe — одна плитка «Steam» (по имени программы)
      if (pkg && !BROWSERS.test(pkg) && !SYS.test(c.app || '')) { key = 'app:' + (WIN && c.app ? c.app : pkg); type = 'app'; name = c.app || pkg; label = name; }
      else if (host && NOISE.has(baseOf(host))) continue;
      else if (host) { name = nameOf(host); key = 'site:' + name; type = 'site'; label = baseOf(host); }
      else continue;   // голый IP без приложения — не понять, что это
      let s = BV.svc.get(key);
      if (!s) { s = { key, type, name, label, pkg: type === 'app' ? pkg : '', hosts: new Set(), ips: new Set(), first: ++BV.order }; BV.svc.set(key, s); }
      if (!seen.has(key)) { seen.add(key); s.bad = false; s.vpn = false; s.direct = false; }
      if (type === 'site' && s.label.length > label.length && name !== label) s.label = label;   // короткий основной адрес: yandex.ru, а не mc.yandex.ru
      if (host) s.hosts.add(host);
      if (type === 'site' && (c.path || c.pkg)) s.browser = WIN ? c.icon || c.path : c.pkg;   // в каком браузере открыт сайт — его значок в углу плитки
      if ((c.icon || c.path) && type === 'app') s.path = c.icon || c.path;   // значок: из своего exe, а если в нём нет — запустившей программы (codex → ChatGPT)
      if (c.ip) s.ips.add(c.ip);
      if (c.route === 'direct' && on) s.direct = true; else { s.vpn = true; if (c.state === 'wait' || c.state === 'refused') s.bad = true; }
      s.last = now;
    }
  }
  const LIVE_MS = 20000;   // соединение пропало ненадолго — плитка не мигает
  const live = s => Date.now() - (s.last || 0) < LIVE_MS;
  const mineBases = () => new Set(((BV.mine && BV.mine.mine) || []).map(e => baseOf(e.host)));
  const isMine = s => s.type === 'app' && !WIN ? BV.ex.has(s.pkg) : [...s.hosts].some(h => mineBases().has(baseOf(h)));
  const isMoved = s => BV.moved.has(s.key) && Date.now() - BV.moved.get(s.key) < 864e5;
  // где плитка: в лунке — идёт мимо VPN (видно на Windows) или человек сам перевёл; в полосе — идёт через VPN
  // Android не видит трафик мимо VPN: переведённое человеком держим в лунке 10 минут после перевода
  const MOVED_MS = 600000;
  const recent = s => isMoved(s) && Date.now() - BV.moved.get(s.key) < MOVED_MS;
  const inWell = s => (live(s) && ((s.direct && !s.vpn) || isMoved(s))) || recent(s);
  const inStrip = s => live(s) && s.vpn && !inWell(s);
  const team = s => inWell(s) && !isMine(s) && !isMoved(s);   // мимо VPN, а в своём списке нет — значит наш общий список

  // ---------------- плитка ----------------
  const logo = s => {
    if (s.type === 'ip') return `<span class="bv-lg ip">${sv('net')}</span>`;
    const letter = esc((s.name[0] || '?').toUpperCase());
    // настоящий значок: у приложения — из системы, у сайта — его favicon (с самого сайта, никаких сторонних служб); не загрузился — буква
    const ok = `onload="if(this.naturalWidth<8)this.remove();else this.parentNode.classList.add('fav')" onerror="this.remove()"`;
    // с сайта: сначала крупный значок (apple-touch-icon, 180 px), нет его — favicon.ico
    // значок сайта: сначала наш сервер (находит и объявленные только в HTML), не нашёл — прямо с сайта с устройства
    // (российские сайты не пускают иностранный сервер, но открываются с устройства): apple-touch-icon, затем favicon.ico
    const web = d => `<img src="${esc(favSrv(d))}" alt="" loading="lazy" data-d="${esc(d)}" onload="if(this.naturalWidth<8)this.onerror();else this.parentNode.classList.add('fav')" onerror="${FAV_NEXT}">`;
    // Windows: значок из exe того самого процесса, что держит соединение (окно достаёт его и присылает позже — см. layer-icon)
    const exe = s.type === 'app' && WIN && s.path ? s.path : '';
    const xd = exe ? nat('appIcon', exe) || '' : '';
    const img = s.type === 'app' && s.pkg && !WIN ? `<img src="/__appicon/${encodeURIComponent(s.pkg)}" alt="" ${ok}>`
      : xd ? `<img src="${esc(xd)}" alt="" ${ok}>`
      : s.type === 'site' ? web(baseOf([...s.hosts][0] || s.label)) : '';
    return `<span class="bv-lg ${s.type}${exe ? ' exe' : ''}"${exe ? ` data-ico="${esc(exe)}"` : ''} style="background:${colorOf(s.name)}"><span class="bv-lt">${letter}</span>${img}${s.type === 'site' ? browserBadge(s) : ''}</span>`;
  };
  // уголок сайта: значок браузера, в котором он открыт (сразу видно «это сайт в Brave»); браузер неизвестен — планета
  function browserBadge(s) {
    const b = s.browser || '';
    if (b && !WIN) return `<span class="bv-ty br">${sv('globe')}<img src="/__appicon/${encodeURIComponent(b)}" alt="" onerror="this.parentNode.classList.remove('br');this.remove()"></span>`;
    if (b && WIN) { const d = nat('appIcon', b) || ''; return d ? `<span class="bv-ty br">${sv('globe')}<img src="${esc(d)}" alt=""></span>` : `<span class="bv-ty" data-ico="${esc(b)}">${sv('globe')}</span>`; }
    return `<span class="bv-ty">${sv('globe')}</span>`;
  }
  const favSrv = d => (typeof SRV === 'function' ? SRV : (x => x))('/api/favicon?h=' + encodeURIComponent(d) + '&v=2');
  const FAV_NEXT = "var n=+(this.dataset.f||0)+1;this.dataset.f=n;if(n===1)this.src='https://'+this.dataset.d+'/apple-touch-icon.png';else if(n===2)this.src='https://'+this.dataset.d+'/favicon.ico';else this.remove()";
  const tile = (s, o = {}) => `<div class="bv-t${s.bad && !inWell(s) ? ' bad' : ''}${o.team ? ' team' : ''}${BV.busy.has(s.key) ? ' busy' : ''}${o.cls ? ' ' + o.cls : ''}" data-k="${esc(s.key)}">
    ${o.team ? `<span class="bv-lk">${sv('lock')}</span>` : ''}${o.chk ? `<span class="bv-chk">${sv('check')}</span>` : ''}
    ${logo(s)}<span class="bv-nm">${esc(s.type === 'site' ? s.label : s.name)}</span>${o.chk && s.hosts.size > 1 ? `<span class="bv-hs">${addrN(s.hosts.size)}</span>` : ''}</div>`;
  const elOf = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };

  /* синхронизация без перерисовки: старые плитки на месте, новые — в конец и проявляются, ушедшие тают, соседи доезжают */
  function sync(box, want, make) {
    const nodes = [...box.querySelectorAll(':scope > .bv-t')];
    const before = new Map(nodes.map(n => [n, n.getBoundingClientRect()]));
    const keys = new Set(want.map(s => s.key)), have = new Set();
    for (const n of nodes) {
      if (!keys.has(n.dataset.k)) {
        const r = before.get(n), f = n.cloneNode(true);
        f.classList.add('bv-fade'); f.classList.remove('in', 'bv-hide');
        f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
        document.body.appendChild(f); requestAnimationFrame(() => f.classList.add('out')); setTimeout(() => f.remove(), 380);
        n.remove();
      } else {
        have.add(n.dataset.k);
        const s = BV.svc.get(n.dataset.k), fresh = elOf(make(s));
        if (fresh.className.replace(' in', '') !== n.className.replace(' in', '').replace(' bv-hide', '') || fresh.querySelector('.bv-nm').textContent !== n.querySelector('.bv-nm').textContent) {
          const hid = n.classList.contains('bv-hide'); n.className = fresh.className; if (hid) n.classList.add('bv-hide');
          n.querySelector('.bv-nm').textContent = fresh.querySelector('.bv-nm').textContent;
          const lk = n.querySelector('.bv-lk'), flk = fresh.querySelector('.bv-lk');
          if (!!lk !== !!flk) { if (lk) lk.remove(); else n.prepend(flk); }
        }
      }
    }
    const added = [];
    for (const s of want) if (!have.has(s.key)) { const n = elOf(make(s)); n.classList.add('in'); box.appendChild(n); added.push(n); }
    for (const [n, b] of before) {
      if (!n.isConnected) continue;
      const a = n.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
      if (!dx && !dy) continue;
      n.style.transition = 'none'; n.style.transform = `translate(${dx}px,${dy}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { n.style.transition = 'transform .5s var(--ease)'; n.style.transform = ''; }));
    }
    setTimeout(() => added.forEach(n => n.classList.remove('in')), 650);
  }

  // ---------------- главный экран вкладки ----------------
  let root = null;
  function vpnOn() { try { return JSON.parse(nat('vpnState') || '{}').state === 'on'; } catch (e) { return false; } }
  function screen(el) {
    const scr = el.closest('.screen'); if (scr) scr.classList.add('bv-scr');
    el.innerHTML = `<div class="bv">
      <div class="bv-bar"><h1 class="large">Без VPN</h1><button class="bv-lb" data-act="bv-var" aria-label="Другой вид">${sv('swap')}</button><button class="bv-lb" data-act="bv-list" aria-label="Мой список">${sv('list')}<span class="num">0</span></button></div>
      <div class="bv-well"><div class="bv-wh"><span class="bv-ic">${sv('split')}</span><span class="bv-wt">Через обычный интернет</span><span class="num"></span><span class="sp"></span>
        <button class="bv-add" data-act="bv-add" aria-label="Добавить сайт">${sv('plus')}</button></div>
        <div class="bv-wb"><div class="bv-empty">${sv('split')}</div></div></div>
      <div class="bv-now"><div class="bv-nh"><b>Через VPN</b><span class="num"></span><span class="bv-bad">${sv('warn')}<em></em></span><span class="sp"></span>
        <button class="round" data-act="bv-all" aria-label="Все соединения">${sv('expand')}</button></div><div class="bv-strip"></div></div>
    </div>`;
    root = el.querySelector('.bv');
    fit();
    exRead();
    if (!BV.mine) loadMine();
    tick(true);
    const strip = root.querySelector('.bv-strip');
    strip.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  }
  // высота: от верха экрана до нижней панели — лунка тянется, полоса прижата книзу
  function fit() {
    if (!root || !root.isConnected) return;
    const tb = document.querySelector('.tabbar'), tbH = tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect().height : 0;
    const top = root.getBoundingClientRect().top;
    root.style.height = Math.max(300, innerHeight - top - tbH - 8) + 'px';
  }
  addEventListener('resize', () => setTimeout(fit, 50));

  async function loadMine() {
    try { BV.mine = await api('/api/sites'); } catch (e) { BV.mine = BV.mine || { mine: [] }; }
    paint();
  }

  function paint() {
    if (!root || !root.isConnected) return;
    const all = [...BV.svc.values()].sort((a, b) => a.first - b.first);
    const w = all.filter(inWell), s = vpnOn() ? all.filter(inStrip) : [];
    const wb = root.querySelector('.bv-wb'), strip = root.querySelector('.bv-strip');
    if (!drag) {
      sync(wb, w, x => tile(x, { team: team(x) }));
      if (vpnOn()) {
        const off = strip.querySelector('.bv-off'); if (off) off.remove();
        // два ряда по четыре; не помещается — последняя клетка «Ещё N» с мини-значками скрытых, по нажатию — все соединения
        const cap = 8, show = s.length > cap ? s.slice(0, cap - 1) : s, rest = s.slice(show.length);
        sync(strip, show, x => tile(x));
        let more = strip.querySelector('.bv-more');
        if (rest.length) {
          if (!more) { more = document.createElement('button'); more.className = 'bv-more'; more.dataset.act = 'bv-all'; }
          const mini = rest.slice(0, 4).map(x => {
            const src = x.type === 'app' ? (WIN ? (x.path && nat('appIcon', x.path)) || '' : x.pkg ? '/__appicon/' + encodeURIComponent(x.pkg) : '')
              : favSrv(baseOf([...x.hosts][0] || x.label));
            return `<i style="background:${colorOf(x.name)}">${esc((x.name[0] || '?').toUpperCase())}${src ? `<img src="${esc(src)}" alt="" onload="this.parentNode.style.background='${x.type === 'site' ? '#f4f4f5' : 'transparent'}'" onerror="this.remove()">` : ''}</i>`;
          }).join('');
          const html = `<span class="st">${mini}</span><b>Ещё ${rest.length}</b>`;
          if (more.dataset.h !== html) { more.dataset.h = html; more.innerHTML = html; }
          strip.appendChild(more);   // всегда последней
        } else if (more) more.remove();
      } else if (!strip.querySelector('.bv-off')) {
        strip.innerHTML = `<div class="bv-off"><button class="round" data-act="bv-on" aria-label="Включить VPN">${sv('power')}</button></div>`;
      }
    }
    wb.classList.toggle('has', w.length > 0);
    root.querySelector('.bv-wh .num').textContent = w.length || '';
    root.querySelector('.bv-nh .num').textContent = s.length || '';
    const nb = s.filter(x => x.bad).length, b = root.querySelector('.bv-bad');
    b.classList.toggle('on', nb > 0); b.querySelector('em').textContent = nb;
    root.querySelector('.bv-lb .num').textContent = mineCount();
  }
  const mineCount = () => mineServices().length;

  function tick(first) {
    clearTimeout(BV.timer);
    const a2 = root2 && root2.isConnected;
    if (!a2 && (!root || !root.isConnected)) { if (!first) return; }
    ingest(); a2 ? paint2() : paint();
    BV.timer = setTimeout(() => tick(false), 2000);
  }

  // окно Windows прислало значок exe — вставить во все плитки этой программы
  document.addEventListener('layer-icon', e => {
    const d = e.detail || {}; if (!d.path || !d.icon) return;
    document.querySelectorAll('.bv-ty[data-ico]').forEach(el => {
      if (el.dataset.ico !== d.path) return;
      el.removeAttribute('data-ico'); el.classList.add('br'); el.insertAdjacentHTML('beforeend', `<img src="${esc(d.icon)}" alt="">`);
    });
    document.querySelectorAll('.bv-lg[data-ico]').forEach(el => {
      if (el.dataset.ico !== d.path || el.querySelector('img')) return;
      const im = new Image(); im.alt = ''; im.onload = () => el.classList.add('fav'); im.src = d.icon; el.appendChild(im);
    });
  });

  // внешние IPv4 соединения (без локальных, служебных и адреса нашего сервера)
  const pubIPs = s => [...(s.ips || [])].filter(ip => /^\d+\.\d+\.\d+\.\d+$/.test(ip)
    && !/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|22[4-9]\.|2[3-5]\d\.)/.test(ip));

  // ---------------- перевести «Без VPN» / обратно ----------------
  async function put(key) {
    const s = BV.svc.get(key); if (!s || BV.busy.has(key)) return;
    if (wholeApp(s)) {   // приложение целиком — мгновенно, на самом телефоне
      exRead(); BV.ex.add(s.pkg); nat('setExcluded', JSON.stringify([...BV.ex]));
      BV.moved.set(key, Date.now()); saveMoved(); haptic('ok'); toast(s.name + ' — без VPN', 'check'); paint(); return;
    }
    const hosts = [...s.hosts];
    // программа ходит по голым адресам (Windows: имя сайта не узнать, как у saby) — пускаем мимо VPN её адреса
    const targets = hosts.length ? [...new Set(hosts.map(baseOf))].slice(0, 10) : pubIPs(s).slice(0, 10);
    if (!targets.length) { toast('У этого соединения нет адреса', 'info'); return; }
    BV.busy.add(key); BV.moved.set(key, Date.now()); saveMoved(); paint();
    try {
      const r = await api('/api/sites/analyze', { body: { targets, hosts } });
      const fresh = (r.entries || []).filter(e => !e.in_ours && e.checked !== false);
      if (!fresh.length) {
        if ((r.entries || []).some(e => e.in_ours)) { toast('Уже в общем списке — идёт мимо VPN', 'check'); }
        else { BV.moved.delete(key); saveMoved(); toast('Адреса не нашлись', 'alert'); }
      } else {
        await api('/api/sites/add', { body: { entries: fresh.map(e => ({ host: e.host, ips: e.ips, note: e.note })), src: 'conn' } });
        addedSet(key, [...new Set([...addedGet(key), ...fresh.map(e => e.host), ...fresh.map(e => String(e.host).replace(/^www\./, ''))])]);   // сервер хранит без «www.»
        nat('sitesChanged'); haptic('ok'); toast(s.name + ' — без VPN', 'check');
        BV.mine = await api('/api/sites');
      }
    } catch (e) { BV.moved.delete(key); saveMoved(); fail(e); }
    BV.busy.delete(key); paint();
  }
  async function unput(key) {
    const s = BV.svc.get(key); if (!s) return;
    const wasMoved = BV.moved.has(key);
    BV.moved.delete(key); saveMoved();
    if (wholeApp(s)) { exRead(); BV.ex.delete(s.pkg); nat('setExcluded', JSON.stringify([...BV.ex])); haptic('ok'); toast(s.name + ' — через VPN', 'shield'); paint(); return; }
    const bases = new Set([...s.hosts].map(baseOf));
    const hosts = ((BV.mine && BV.mine.mine) || []).map(e => e.host).filter(h => bases.has(baseOf(h)));
    // у админа добавленное уходит в общий список, в «своём» его нет: убираем ровно то, что вносили (с поддоменами)
    addedGet(key).forEach(h => { if (!hosts.includes(h)) hosts.push(h); });
    if (wasMoved && !addedGet(key).length) [...s.hosts].forEach(h => { if (!hosts.includes(h)) hosts.push(h); });
    if (!hosts.length) { paint(); return; }
    BV.busy.add(key); paint();
    try { await api('/api/sites/remove', { body: { hosts } }); addedSet(key, null); nat('sitesChanged'); haptic('ok'); toast(s.name + ' — через VPN', 'shield'); BV.mine = await api('/api/sites'); }
    catch (e) { fail(e); }
    BV.busy.delete(key); paint();
  }

  // ---------------- перетаскивание: взмах вверх из полосы, из лунки вниз ----------------
  let drag = null, press = null;
  const hit = (n, e) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  function nope(t) { t.classList.remove('nope'); void t.offsetWidth; t.classList.add('nope'); haptic('err'); }
  document.addEventListener('pointerdown', e => {
    if (!root || !root.isConnected || e.button > 0) return;
    const t = e.target.closest('.bv .bv-wb .bv-t, .bv .bv-strip .bv-t');
    if (!t) return;
    if (t.classList.contains('team')) { nope(t); return; }
    if (t.classList.contains('busy')) return;
    const sc = t.parentElement;
    press = { t, k: t.dataset.k, x: e.clientX, y: e.clientY, sc, sl: sc.scrollLeft, from: sc.classList.contains('bv-strip') ? 'strip' : 'well', pid: e.pointerId, mode: null };
    press.timer = setTimeout(() => { if (press && !press.mode) startDrag(e); }, 280);   // долгое нажатие — тоже берёт
  });
  addEventListener('pointermove', e => {
    if (!press || e.pointerId !== press.pid) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!press.mode) {
      if (Math.hypot(dx, dy) > 7) startDrag(e);   // полоса — сетка без прокрутки: любой сдвиг берёт плитку
    }
    if (press && press.mode === 'scroll' && e.pointerType === 'mouse') press.sc.scrollLeft = press.sl - dx;
    if (drag) moveDrag(e);
  });
  addEventListener('pointerup', e => { if (press) clearTimeout(press.timer); if (drag) endDrag(e); press = null; });
  addEventListener('pointercancel', () => { if (press) clearTimeout(press.timer); if (drag) cancelDrag(); press = null; });

  function startDrag(e) {
    press.mode = 'drag'; clearTimeout(press.timer);
    const s = BV.svc.get(press.k); if (!s) return;
    const r = press.t.getBoundingClientRect();
    const g = document.createElement('div'); g.className = 'bv-ghost';
    g.appendChild(elOf(tile(s))); g.firstElementChild.style.width = '76px';
    document.body.appendChild(g);
    drag = { g, t: press.t, k: press.k, from: press.from, sy: press.y, x0: r.left + r.width / 2 - 38, y0: r.top };
    press.t.classList.add('bv-hide'); root.classList.add(press.from === 'strip' ? 'drag-in' : 'drag-out');
    haptic();
    moveDrag(e);
  }
  function moveDrag(e) {
    drag.g.style.transform = `translate(${e.clientX - 38}px,${e.clientY - 30}px) rotate(${Math.max(-8, Math.min(8, (e.movementX || 0) * .6))}deg)`;
    const well = root.querySelector('.bv-well'), now = root.querySelector('.bv-now');
    const tg = drag.from === 'strip' ? (hit(well, e) ? 'in' : null) : (hit(now, e) ? 'out' : null);
    well.classList.toggle('over', tg === 'in'); now.classList.toggle('over', tg === 'out');
    if (tg && tg !== drag.tg) hapticSel();
    drag.tg = tg;
  }
  function endDrag(e) {
    if (!drag.tg && drag.from === 'strip' && drag.sy - e.clientY > 45) drag.tg = 'in';   // взмах вверх — точно попадать не нужно
    if (!drag.tg) return cancelDrag();
    const { g, k, tg } = drag; cleanup();
    if (tg === 'in') { BV.moved.set(k, Date.now()); saveMoved(); }
    paint();
    const box = root.querySelector(tg === 'in' ? '.bv-wb' : '.bv-strip'), n = [...box.querySelectorAll('.bv-t')].find(x => x.dataset.k === k);
    if (n) {
      n.classList.add('bv-hide');
      if (tg === 'out') n.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
      setTimeout(() => {
        const r = n.getBoundingClientRect();
        g.classList.add('fly'); g.style.transform = `translate(${r.left + r.width / 2 - 38}px,${r.top}px)`;
        setTimeout(() => { g.remove(); n.classList.remove('bv-hide', 'in'); }, 430);
      }, 30);
    } else g.remove();
    haptic('medium');
    (tg === 'in' ? put : unput)(k);
  }
  function cancelDrag() {
    const { g, t } = drag;
    g.classList.add('fly'); g.style.transform = `translate(${drag.x0}px,${drag.y0}px)`;
    setTimeout(() => { g.remove(); t.classList.remove('bv-hide'); }, 430);
    cleanup();
  }
  function cleanup() {
    if (root) { root.querySelector('.bv-well').classList.remove('over'); root.querySelector('.bv-now').classList.remove('over'); root.classList.remove('drag-in', 'drag-out'); }
    drag = null;
  }

  // ---------------- весь экран: все соединения ----------------
  function pgAll(el) {
    const q = BV.q.toLowerCase();
    const ok = s => live(s) && (BV.filter === 'all' || s.type === BV.filter) && (!q || s.name.toLowerCase().includes(q) || [...s.hosts].some(h => h.includes(q)));
    const all = [...BV.svc.values()].sort((a, b) => a.first - b.first);
    const off = all.filter(s => ok(s) && inWell(s)), on = BV.only === 'off' ? [] : all.filter(s => ok(s) && inStrip(s));
    const t = s => tile(s, { chk: 1, team: team(s), cls: BV.sel.has(s.key) ? 'sel' : '' });
    const first = !el.querySelector('.bv-grid');
    if (first) {
      el.innerHTML = `<h1 class="large">${BV.only === 'off' ? 'Через обычный интернет' : 'Текущие соединения'}</h1><input class="field bv-q" type="search" placeholder="Сайт или приложение" autocomplete="off" value="${esc(BV.q)}">
        <div class="bv-seg">${[['all', 'Все', ''], ['site', 'Сайты', 'globe'], ['app', 'Приложения', 'app']].map(([f, tx, i]) => `<button class="${BV.filter === f ? 'on' : ''}" data-act="bv-f" data-f="${f}">${i ? sv(i) : ''}${tx}</button>`).join('')}</div>
        <div class="bv-grid"></div>
        <div class="bv-acts"></div>`;
      el.querySelector('.bv-q').addEventListener('input', e => { BV.q = e.target.value.trim(); pgAll(el); });
    }
    el.querySelector('.bv-grid').innerHTML = (off.length ? `<div class="bv-gsec direct">Через обычный интернет<span class="num">${off.length}</span></div>` + off.map(t).join('') : '')
      + (on.length ? `<div class="bv-gsec">Через VPN<span class="num">${on.length}</span></div>` + on.map(t).join('') : '');
    acts(el);
  }
  // кнопки внизу — только то, что с выбранным можно сделать: из «Через VPN» — пустить мимо, из своего «Через обычный интернет» — вернуть в VPN;
  // сервис из нашего списка (замок) — российский, через VPN он не работает: вместо кнопки так и пишем
  const acts = el => {
    const a = el.querySelector('.bv-acts'); if (!a) return;
    let nOff = 0, nOn = 0, nTeam = 0;
    for (const k of BV.sel) { const s = BV.svc.get(k); if (!s) continue; if (team(s)) nTeam++; else if (inWell(s)) nOn++; else nOff++; }
    const cnt = n => n > 1 ? `<span class="cnt">${n}</span>` : '';
    const html = `<button class="x" data-act="bv-clr" aria-label="Снять выбор">${sv('close')}</button>`
      + (nOff ? `<button class="d" data-act="bv-to" data-on="1">${sv('split')}Запускать без VPN${cnt(nOff)}</button>` : '')
      + (nOn ? `<button class="v" data-act="bv-to" data-on="0">${sv('shield')}Запускать через VPN${cnt(nOn)}</button>` : '')
      + (!nOff && !nOn && nTeam ? `<div class="bv-note">${sv('lock')}<span>Российский сервис — через VPN он не работает</span></div>` : '');
    if (a.dataset.h !== html) { a.dataset.h = html; a.innerHTML = html; }
    a.classList.toggle('on', BV.sel.size > 0);
  };
  document.addEventListener('click', e => {
    const g = e.target.closest('.bv-grid .bv-t'); if (!g) return;
    // выбор только внутри одной группы: плитка из другой группы начинает выбор заново (смешанного выбора нет — внизу всегда одно действие)
    const grp = s => !s ? '' : team(s) ? 'team' : inWell(s) ? 'off' : 'on';
    const k = g.dataset.k, s = BV.svc.get(k), first = BV.svc.get([...BV.sel][0]);
    if (!BV.sel.has(k) && first && (grp(first) !== grp(s) || grp(s) === 'team')) {
      BV.sel.clear(); g.closest('.bv-grid').querySelectorAll('.bv-t.sel').forEach(x => x.classList.remove('sel'));
    }
    BV.sel.has(k) ? BV.sel.delete(k) : BV.sel.add(k); g.classList.toggle('sel'); hapticSel(); acts(g.closest('.pg'));
  });

  // ---------------- свой список ----------------
  function mineServices() {
    const by = new Map();
    for (const e of ((BV.mine && BV.mine.mine) || [])) {
      const nm = isIP(e.host) || /\//.test(e.host) ? e.host : nameOf(e.host);
      const ip = isIP(e.host) || /\//.test(e.host);
      const g = by.get(nm) || { name: nm, label: ip ? (/\//.test(e.host) ? 'подсеть' : 'адрес') : baseOf(e.host), hosts: [], type: ip ? 'ip' : 'site' };
      g.hosts.push(e.host); by.set(nm, g);
    }
    const out = [...by.values()];
    if (!WIN && typeof appJ === 'function') {
      exRead();
      const apps = appJ('apps', []) || [], nm = new Map(apps.map(a => [a.p, a.n]));
      BV.ex.forEach(p => out.push({ name: nm.get(p) || p, pkg: p, type: 'app', hosts: [] }));
    }
    return out;
  }
  function pgMine(el) {
    const list = mineServices();
    const nav = el.closest('.screen') && el.closest('.screen').querySelector('.nav > span');
    if (nav) nav.outerHTML = `<div class="nav-r"><button class="round" data-act="bv-imp" aria-label="Перенести из AmneziaVPN">${sv('imp')}</button>
      <button class="round" data-act="bv-add" aria-label="Добавить сайт">${sv('plus')}</button></div>`;
    const row = (x, i) => {
      const s = { name: x.name, label: x.label || x.name, type: x.type, pkg: x.pkg, hosts: new Set(x.hosts) };
      return `<div class="bv-lr st-in" style="animation-delay:${Math.min(i, 12) * 26}ms">${logo(s)}<div class="tx"><b>${esc(x.name)}</b><small>${x.type === 'app' ? 'Приложение' : esc(x.hosts.length > 1 ? addrN(x.hosts.length) : x.type === 'ip' ? x.label : x.label)}</small></div>
        <button class="rm" data-act="bv-rm" data-t="${x.type}" data-p="${esc(x.pkg || '')}" data-h="${esc(x.hosts.join(' '))}" aria-label="Вернуть в VPN">${sv('close')}</button></div>`;
    };
    el.innerHTML = `<h1 class="large">Мой список</h1>${list.length ? list.map(row).join('') : `<div class="cn-empty">${sv('split')}</div>`}`;
    if (!BV.mine) loadMine().then(() => { if (el.isConnected) pgMine(el); });
  }

  // ---------------- перенос своего списка из AmneziaVPN ----------------
  // Windows: окно само читает «мимо VPN» установленной Amnezia (одно нажатие). Остальные (и Windows без Amnezia) — файл
  // её «Экспорта» (JSON) или список строк. Всё ложится в свой список аккаунта — на других устройствах он тот же
  let impItems = null;
  function impFile() {
    let f = document.getElementById('bv-impf');
    if (!f) {
      f = document.createElement('input'); f.type = 'file'; f.id = 'bv-impf'; f.hidden = true; f.accept = '.json,.txt,application/json,text/plain';
      f.addEventListener('change', async () => {
        const x = f.files[0]; f.value = ''; if (!x) return;
        if (x.size > 5 << 20) return fail(new Error('Файл больше 5 МБ'));
        const fd = new FormData(); fd.append('file', x, x.name);
        await impSend(fd);
      });
      document.body.appendChild(f);
    }
    f.click();
  }
  const roll = (el, to) => {   // число набегает
    const t0 = performance.now(), D = 900;
    const st = now => { if (!el.isConnected) return; const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString('ru-RU'); if (k < 1) requestAnimationFrame(st); };
    requestAnimationFrame(st);
  };
  function impSheet() {
    if (!(WIN && typeof NATIVE.amnezia === 'function')) return impFile();
    sheet(`<div class="bv-imp"><div class="bv-amz">${sv('imp')}</div><h2>AmneziaVPN</h2><div class="bv-impn"><b>…</b></div>
      <div class="cta-wrap"><button class="pill" data-act="bv-impgo" disabled>${sv('imp')}<span>Перенести</span></button>
      <button class="round" data-act="bv-impfile" aria-label="Из файла">${sv('file')}</button></div></div>`);
    let done = false;
    const on = e => {
      done = true; document.removeEventListener('layer-amz', on);
      const d = e.detail || {}, list = (d.sites || []).filter(x => x && x.hostname);
      const box = document.querySelector('#sheet .bv-imp'); if (!box) return;
      if (!list.length) { sheetClose(); return impFile(); }   // Amnezia здесь нет или список пуст — сразу файл
      impItems = list;
      roll(box.querySelector('.bv-impn b'), list.length);
      box.querySelector('[data-act="bv-impgo"]').disabled = false;
    };
    document.addEventListener('layer-amz', on);
    nat('amnezia');
    setTimeout(() => { if (!done) { document.removeEventListener('layer-amz', on); const b = document.querySelector('#sheet .bv-imp'); if (b) { sheetClose(); impFile(); } } }, 6000);
  }
  async function impSend(body, btn) {
    if (btn) { btn.disabled = true; btn.classList.add('busy'); }
    try {
      const r = await api('/api/sites/import', { body });
      haptic('ok'); sheetClose();
      toast(r.added ? `Перенесено ${r.added.toLocaleString('ru-RU')}` : (r.dup_ours || r.dup_mine) ? 'Всё это уже есть в списке' : 'Нечего переносить', r.added ? 'check' : 'info');
      if (r.added || r.dup_ours) { nat('sitesChanged'); BV.mine = await api('/api/sites'); }
      const t = S.stack[S.stack.length - 1]; if (t && t.render === pgMine) pgMine(t.el.querySelector('.pg'));
      paint();
    } catch (e) { fail(e); }
    if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('busy'); }
  }

  // добавить сайт руками: адрес → сервер находит адреса сервиса → сразу «Без VPN»
  function addSheet() {
    sheet(`<h2>Добавить сайт</h2><div class="bv-addf"><input class="field" id="bv-host" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Адрес сайта">
      <button class="round add" data-act="bv-addgo" aria-label="Без VPN">${sv('split')}</button></div>`);
    const i = $('#bv-host'); setTimeout(() => i && i.focus(), 250);
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A['bv-addgo']($('[data-act="bv-addgo"]')); } });
  }

  Object.assign(A, {
    'bv-list': () => push(pgMine),
    'bv-all': () => { BV.sel.clear(); BV.only = null; push(pgAll); },
    'bv-cage': () => { BV.sel.clear(); BV.only = 'off'; haptic(); push(pgAll); },   // раскрыть «тюрьму»: только то, что идёт мимо VPN
    'bv-var': b => {
      const v2now = !!b.closest('.bv2'); try { localStorage.setItem('bvVar', v2now ? '1' : '2'); } catch (e) { /* нет */ }
      const pg = b.closest('.bv, .bv2').parentElement; hapticSel();
      if (v2now) { cancelAnimationFrame(L2.raf); root2 = null; screen(pg); } else { root = null; screen2(pg); }
    },
    'bv-on': () => { haptic('medium'); nat('connect'); },
    'bv-add': () => addSheet(),
    'bv-imp': () => impSheet(),
    'bv-impfile': () => { sheetClose(); impFile(); },
    'bv-impgo': b => impItems && impSend({ items: impItems }, b),
    'bv-addgo': async b => {
      const v = (($('#bv-host') || {}).value || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (!v) return;
      b.disabled = true;
      try {
        const r = await api('/api/sites/analyze', { body: { targets: [v], hosts: [] } });
        const fresh = (r.entries || []).filter(e => !e.in_ours && e.checked !== false);
        if (!fresh.length) { toast((r.entries || []).length ? 'Уже в общем списке — идёт мимо VPN' : 'Адреса не нашлись', (r.entries || []).length ? 'check' : 'alert'); }
        else {
          await api('/api/sites/add', { body: { entries: fresh.map(e => ({ host: e.host, ips: e.ips, note: e.note })), src: 'manual' } });
          nat('sitesChanged'); haptic('ok'); toast(nameOf(v) + ' — без VPN', 'check');
          BV.mine = await api('/api/sites');
        }
        sheetClose(); const t = S.stack[S.stack.length - 1]; if (t && t.render === pgMine) pgMine(t.el.querySelector('.pg')); paint();
      } catch (e) { b.disabled = false; fail(e); }
    },
    'bv-rm': async b => {
      const r = b.closest('.bv-lr'); r.classList.add('out');
      try {
        if (b.dataset.t === 'app') { exRead(); BV.ex.delete(b.dataset.p); nat('setExcluded', JSON.stringify([...BV.ex])); BV.moved.delete('app:' + b.dataset.p); }
        else {
          const hs = b.dataset.h.split(' ').filter(Boolean);
          await api('/api/sites/remove', { body: { hosts: hs } }); nat('sitesChanged'); BV.mine = await api('/api/sites');
          hs.forEach(h => BV.moved.delete('site:' + nameOf(h)));   // убрал из списка — и из лунки сразу
        }
        saveMoved(); haptic('ok');
        setTimeout(() => { const pg = b.closest('.pg') || r.closest('.pg'); if (pg) pgMine(pg); }, 300);
      } catch (e) { r.classList.remove('out'); fail(e); }
    },
    'bv-f': b => { BV.filter = b.dataset.f; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); hapticSel(); pgAll(b.closest('.pg')); },
    'bv-clr': b => { BV.sel.clear(); pgAll(b.closest('.pg')); },
    'bv-to': async b => {
      const on = b.dataset.on === '1', keys = [...BV.sel]; BV.sel.clear();
      const pg = b.closest('.pg'); pgAll(pg);
      for (const k of keys) { const s = BV.svc.get(k); if (!s) continue; if (on && !inWell(s)) await put(k); else if (!on && inWell(s) && !team(s)) await unput(k); }
      if (pg.isConnected) pgAll(pg);
    },
  });


  // ================= вариант 2: живая лента → линии к VPN, «тюрьма» для того, что идёт мимо =================
  // Всё движение — один игровой цикл (requestAnimationFrame, translate3d), без перерисовок DOM: лента едет слева направо,
  // от каждого значка к узлу VPN тянется линия с бегущим трафиком; значок, брошенный в «тюрьму», рвёт свою линию.
  const css2 = `
.bv2 { position: relative; display: flex; flex-direction: column; min-height: 0; user-select: none; -webkit-user-select: none; --ice: 150, 200, 255; }
.bv2-cage { position: relative; flex: none; height: 172px; margin: 14px 0 0; border-radius: 28px; overflow: hidden; cursor: pointer; z-index: 2;
  background: radial-gradient(120% 90% at 50% 0%, rgba(var(--ice),.09), transparent 62%), #0c0c0f; box-shadow: inset 0 0 0 1px rgba(var(--ice),.14);
  transition: box-shadow .35s, transform .35s var(--ease); }
.bv2-cage::after { content: ""; position: absolute; left: 0; right: 0; top: 54px; bottom: 0; pointer-events: none; z-index: 3;
  background: repeating-linear-gradient(90deg, transparent 0 25px, rgba(14,14,18,.85) 25px 26px, rgba(214,222,240,.30) 26px 28px, rgba(255,255,255,.08) 28px 29px, transparent 29px 31px); }
.bv2-cage::before { content: ""; position: absolute; left: 0; right: 0; top: 52px; height: 4px; z-index: 4; pointer-events: none; border-radius: 2px;
  background: linear-gradient(180deg, rgba(230,236,250,.38), rgba(120,128,150,.25)); box-shadow: 0 2px 6px rgba(0,0,0,.5); }
.bv2-cage.over { box-shadow: inset 0 0 0 2px rgba(var(--ice),.65), 0 0 44px rgba(var(--ice),.2); transform: scale(1.015); }
.bv2-cage.gulp { animation: bv2-gulp .55s var(--ease); }
@keyframes bv2-gulp { 35% { transform: scale(1.035); } }
.bv2-ch { position: relative; z-index: 5; display: flex; align-items: center; gap: 8px; height: 52px; padding: 0 10px 0 14px; font-size: 15px; font-weight: 700; }
.bv2-ch .bv-ic { width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; background: rgba(var(--ice),.12); color: rgb(var(--ice)); }
.bv2-ch .bv-ic svg { width: 17px; height: 17px; }
.bv2-ch .num { color: var(--dim); font-weight: 600; font-size: 14px; }
.bv2-ch .sp { flex: 1; }
.bv2-ch .chev { width: 30px; height: 30px; display: grid; place-items: center; color: var(--dim); }
.bv2-ch .chev svg { width: 18px; height: 18px; }
.bv2-yard { position: absolute; left: 0; right: 0; top: 56px; bottom: 0; z-index: 1; }
.bv2-pr { position: absolute; left: 0; top: 0; width: 38px; height: 38px; will-change: transform, opacity; transition: opacity .6s; }
.bv2-pr .bv-lg { width: 38px; height: 38px; border-radius: 12px; font-size: 14px; filter: saturate(.7) brightness(.8); }
.bv2-pr .bv-lg.site { border-radius: 50%; }
.bv2-pr .bv-ty { display: none; }
.bv2-mid { position: relative; flex: 1; min-height: 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 22px; }
.bv2-node { position: relative; z-index: 2; width: 76px; height: 76px; border-radius: 50%; display: grid; place-items: center; color: var(--accent);
  background: radial-gradient(circle at 50% 35%, #20260f, #0c0e07 72%); box-shadow: 0 0 0 1.5px rgba(184,243,60,.5), 0 0 36px rgba(184,243,60,.28); transition: color .4s, box-shadow .4s; }
.bv2-node img { grid-area: 1 / 1; width: 46px; height: 46px; object-fit: contain; transition: opacity .4s; filter: drop-shadow(0 0 10px rgba(184,243,60,.35)); }
.bv2-node .g { opacity: 0; filter: none; }
.bv2.off .bv2-node .l { opacity: 0; } .bv2.off .bv2-node .g { opacity: .8; }
.bv2 img, .bv2-ghost img { -webkit-user-drag: none; user-drag: none; }
.bv2-it, .bv2-it * { -webkit-touch-callout: none; }
.bv2-it img { pointer-events: none; }
.bv2-node::before, .bv2-node::after { content: ""; position: absolute; inset: -8px; border-radius: 50%; border: 1px solid rgba(184,243,60,.3); animation: bv2-pulse 2.8s ease-out infinite; }
.bv2-node::after { animation-delay: 1.4s; }
@keyframes bv2-pulse { from { transform: scale(.88); opacity: .9; } to { transform: scale(1.45); opacity: 0; } }
.bv2-node.hit { animation: bv2-hit .5s var(--ease); }
@keyframes bv2-hit { 40% { transform: scale(1.08); } }
.bv2-nl { position: relative; z-index: 2; margin-bottom: 12px; display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 700; }
.bv2-nl .num { color: var(--dim); font-weight: 600; font-size: 14px; }
.bv2-mid .round { position: absolute; right: 0; top: calc(50% - 74px); z-index: 2; }
.bv2.off .bv2-node { color: var(--dim); box-shadow: 0 0 0 1.5px rgba(255,255,255,.12); background: #111114; }
.bv2.off .bv2-node::before, .bv2.off .bv2-node::after { display: none; }
.bv2-band { position: relative; z-index: 2; flex: none; height: 116px; margin: 0 -16px 6px; overflow: hidden; touch-action: none;
  -webkit-mask: linear-gradient(90deg, transparent, #000 36px, #000 calc(100% - 36px), transparent); }
.bv2-bar { display: none; position: relative; z-index: 2; flex: none; height: 14px; margin: -2px 26px 4px; cursor: grab; touch-action: none; }
.bv2-bar::before { content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 2px; border-radius: 2px; background: rgba(255,255,255,.07); }
.bv2-bar i { position: absolute; top: 4px; left: 0; height: 6px; border-radius: 3px; background: rgba(var(--ice),.35); box-shadow: 0 0 10px rgba(var(--ice),.2);
  transition: height .2s, top .2s, background .2s; will-change: transform; }
.bv2-bar:hover i, .bv2-bar.on i { top: 3px; height: 8px; background: rgba(var(--ice),.6); }
.bv2-bar.on { cursor: grabbing; }
@media (hover: hover) and (pointer: fine) { .bv2-bar.has { display: block; } }
.bv2-band::before { content: ""; position: absolute; left: 0; right: 0; top: 4px; bottom: 4px; border-radius: 26px; background: linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,.015)); }
.bv2-it { position: absolute; left: 0; top: 14px; width: 80px; display: flex; flex-direction: column; align-items: center; gap: 6px; will-change: transform, opacity; transition: opacity .45s; }
.bv2-it .bv-lg { width: 60px; height: 60px; border-radius: 19px; font-size: 22px; transition: transform .2s var(--ease); }
.bv2-it .bv-lg.site { border-radius: 50%; }
.bv2-it .bv-nm { max-width: 78px; }
.bv2-it.hold { opacity: 0; transition: none; }
.bv2-it.gone { opacity: 0; }
.bv2-it.press .bv-lg { transform: scale(.92); }
.bv2-it.bad .bv-lg { box-shadow: 0 0 0 2px var(--bg), 0 0 0 3.5px rgba(255,178,63,.9), 0 0 16px rgba(255,178,63,.35); }
.bv2-band .bv-off { position: absolute; inset: 0; }
.bv2-lines { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; z-index: 1; }
.bv2-lines path { fill: none; stroke-linecap: round; }
.bv2-lines .ln { stroke: url(#bv2g); stroke-width: 1.7; stroke-dasharray: 3 7; animation: bv2-flow .9s linear infinite; }
.bv2-lines .ln.bad { stroke: rgba(255,178,63,.8); animation-duration: 2.4s; }
.bv2-lines .tau { stroke: url(#bv2g); stroke-width: var(--tw, 2.2); stroke-dasharray: none; animation: none; }
.bv2-lines .ln { transition: opacity .35s; }
.bv2-lines .brk { stroke: rgba(214,226,255,.9); stroke-width: 2; }
@keyframes bv2-flow { to { stroke-dashoffset: -10; } }
.bv2-ghost { position: fixed; left: 0; top: 0; z-index: 60; width: 80px; pointer-events: none; display: flex; flex-direction: column; align-items: center; gap: 6px; will-change: transform; }
.bv2-ghost .bv-lg { width: 64px; height: 64px; border-radius: 20px; font-size: 23px; box-shadow: 0 18px 44px rgba(0,0,0,.65); }
.bv2-ghost .bv-lg.site { border-radius: 50%; }
.bv2-ghost.fly { transition: transform .5s var(--ease), opacity .5s; }
.bv2-ghost .bv-nm { opacity: 0; }
/* обучение: в каждом шаге — уменьшенная копия настоящего экрана (тот же вид), поверх — показ действия */
.bvt-mini { position: relative; width: 100%; overflow: hidden; border-radius: 22px; margin: 4px 0 16px; background: var(--bg, #070709);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.bvt-clone { position: absolute; left: 50%; top: 0; transform-origin: 0 0; pointer-events: none; }
.bvt-clone .bv-bar, .bvt-clone .bv2-bar { visibility: hidden; }
.bvt-fg { position: absolute; left: 0; top: 0; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; z-index: 70; pointer-events: none;
  background: rgba(255,255,255,.2); box-shadow: 0 0 0 2px rgba(255,255,255,.65), 0 6px 18px rgba(0,0,0,.5); opacity: 0; }
.bvt-gh { position: absolute; left: 0; top: 0; z-index: 65; width: 80px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.bvt-gh .bv-lg { width: 64px; height: 64px; border-radius: 20px; box-shadow: 0 18px 44px rgba(0,0,0,.65); }
.bvt-gh .bv-lg.site { border-radius: 50%; }
.bvt-gh .bv-nm { display: none; }
.bvt-clone .bv2-pr .bv-lg { animation: bvt-drift 6s ease-in-out infinite; }
.bvt-clone .bv2-pr:nth-child(2n) .bv-lg { animation-duration: 7.5s; animation-direction: reverse; }
.bvt-clone .bv2-pr:nth-child(3n) .bv-lg { animation-duration: 5.2s; }
@keyframes bvt-drift { 33% { transform: translate(10px, 7px); } 66% { transform: translate(-8px, 11px); } }
.bvt-tap { position: absolute; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; z-index: 70; pointer-events: none;
  box-shadow: 0 0 0 2.5px rgba(255,255,255,.7); animation: bvt-tap 2.2s ease-out infinite; }
@keyframes bvt-tap { 0% { transform: scale(.35); opacity: 0; } 20% { opacity: 1; } 60%, 100% { transform: scale(1.5); opacity: 0; } }
.bvt-dots { display: flex; justify-content: center; gap: 6px; margin: 2px 0 14px; }
.bvt-dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--surface-3); transition: width .35s var(--ease), background .35s; }
.bvt-dots i.on { width: 18px; background: rgb(184,243,60); }
.bvt-in { animation: bv-in .4s var(--ease) both; }
.bvt-txt { color: var(--dim); font-size: 15px; line-height: 1.45; margin: 0 0 4px; }`;
  { const st2 = document.createElement('style'); st2.textContent = css2; document.head.appendChild(st2); }

  const L2 = { lane: new Map(), pris: new Map(), breaks: [], speed: 0, want: 26, last: 0, raf: 0, press: null, drag: null, geo: null, firstFill: true,
    pan: null, panDx: 0, fv: 0, userAt: 0, off: 0, bar: null };   // прокрутка рукой: сдвиг за кадр, скорость броска, когда трогали
  const SP = 88;   // шаг ленты
  let root2 = null;
  const ease = t => 1 - Math.pow(1 - t, 3);

  function screen2(el) {
    const scr = el.closest('.screen'); if (scr) scr.classList.add('bv-scr');
    el.innerHTML = `<div class="bv2">
      <div class="bv-bar"><h1 class="large">Без VPN</h1>
        <button class="bv-lb" data-act="bv-var" aria-label="Другой вид">${sv('swap')}</button>
        <button class="bv-lb" data-act="bv-list" aria-label="Мой список">${sv('list')}<span class="num">0</span></button></div>
      <div class="bv2-cage" data-act="bv-cage"><div class="bv2-ch"><span class="bv-ic">${sv('split')}</span>Через обычный интернет<span class="num"></span><span class="sp"></span><span class="chev">${sv('chev')}</span></div><div class="bv2-yard"></div></div>
      <div class="bv2-mid"><div class="bv2-nl">Через VPN<span class="num"></span></div><div class="bv2-node"><img class="l" src="brand/mark-lime-hd.png" alt="" draggable="false"><img class="g" src="brand/mark-grey.png" alt="" draggable="false"></div>
        <button class="round" data-act="bv-all" aria-label="Все соединения">${sv('expand')}</button></div>
      <div class="bv2-band"></div>
      <div class="bv2-bar"><i></i></div>
      <svg class="bv2-lines"><defs><linearGradient id="bv2g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(184,243,60)" stop-opacity=".95"/><stop offset="1" stop-color="rgb(150,200,255)" stop-opacity=".55"/></linearGradient></defs><g class="g-ln"></g><g class="g-brk"></g></svg>
    </div>`;
    root2 = el.querySelector('.bv2'); root = null;
    L2.lane.forEach(it => it.line && it.line.remove()); L2.lane.clear(); L2.pris.clear(); L2.breaks = []; L2.firstFill = true; L2.speed = 0;
    fit2(); exRead(); if (!BV.mine) loadMine();
    tick(true);
    const band = root2.querySelector('.bv2-band');
    band.addEventListener('pointerdown', down2);
    // колесо мыши (и тачпад) крутит ленту вбок
    band.addEventListener('wheel', e => { e.preventDefault(); L2.panDx -= (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1) * .9; L2.userAt = performance.now(); }, { passive: false });
    const bar = root2.querySelector('.bv2-bar');
    bar.addEventListener('pointerdown', e => { e.preventDefault(); bar.classList.add('on'); L2.bar = { x: e.clientX, pid: e.pointerId }; L2.userAt = performance.now(); try { bar.setPointerCapture(e.pointerId); } catch (x) { /* нет */ } });
    root2.addEventListener('dragstart', e => e.preventDefault());   // иначе Windows/браузер таскает саму картинку вместо значка
    cancelAnimationFrame(L2.raf); L2.last = 0; L2.raf = requestAnimationFrame(frame);
    // первый заход — короткое обучение снизу, пока не нажмут «Понял»
    if (!tourDone()) setTimeout(() => { if (root2 && root2.isConnected && !tourDone() && !(typeof SH !== 'undefined' && SH.open)) tour(0); }, 900);
  }

  // ---------- обучение: 1) что это за режим, 2) как убрать из VPN, 3) что за «тюрьма» ----------
  const tourDone = () => { try { return localStorage.getItem('bvTour') === '1'; } catch (e) { return true; } };
  // копия настоящего экрана, обрезанная по полосе [y0, y1] (в координатах экрана «Без VPN»), высотой H
  function miniShot(y0, y1, H) {
    const W = root2.offsetWidth, Hr = root2.offsetHeight, k = Math.min(320 / W, H / (y1 - y0));
    const box = document.createElement('div'); box.className = 'bvt-mini'; box.style.height = H + 'px';
    const c = root2.cloneNode(true); c.classList.add('bvt-clone');
    c.style.width = W + 'px'; c.style.height = Hr + 'px';
    c.style.transform = `translate(${(-W * k / 2).toFixed(1)}px,${(-y0 * k + (H - (y1 - y0) * k) / 2).toFixed(1)}px) scale(${k.toFixed(4)})`;
    box.appendChild(c);
    return { box, c, k };
  }
  // где элемент на экране «Без VPN» без учёта того, что шторка чуть уменьшила экран
  function relRect(el) {
    const R = root2.getBoundingClientRect(), q = R.width / root2.offsetWidth || 1, r = el.getBoundingClientRect();
    return { x: (r.left - R.left) / q, y: (r.top - R.top) / q, w: r.width / q, h: r.height / q };
  }
  let tourRaf = 0;
  function tour(n) {
    cancelAnimationFrame(tourRaf);
    const cage = relRect(root2.querySelector('.bv2-cage')), band = relRect(root2.querySelector('.bv2-band'));
    const y0 = cage.y - 6, y1 = band.y + band.h + 4;
    const scenes = [
      () => miniShot(y0, y1, 250),
      () => {   // палец берёт значок с ленты и уносит в тюрьму; связь натягивается и рвётся над решёткой
        const m = miniShot(y0, y1, 250), c = m.c;
        const its = [...root2.querySelectorAll('.bv2-it')].map(e => ({ e, r: relRect(e) })).filter(o => o.r.x > 30 && o.r.x + o.r.w < root2.offsetWidth - 30);
        const pick = its.sort((p, q) => Math.abs(p.r.x + 40 - root2.offsetWidth / 2) - Math.abs(q.r.x + 40 - root2.offsetWidth / 2))[0];
        if (!pick) return m;
        const it = L2.lane.get(pick.e.dataset.k), li = it ? [...root2.querySelectorAll('.g-ln path')].indexOf(it.line) : -1;
        const cIt = c.querySelector(`.bv2-it[data-k="${CSS.escape(pick.e.dataset.k)}"]`); if (cIt) cIt.style.visibility = 'hidden';
        if (li >= 0) { const pth = c.querySelectorAll('.g-ln path')[li]; pth && pth.remove(); }
        const node = relRect(root2.querySelector('.bv2-node')), nx = node.x + node.w / 2, ny = node.y + node.h - 4;
        const gh = document.createElement('div'); gh.className = 'bvt-gh'; gh.innerHTML = pick.e.innerHTML; c.appendChild(gh);
        const fg = document.createElement('i'); fg.className = 'bvt-fg'; c.appendChild(fg);
        const ns = 'http://www.w3.org/2000/svg', ln = document.createElementNS(ns, 'path'); ln.setAttribute('class', 'ln tau'); c.querySelector('.g-ln').appendChild(ln);
        const sp = document.createElementNS(ns, 'circle'); sp.setAttribute('fill', 'none'); sp.setAttribute('stroke', 'rgb(214,226,255)'); sp.setAttribute('stroke-width', '2'); c.querySelector('.g-brk').appendChild(sp);
        const cg = c.querySelector('.bv2-cage');
        const sx = pick.r.x, sy = pick.r.y, ex = cage.x + cage.w / 2 - 40, ey = cage.y + cage.h * .55 - 36;
        const t0 = performance.now(), P = 3600, ez = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const step = now => {
          if (!m.box.isConnected) return;
          const t = ((now - t0) % P) / P;
          const mv = ez(Math.max(0, Math.min(1, (t - .14) / .42)));   // 14–56 % — несём
          const x = sx + (ex - sx) * mv, y = sy + (ey - sy) * mv, held = t > .1 && t < .64, gone = t >= .64;
          const sc = gone ? Math.max(.4, 1 - (t - .64) * 4) : (held ? 1.06 : 1);
          gh.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${sc.toFixed(3)})`;
          gh.style.opacity = gone ? Math.max(0, 1 - (t - .64) * 5).toFixed(3) : (t < .02 ? '0' : '1');
          fg.style.transform = `translate3d(${(x + 40).toFixed(1)}px,${(y + 34).toFixed(1)}px,0)`;
          fg.style.opacity = t < .06 ? (t / .06).toFixed(2) : (t < .62 ? '1' : Math.max(0, 1 - (t - .62) * 8).toFixed(2));
          cg.classList.toggle('over', t > .5 && t < .66);
          if (!gone && t > .02) { const lx = x + 40, ly = y + 6, dy = ly - ny; ln.setAttribute('d', `M${lx} ${ly}C${lx} ${ly - dy * .5} ${nx} ${ny + dy * .5} ${nx} ${ny}`); ln.style.opacity = 1; }
          else ln.style.opacity = 0;
          const bt = (t - .64) / .2;   // вспышка разрыва
          if (bt > 0 && bt < 1) { sp.setAttribute('cx', ex + 40); sp.setAttribute('cy', (ey + 6 + ny) / 2); sp.setAttribute('r', 3 + bt * 22); sp.style.opacity = 1 - bt; } else sp.style.opacity = 0;
          if (cIt) cIt.style.visibility = t > .9 ? 'visible' : 'hidden';
          if (cIt) cIt.style.opacity = t > .9 ? ((t - .9) * 10).toFixed(2) : '0';
          tourRaf = requestAnimationFrame(step);
        };
        tourRaf = requestAnimationFrame(step);
        return m;
      },
      () => {   // тюрьма крупно: узники бродят, касание по заголовку открывает
        const m = miniShot(cage.y - 6, cage.y + cage.h + 6, 190);
        const ch = relRect(root2.querySelector('.bv2-ch .chev'));
        const tp = document.createElement('i'); tp.className = 'bvt-tap'; tp.style.left = (ch.x + ch.w / 2) + 'px'; tp.style.top = (ch.y + ch.h / 2) + 'px'; m.c.appendChild(tp);
        return m;
      },
    ];
    const T = [
      ['Без VPN', 'Здесь видно, что идёт через VPN, а что — через обычный интернет. Банки и российские сервисы лучше пускать напрямую: они работают быстрее и не ругаются на VPN.'],
      ['Убрать из VPN', 'Внизу — то, что сейчас идёт через VPN. Если что-то из этого VPN не нужно, перетащите значок наверх.'],
      ['Через обычный интернет', 'Наверху — то, что идёт напрямую, даже когда VPN включён. Нажмите, чтобы посмотреть или вернуть в VPN.'],
    ];
    const last = n === scenes.length - 1;
    sheet(`<div class="bvt-in"><div class="bvt-sc"></div><div class="bvt-dots">${scenes.map((x, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div>
      <h2>${T[n][0]}</h2><p class="bvt-txt">${T[n][1]}</p>
      <div class="sh-foot"><button class="pill" data-bvt="${last ? 'ok' : n + 1}">${last ? 'Понял' : 'Далее'}</button></div></div>`);
    const holder = document.querySelector('#sheet .bvt-sc'); if (holder) holder.appendChild(scenes[n]().box);
    const b = document.querySelector('#sheet [data-bvt]');
    b && b.addEventListener('click', ev => {
      ev.stopPropagation(); hapticSel();
      if (b.dataset.bvt === 'ok') { cancelAnimationFrame(tourRaf); try { localStorage.setItem('bvTour', '1'); } catch (e) { /* нет */ } sheetClose(); }
      else tour(+b.dataset.bvt);
    });
  }
  function fit2() {
    if (!root2 || !root2.isConnected) return;
    const tb = document.querySelector('.tabbar'), tbH = tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect().height : 0;
    root2.style.height = Math.max(420, innerHeight - root2.getBoundingClientRect().top - tbH - 8) + 'px';
    L2.geo = null;
  }
  addEventListener('resize', () => setTimeout(fit2, 50));
  function geo() {
    if (L2.geo) return L2.geo;
    const R = root2.getBoundingClientRect(), b = root2.querySelector('.bv2-band').getBoundingClientRect(), n = root2.querySelector('.bv2-node').getBoundingClientRect(),
      c = root2.querySelector('.bv2-cage').getBoundingClientRect(), y = root2.querySelector('.bv2-yard').getBoundingClientRect();
    const g = { R, bx: b.left - R.left, by: b.top - R.top, bw: b.width, nx: n.left - R.left + n.width / 2, ny: n.bottom - R.top - 4, cage: c, yw: y.width, yh: y.height };
    const gr = root2.querySelector('#bv2g'); gr.setAttribute('y1', g.ny); gr.setAttribute('y2', g.by + 14);
    return (L2.geo = g);
  }

  // данные → лента и тюрьма (раз в 2 с, из tick)
  // человек ведёт ленту (палец, мышь, полоса, колесо, ещё катится после броска) — лента не едет сама и новые не въезжают
  const userHolds = (now = performance.now()) => !!(L2.press || L2.drag || L2.pan || L2.bar || L2.fv || now - L2.userAt < 2200);
  function paint2() {
    if (!root2 || !root2.isConnected) return;
    const on = vpnOn(), all = [...BV.svc.values()].sort((a, b) => a.first - b.first);
    const band = all.filter(s => on && inStrip(s)), cage = all.filter(inWell);
    root2.classList.toggle('off', !on);
    const bandEl = root2.querySelector('.bv2-band');
    let off = bandEl.querySelector('.bv-off');
    if (!on && !off) { bandEl.insertAdjacentHTML('beforeend', `<div class="bv-off"><button class="round" data-act="bv-on" aria-label="Включить VPN">${sv('power')}</button></div>`); }
    if (on && off) off.remove();
    const g = geo(), want = new Set(band.map(s => s.key));
    // ушедшие — тают на месте
    L2.lane.forEach((it, k) => { if (!want.has(k) && !it.dying && !(L2.drag && L2.drag.k === k)) { it.dying = performance.now(); it.el.classList.add('gone'); } });
    // новые — заезжают слева за последним; при первом заполнении — сразу по всей ширине
    let minX = Infinity; L2.lane.forEach(it => { if (!it.dying) minX = Math.min(minX, it.x); });
    let i = 0;
    const hold = userHolds() && !L2.firstFill;
    for (const s of band) {
      let it = L2.lane.get(s.key);
      if (it && it.dying) { it.dying = 0; it.el.classList.remove('gone'); }
      if (!it && hold) { i++; continue; }   // новое подождёт, пока человек отпустит ленту
      if (!it) {
        const el = elOf(`<div class="bv2-it" data-k="${esc(s.key)}">${logo(s)}<span class="bv-nm">${esc(s.type === 'site' ? s.label : s.name)}</span></div>`);
        bandEl.appendChild(el);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('class', 'ln');
        root2.querySelector('.g-ln').appendChild(line);
        const x = L2.firstFill ? 24 + i * SP : Math.min(isFinite(minX) ? minX : 0, -SP * .2) - SP;
        if (!L2.firstFill) minX = x;
        it = { el, line, x, k: s.key };
        L2.lane.set(s.key, it);
      }
      it.el.classList.toggle('bad', !!s.bad); it.line.classList.toggle('bad', !!s.bad);
      i++;
    }
    if (band.length) L2.firstFill = false;
    // тюрьма: узники бродят за решёткой
    const yard = root2.querySelector('.bv2-yard'), wantP = new Set(cage.slice(0, 16).map(s => s.key));
    L2.pris.forEach((p, k) => { if (!wantP.has(k) && !p.dying) { p.dying = performance.now(); p.el.style.opacity = 0; } });
    for (const s of cage.slice(0, 16)) {
      let p = L2.pris.get(s.key);
      if (p && p.dying) { p.dying = 0; p.el.style.opacity = ''; }
      if (!p) addPrisoner(s, yard, g, Math.random() * Math.max(10, g.yw - 40), Math.random() * Math.max(10, g.yh - 44));
    }
    root2.querySelector('.bv2-ch .num').textContent = cage.length || '';
    root2.querySelector('.bv2-nl .num').textContent = band.length || '';
    root2.querySelector('[data-act="bv-list"] .num').textContent = mineCount();
  }
  function addPrisoner(s, yard, g, x, y, born) {
    const el = elOf(`<div class="bv2-pr">${logo(s)}</div>`);
    if (born) el.style.opacity = 0;
    yard.appendChild(el);
    const a = Math.random() * Math.PI * 2, v = 9 + Math.random() * 9;
    const p = { el, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, k: s.key };
    L2.pris.set(s.key, p);
    if (born) requestAnimationFrame(() => { el.style.opacity = ''; });
    return p;
  }

  // ---------- игровой цикл ----------
  function frame(now) {
    if (!root2 || !root2.isConnected) { L2.raf = 0; return; }
    L2.raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, L2.last ? (now - L2.last) / 1000 : 0); L2.last = now;
    if (document.hidden) return;
    const g = geo();
    // скорость ленты плавно тянется к цели (нажали — притормаживает, отпустили — разгоняется)
    const touched = userHolds(now);   // человек управляет лентой — сама она стоит, через 2 с после этого снова едет
    L2.speed += ((touched ? 0 : L2.want) - L2.speed) * Math.min(1, dt * 4);
    if (!L2.pan) L2.fv *= Math.exp(-2.6 * dt);   // бросок затухает, как в играх
    if (Math.abs(L2.fv) < 4) L2.fv = 0;
    const shift = (L2.speed + L2.fv) * dt + L2.panDx; L2.panDx = 0; L2.off += shift;
    // ушёл значок — те, что левее, плавно догоняют и закрывают пустое место
    const ord = [...L2.lane.values()].filter(it => !it.dying).sort((p, q) => q.x - p.x);
    for (let i = 1; i < ord.length; i++) { const gap = ord[i - 1].x - ord[i].x; if (gap > SP + 1) ord[i].x += Math.min(gap - SP, 170 * dt); }
    let minX = Infinity, maxX = -Infinity, live = 0; L2.lane.forEach(it => { if (!it.dying) { minX = Math.min(minX, it.x); maxX = Math.max(maxX, it.x); live++; } });
    const dragK = L2.drag && L2.drag.k, loop = live * SP > g.bw + SP;   // кольцо — когда значков больше, чем влезает
    L2.lane.forEach((it, k) => {
      if (it.dying && now - it.dying > 450) { it.el.remove(); it.line.remove(); L2.lane.delete(k); return; }
      it.x += shift;
      if (k !== dragK) {
        if (loop) {   // кольцо длиной во все значки: ушёл за правый край — входит слева, и наоборот
          const span = live * SP, R = g.bw + 10;
          while (it.x > R) it.x -= span;
          while (it.x < R - span) it.x += span;
        } else if (it.x > g.bw + 10) { it.x = Math.min(minX, 0) - SP; minX = it.x; }   // значков мало — уехал вправо, встаёт в хвост слева
      }
      it.el.style.transform = `translate3d(${it.x}px,0,0)`;
      // линия к узлу VPN: от верха значка (у взятого — от пальца, тянется как резинка)
      let sx, sy;
      if (k === dragK) { sx = L2.drag.cx - g.R.left; sy = L2.drag.cy - g.R.top - 30; }
      else { sx = g.bx + it.x + 40; sy = g.by + 14; }
      const ex = g.nx, ey = g.ny, dy = sy - ey;
      it.line.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)}C${sx.toFixed(1)} ${(sy - dy * .5).toFixed(1)} ${ex.toFixed(1)} ${(ey + dy * .5).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
      const edge = k === dragK ? 1 : Math.max(0, Math.min(1, Math.min(it.x + 60, g.bw - it.x - 20) / 70));
      it.line.style.opacity = it.dying ? 0 : edge;
      it.line.classList.toggle('tau', k === dragK);
      if (k === dragK) it.line.style.setProperty('--tw', (2.4 - Math.min(1, L2.drag.pull / 260) * 1.3).toFixed(2));
    });
    // полоса прокрутки (с мышью): где мы в кольце
    const barEl = root2.querySelector('.bv2-bar'), span = live * SP;
    barEl.classList.toggle('has', loop);
    if (loop) {
      const tw = barEl.clientWidth, w = Math.max(28, tw * g.bw / span), ph = ((-L2.off % span) + span) % span / span;
      const th = barEl.firstChild; th.style.width = w + 'px'; th.style.transform = `translate3d(${(ph * (tw - w)).toFixed(1)}px,0,0)`;
    }
    // узники: медленно бродят, мягко расталкивают друг друга и отталкиваются от стен
    const ps = [...L2.pris.values()];
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 44 * 44 && d2 > .01) { const d = Math.sqrt(d2), f = (44 - d) * 2.2 * dt / d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; }
    }
    L2.pris.forEach((p, k) => {
      if (p.dying && now - p.dying > 650) { p.el.remove(); L2.pris.delete(k); return; }
      p.vx += (Math.random() - .5) * 14 * dt; p.vy += (Math.random() - .5) * 14 * dt;
      const sp = Math.hypot(p.vx, p.vy), lim = 18; if (sp > lim) { p.vx *= lim / sp; p.vy *= lim / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const mx = Math.max(0, g.yw - 38), my = Math.max(0, g.yh - 42);
      if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx); } if (p.x > mx) { p.x = mx; p.vx = -Math.abs(p.vx); }
      if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy); } if (p.y > my) { p.y = my; p.vy = -Math.abs(p.vy); }
      p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
    });
    // разрывы линий: две половинки отдёргиваются к своим концам, в месте разрыва — вспышка
    L2.breaks = L2.breaks.filter(b => {
      const t = (now - b.t0) / 650;
      if (t >= 1) { b.g.remove(); return false; }
      const a = (1 - ease(t)) * b.len / 2 - 3;
      b.p1.setAttribute('stroke-dasharray', `${Math.max(0, a)} ${b.len}`);
      b.p2.setAttribute('stroke-dasharray', `0 ${b.len - Math.max(0, a)} ${Math.max(0, a)} 0`);
      b.p1.style.opacity = b.p2.style.opacity = 1 - t * .6;
      b.sp.setAttribute('r', 2 + ease(t) * 16); b.sp.style.opacity = 1 - t;
      return true;
    });
  }

  // ---------- взять значок с ленты и бросить в тюрьму ----------
  function down2(e) {
    if (e.button > 0) return;
    e.preventDefault();   // без выделения картинки и системного перетаскивания
    const el = e.target.closest('.bv2-it'), it = el && L2.lane.get(el.dataset.k);
    L2.fv = 0; L2.userAt = performance.now();   // палец на ленте — она замирает (и бросок гасится)
    L2.press = { k: it && !it.dying ? it.k : null, el: it && !it.dying ? el : null, x: e.clientX, y: e.clientY, pid: e.pointerId };
    if (L2.press.el) { el.classList.add('press'); L2.press.timer = setTimeout(() => { if (L2.press && !L2.drag && !L2.pan) start2(e); }, 320); }
  }
  addEventListener('pointermove', e => {
    if (L2.bar && e.pointerId === L2.bar.pid) {   // тянем полосу: вправо — лента едет влево
      const g = geo(), tw = root2.querySelector('.bv2-bar').clientWidth, span = Math.max(1, L2.lane.size * SP), w = Math.max(28, tw * g.bw / span);
      L2.panDx -= (e.clientX - L2.bar.x) * span / Math.max(1, tw - w); L2.bar.x = e.clientX; L2.userAt = performance.now(); return;
    }
    const pr = L2.press;
    if (pr && e.pointerId === pr.pid && !L2.drag && !L2.pan) {
      const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
      if (Math.hypot(dx, dy) > 7) {
        if (pr.el && -dy > Math.abs(dx) * .8) start2(e);   // вверх — берём значок
        else {   // вбок — крутим ленту
          clearTimeout(pr.timer); if (pr.el) pr.el.classList.remove('press');
          L2.pan = { pid: pr.pid, x: e.clientX, t: performance.now(), v: 0 };
        }
      }
    }
    if (L2.pan && e.pointerId === L2.pan.pid) {
      const now = performance.now(), d = e.clientX - L2.pan.x, dt = Math.max(1, now - L2.pan.t);
      L2.panDx += d; L2.pan.v = L2.pan.v * .6 + (d / dt * 1000) * .4; L2.pan.x = e.clientX; L2.pan.t = now; L2.userAt = now;
    }
    if (L2.drag && e.pointerId === L2.drag.pid) move2(e);
  });
  function up2(cancel, e) {
    if (L2.bar) { root2 && root2.querySelector('.bv2-bar').classList.remove('on'); L2.bar = null; L2.userAt = performance.now(); }
    if (L2.press) { clearTimeout(L2.press.timer); if (L2.press.el) L2.press.el.classList.remove('press'); }
    if (L2.pan) {   // отпустили с разгоном — лента летит дальше и плавно тормозит
      const v = performance.now() - L2.pan.t > 90 ? 0 : L2.pan.v;
      L2.fv = Math.max(-4200, Math.min(4200, v)); L2.pan = null; L2.userAt = performance.now();
    }
    if (L2.drag) cancel ? back2() : end2(e);
    L2.press = null;
  }
  addEventListener('pointerup', e => up2(false, e));
  addEventListener('pointercancel', e => up2(true, e));
  function start2(e) {
    const pr = L2.press, it = L2.lane.get(pr.k), s = BV.svc.get(pr.k); if (!it || !s) return;
    clearTimeout(pr.timer); pr.el.classList.remove('press');
    const gh = document.createElement('div'); gh.className = 'bv2-ghost';
    gh.innerHTML = it.el.innerHTML; document.body.appendChild(gh);
    L2.geo = null; const g = geo();
    L2.drag = { k: pr.k, pid: pr.pid, gh, it, sx: pr.x, sy: pr.y, cx: e.clientX, cy: e.clientY, cage: g.cage, pull: 0, broken: false };
    it.el.classList.add('hold');
    haptic(); move2(e);
  }
  function breakLine(it) {
    const len = it.line.getTotalLength ? it.line.getTotalLength() : 0, dd = it.line.getAttribute('d');
    if (len <= 20) return;
    const ns = 'http://www.w3.org/2000/svg', bg = document.createElementNS(ns, 'g');
    const p1 = document.createElementNS(ns, 'path'), p2 = document.createElementNS(ns, 'path'), sp = document.createElementNS(ns, 'circle');
    [p1, p2].forEach(p => { p.setAttribute('d', dd); p.setAttribute('class', 'brk'); bg.appendChild(p); });
    const m = it.line.getPointAtLength(len / 2);
    sp.setAttribute('cx', m.x); sp.setAttribute('cy', m.y); sp.setAttribute('fill', 'none'); sp.setAttribute('stroke', 'rgb(214,226,255)'); sp.setAttribute('stroke-width', '1.5');
    bg.appendChild(sp); root2.querySelector('.g-brk').appendChild(bg);
    L2.breaks.push({ g: bg, p1, p2, sp, len, t0: performance.now() });
  }
  function move2(e) {
    const d = L2.drag; d.cx = e.clientX; d.cy = e.clientY;
    d.pull = Math.hypot(d.cx - d.sx, d.cy - d.sy);   // связь только натягивается: рвётся, когда отпустили над тюрьмой
    d.gh.style.transform = `translate3d(${d.cx - 40}px,${d.cy - 36}px,0) scale(1.06)`;
    const c = d.cage, over = d.cx > c.left && d.cx < c.right && d.cy > c.top && d.cy < c.bottom + 10;
    if (over !== d.over) { d.over = over; root2.querySelector('.bv2-cage').classList.toggle('over', over); if (over) hapticSel(); }
  }
  function end2(e) {
    const d = L2.drag;
    if (!(d.over || d.sy - d.cy > 110)) return back2();   // не донесли — вернуть на ленту
    const { k, gh, it } = d, s = BV.svc.get(k);
    // пустить мимо VPN можно только то, у чего есть адрес сайта (или приложение целиком на телефоне)
    if (!s || !(wholeApp(s) || (s.hosts && s.hosts.size) || pubIPs(s).length)) {
      back2(); haptic('err'); toast('У этого соединения нет адреса — его нельзя пустить мимо VPN', 'info'); return;
    }
    L2.drag = null;
    root2.querySelector('.bv2-cage').classList.remove('over');
    breakLine(it);
    it.line.remove(); it.el.remove(); L2.lane.delete(k);
    root2.querySelector('.bv2-node').classList.remove('hit'); void root2.offsetWidth;
    // значок улетает за решётку и становится узником
    const g = geo(), yard = root2.querySelector('.bv2-yard').getBoundingClientRect();
    const px = 10 + Math.random() * Math.max(10, g.yw - 58), py = 6 + Math.random() * Math.max(10, g.yh - 56);
    gh.classList.add('fly'); gh.style.transform = `translate3d(${yard.left + px - 21}px,${yard.top + py - 13}px,0) scale(.6)`; gh.style.opacity = '.0';
    const cage = root2.querySelector('.bv2-cage'); cage.classList.remove('gulp'); void cage.offsetWidth; cage.classList.add('gulp');
    setTimeout(() => { gh.remove(); if (s && root2 && root2.isConnected && !L2.pris.has(k)) addPrisoner(s, root2.querySelector('.bv2-yard'), g, px, py, true); }, 380);
    haptic('medium');
    BV.moved.set(k, Date.now()); saveMoved();
    put(k).then(() => paint2());
  }
  function back2() {
    const d = L2.drag; L2.drag = null; if (!d) return;
    root2 && root2.querySelector('.bv2-cage').classList.remove('over');
    const r = d.it.el.getBoundingClientRect();
    d.gh.classList.add('fly'); d.gh.style.transform = `translate3d(${r.left}px,${r.top - 6}px,0)`;
    setTimeout(() => { d.gh.remove(); d.it.el.classList.remove('hold'); }, 480);
  }

  // вкладка «Без VPN»: два вида на выбор (переключатель в шапке), по умолчанию — живая лента
  const useV2 = () => { try { return localStorage.getItem('bvVar') !== '1'; } catch (e) { return true; } };
  SCREENS.bypass = el => (useV2() ? screen2 : screen)(el);

  // ---------------- демо для превью в браузере ----------------
  function bvDemo() {
    const D = [
      ['com.android.chrome', 'Chrome', 'litres.ru', 'wait'], ['com.android.chrome', 'Chrome', 'cv.litres.ru', 'ok'],
      ['com.lolkax.app', 'LolkaX', 'voice.lolka.app', 'refused'], ['com.kfc.app', 'KFC', 'api.kfc.digital', 'wait'],
      ['org.telegram.messenger', 'Telegram', 'telegram.org', 'ok'], ['com.google.android.youtube', 'YouTube', 'googlevideo.com', 'ok'],
      ['com.discord', 'Discord', 'discord.com', 'ok'], ['com.android.chrome', 'Chrome', 'chatgpt.com', 'ok'],
      ['com.android.chrome', 'Chrome', 'zoon.ru', 'wait'], ['com.spotify.music', 'Spotify', 'spotify.com', 'ok'],
      ['com.android.chrome', 'Chrome', 'start.ru', 'refused'], ['com.valvesoftware.android.steam.community', 'Steam', 'steamcommunity.com', 'ok'],
    ];
    let on = new Set(D.slice(0, 8).map((_, i) => i));
    setInterval(() => { const i = Math.floor(Math.random() * D.length); if (on.has(i) && on.size > 6) on.delete(i); else on.add(i); }, 3500);
    NATIVE.vpnState = () => '{"state":"on"}';
    NATIVE.conns = () => JSON.stringify([...on].map(i => ({ app: D[i][1], pkg: D[i][0], host: D[i][2], ip: '1.1.1.' + i, port: 443, state: D[i][3], route: 'vpn' })));
    NATIVE.apps = () => JSON.stringify(D.filter(d => d[0] !== 'com.android.chrome').map(d => ({ p: d[0], n: d[1] })));
    NATIVE.getExcluded = () => localStorage.getItem('bvDemoEx') || '[]';
    NATIVE.setExcluded = j => localStorage.setItem('bvDemoEx', j);
  }
})();
