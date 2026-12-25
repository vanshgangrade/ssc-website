/* Notes page visits for the club's visit log: which page, how long, how far down, and which links or buttons were used.
   It goes to the log at vanshgangra.de (api/log.js in the portfolio-website repo), which adds the place, network and IP address and saves a row in a private Google Sheet. The Sheet clears IP addresses after 30 days.
   Never recorded: names, emails, anything typed, which film someone voted for, or whose profile they opened.
   The footers tell visitors about this. Keep the two in step.
   Open a page once with ?me=1 to stop recording your own visits in that browser (?me=0 undoes it). */
(() => {
  const LOG = 'https://vanshgangra.de/api/log', LIVE = 'silverscreenbitsgoa.com';
  const q = new URLSearchParams(location.search), films = location.hostname.split('.')[0] === 'films';
  const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : (s.setItem(k, v), v); } catch { return null; } };
  if (q.has('me')) store(localStorage, 'me', q.get('me') === '0' ? '' : '1');
  if (store(localStorage, 'me')) return;

  /* One visit covers both sites until 30 minutes away. The code is random and says nothing about the person. */
  const site = location.hostname.endsWith(LIVE) ? '; domain=' + LIVE + '; secure' : '';
  const visit = () => {
    let [id, count, last] = (/(?:^|; )ssc_visit=([^;]*)/.exec(document.cookie) || ['', ''])[1].split('.'); count = +count || 0;
    if (!id || !(Date.now() - last < 18e5)) { id = Math.random().toString(36).slice(2, 8).padEnd(6, '0'); count++; }
    document.cookie = `ssc_visit=${id}.${count}.${Date.now()}; path=/; max-age=15552000; samesite=lax${site}`;
    return { id, count };
  };
  const word = v => (v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  const link = word(q.get('for')) || word(q.get('utm_source')) || store(sessionStorage, 'link') || ''; if (link) store(sessionStorage, 'link', link);
  let from = ''; try { from = new URL(document.referrer).host; } catch {} if (from.endsWith(LIVE) || from === location.host) from = '';

  const PAGES = { '/': 'Home', '/old': 'Old home', '/vote': 'Vote', '/vote/old': 'Old vote page', '/what-should-we-screen-next': 'Suggest a film', '/inductions': 'Inductions', '/drishyam3-recap': 'Drishyam 3 recap' };
  const DIARY = { '/': 'Diary home', '/notifications': 'Diary notifications', '/settings': 'Diary settings' };
  /* The page's name, or nothing for pages that aren't logged (admin and sign-in). */
  const name = path => {
    path = path.replace(/(.)\/+$/, '$1'); let diary = films;
    if (/^\/diary(\/|$)/.test(path)) { diary = true; path = path.slice(6) || '/'; }
    if (/^\/(admin|signin)(\/|$)/.test(path)) return '';
    if (!diary) return PAGES[path] || 'Another page';
    return DIARY[path] || (path.startsWith('/film/') ? 'Film ' + word(path.split('/')[2]) : 'A member’s diary');
  };

  /* Buttons are named from this list only, so nothing personal or about a vote can slip in from a label. */
  const BUTTONS = [[/^(vote|switch)/, 'Vote button'], [/^(see your ticket|your pick)/, 'See the ticket'], [/^change my vote/, 'Change my vote'], [/^(sign in|continue with google)/, 'Sign in'], [/^sign out/, 'Sign out'], [/^power cut/, 'Power cut'], [/^dim the lights/, 'Dim the lights'], [/^another one/, 'Another review'], [/^scroll to start/, 'Scroll to start'], [/^share/, 'Share'], [/^(post|save changes)$/, 'Post review'], [/^follow$/, 'Follow'], [/^like$/, 'Like'], [/^reply$/, 'Reply'], [/^submit/, 'Submit']];
  const label = e => {
    const el = e.target.closest && e.target.closest('a[href],button'); if (!el) return '';
    if (el.tagName === 'A') {
      if (el.protocol === 'mailto:') return 'Email'; if (!/^http/.test(el.protocol)) return '';
      const own = el.host === location.host || el.host.endsWith(LIVE); if (own) return '';  /* the next page logs itself */
      return (el.host.replace(/^www\./, '') + el.pathname).replace(/\/$/, '').replace(/[,;]/g, '').slice(0, 60);
    }
    const said = (el.getAttribute('aria-label') || el.textContent || '').trim().toLowerCase(), hit = BUTTONS.find(b => b[0].test(said));
    return hit ? hit[1] : '';
  };

  let page = '', secs = 0, deep = 0, clicks = [], told = false, moved = Date.now();
  const say = n => n < 60 ? n + 's' : `${Math.floor(n / 60)}m ${n % 60}s`;
  const look = () => { const room = document.documentElement.scrollHeight - innerHeight; if (room > 0) deep = Math.max(deep, Math.min(100, Math.round(scrollY / room * 100))); else deep = 100; };
  /* Each row covers only what happened since the last one, so rows can simply be added up. */
  const send = () => {
    if (!page || (told ? secs < 5 && !clicks.length : secs < 1 && !clicks.length)) return;
    const v = visit(), detail = `${page}, ${say(secs)}, ${deep}% down.${clicks.length ? ' Clicked: ' + clicks.slice(0, 12).join('; ') + '.' : ''}${v.count > 1 ? ` Visit ${v.count}.` : ''}`;
    try { navigator.sendBeacon(LOG, JSON.stringify({ event: 'Page', detail, link, from, visit: v.id })); } catch {}
    told = true; secs = 0; clicks = [];
  };
  const open = () => { page = name(location.pathname); secs = 0; deep = 0; clicks = []; told = false; moved = Date.now(); };
  let path = location.pathname; open();
  /* Next.js changes pages without a reload. */
  const turn = () => { if (location.pathname === path) return; send(); path = location.pathname; open(); };
  const push = history.pushState; history.pushState = function () { const r = push.apply(this, arguments); turn(); return r; };
  addEventListener('popstate', turn);

  addEventListener('click', e => { const c = label(e); if (c && !clicks.includes(c)) clicks.push(c); }, true);
  ['scroll', 'pointermove', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { moved = Date.now(); }, { passive: true }));
  setInterval(() => { turn(); if (document.hidden || Date.now() - moved > 6e4) return; secs++; look(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); }); addEventListener('pagehide', send);
})();
