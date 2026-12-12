(() => {
  const EMAIL = 'hello@willowandwhiskers.example';   // demo email: change for the real client
  const CURRENCY = '$';                 // e.g. 'Rs.'
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const INITIAL = 'Welcome in. Good things find those who sniff around. Who are we shopping for?';
  const REPLIES = {
    dog: 'Dogs are our speciality: slow-roast food, hand-knotted rope and leads that last. Let me show you the shelf.',
    cat: 'Cats are particular, and so are we. Here is what the pickiest ones approved.',
    small: 'Hay first, always. Here is everything for rabbits, guinea pigs and birds.',
    visit: 'Come say hello. Water bowls and biscuits are always out. Hours and the address are just below.',
  };

  /* ---------- SFX: synthesized with Web Audio (no audio files) ---------- */
  const SFX = (() => {
    let ctx, master, on = false;
    const tone = (f, d = .08, type = 'sine', v = .12, slide = 0, delay = 0) => {
      if (!on || ctx.state !== 'running') return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(master); o.start(t); o.stop(t + d + .03);
    };
    const swoosh = (d, v, a, b) => {
      if (!on || ctx.state !== 'running') return; const n = ctx.sampleRate * d, buf = ctx.createBuffer(1, n, ctx.sampleRate), x = buf.getChannelData(0);
      for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      s.buffer = buf; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d);
      s.connect(f).connect(g).connect(master); s.start(t);
    };
    return {
      get on() { return on; },
      enable() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = .6; master.connect(ctx.destination); } ctx.resume(); on = true; },
      disable() { on = false; },
      unlock() { if (ctx && on) ctx.resume(); },
      hover: () => tone(1500, .04, 'sine', .025),
      click: () => { tone(520, .09, 'triangle', .1, -180); tone(840, .14, 'sine', .05, 0, .045); },
      key: () => tone(780 + Math.random() * 260, .022, 'square', .012),
      whoosh: () => swoosh(.8, .09, 250, 3200),
      chime: () => [660, 880, 1320].forEach((f, i) => tone(f, .55, 'sine', .07, 0, i * .09)),
      err: () => tone(220, .18, 'sawtooth', .05, -60),
    };
  })();
  const snd = $('#snd');
  const setSnd = v => { v ? SFX.enable() : SFX.disable(); snd.setAttribute('aria-pressed', v); $('span', snd).textContent = v ? 'Sound on' : 'Sound off'; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noVideo = reduce || !!(navigator.connection && navigator.connection.saveData);   // data-saver users get the poster, not the 1 MB film
  setSnd(true);   // sound is on by default; browsers keep audio locked until the first click, tap or key press
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => SFX.unlock(), { once: true, passive: true }));
  snd.onclick = () => { setSnd(!SFX.on); if (SFX.on) SFX.click(); };
  let lastEl; addEventListener('mouseover', e => { const t = e.target.closest('a,button,.card'); if (t && t !== lastEl) SFX.hover(); lastEl = t; }, { passive: true });
  addEventListener('click', e => { if (e.target.closest('a,button:not(.card)')) SFX.click(); });

  /* ---------- Loader: plays by itself, then opens the site ---------- */
  const video = $('#hero-video'), loader = $('#loader'), count = $('#count');
  let vidReady = noVideo || video.readyState >= 4; if (!noVideo) video.preload = 'auto';
  video.addEventListener('canplaythrough', () => vidReady = true, { once: true });
  const t0 = performance.now(); let shown = 0;
  function enterSite() {
    SFX.whoosh(); loader.classList.add('gone'); document.body.classList.remove('locked'); if (!noVideo) video.play().catch(() => {});
    setTimeout(() => { document.body.classList.add('ready'); type(INITIAL, 36); }, reduce ? 0 : 750);
    setTimeout(() => loader.remove(), reduce ? 0 : 1200);
  }
  if (reduce) { loader.style.display = 'none'; document.body.classList.remove('locked'); }
  (function tick() {
    const elapsed = performance.now() - t0, goal = (vidReady && elapsed > 1600) || elapsed > 6000 ? 100 : Math.min(92, elapsed / 18);
    if (reduce) { return enterSite(); }
    shown += (goal - shown) * .08; count.textContent = String(Math.round(shown)).padStart(3, '0');
    if (goal === 100 && shown > 99.4) { count.textContent = '100'; return enterSite(); }
    requestAnimationFrame(tick);
  })();

  /* ---------- Typewriter ---------- */
  const tText = $('#typeText'), caret = $('#caret'); let tInt, tDelay;
  function type(text, speed, then) {
    clearInterval(tInt); clearTimeout(tDelay);
    if (reduce) { tText.textContent = text; caret.classList.add('off'); then && then(); return; }
    tText.textContent = ''; caret.classList.remove('off');
    tDelay = setTimeout(() => {   // time-based, so total duration stays text.length * speed even if timers run late
      const start = performance.now(); let last = 0;
      tInt = setInterval(() => {
        const i = Math.min(text.length, Math.floor((performance.now() - start) / speed) + 1);
        if (i === last) return; last = i; tText.textContent = text.slice(0, i); if (i % 2) SFX.key();
        if (i >= text.length) { clearInterval(tInt); caret.classList.add('off'); then && then(); }
      }, Math.min(speed, 16));
    }, 80);
  }

  /* ---------- Cursor scrubs the video (turns Willow's head) ---------- */
  const hero = $('#top'), hint = $('#hint'), dlg = $('#reserve');
  let prevX = null, target = 0, scrubbing = false, heroVisible = true, resume;
  const dur = () => video.duration || 0;
  addEventListener('pointermove', e => {
    if (noVideo || !heroVisible || dlg.open || !dur()) return;
    if (prevX === null) { prevX = e.clientX; return; }
    const d = e.clientX - prevX; prevX = e.clientX; if (!d) return;
    if (!scrubbing) { scrubbing = true; target = video.currentTime; video.pause(); hint.classList.add('off'); }
    target = Math.min(dur(), Math.max(0, target + d / innerWidth * dur() * 1.15));
    clearTimeout(resume);
    resume = setTimeout(() => { scrubbing = false; if (target >= dur() - .05) video.currentTime = 0; if (heroVisible) video.play().catch(() => {}); }, 380);
  }, { passive: true });
  (function loop() { if (scrubbing && !video.seeking) { const diff = target - video.currentTime; if (Math.abs(diff) > .004) video.currentTime += diff * .4; } requestAnimationFrame(loop); })();
  document.documentElement.addEventListener('mouseleave', () => prevX = null);
  new IntersectionObserver(([e]) => { heroVisible = e.intersectionRatio > .12; if (!heroVisible) video.pause(); else if (!scrubbing && !noVideo) video.play().catch(() => {}); }, { threshold: [0, .12, .5] }).observe(hero);

  /* ---------- Hero pills, copy email ---------- */
  $('#emailTxt').textContent = EMAIL;
  const goTo = go => { if (go.startsWith('#')) $(go).scrollIntoView(); else { setFilter(go); $('#shop').scrollIntoView(); } SFX.whoosh(); };
  let pending = null;   // a second click while the reply is still typing skips straight to the destination
  $$('[data-reply]').forEach(b => b.onclick = () => {
    const go = b.dataset.go;
    if (pending) { clearTimeout(pending.t); pending = null; clearInterval(tInt); caret.classList.add('off'); return goTo(go); }
    const me = pending = { t: 0 };
    type(REPLIES[b.dataset.reply], Math.min(12, 750 / REPLIES[b.dataset.reply].length), () => { me.t = setTimeout(() => { pending = null; goTo(go); }, 350); });
  });
  $('#copyEmail').onclick = e => navigator.clipboard?.writeText(EMAIL).then(() => { const u = $('#emailTxt'); u.textContent = 'Copied'; SFX.chime(); setTimeout(() => u.textContent = EMAIL, 1600); }).catch(() => {});

  /* ---------- Nav: tone follows the section beneath it ---------- */
  const nav = $('#nav'), darks = $$('[data-dark]');
  const navTone = () => {
    nav.classList.toggle('solid', scrollY > innerHeight * .8);
    nav.classList.toggle('on-dark', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; }));
  };
  addEventListener('scroll', navTone, { passive: true }); navTone();
  const burger = $('#burger'), ov = $('#mOverlay');
  const menu = o => { burger.classList.toggle('open', o); ov.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); ov.inert = !o; ov.setAttribute('aria-hidden', String(!o)); if (o) $('a', ov).focus(); else if (ov.contains(document.activeElement)) burger.focus(); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); };
  burger.onclick = () => menu(!ov.classList.contains('open'));
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', () => { menu(false); SFX.whoosh(); }));
  addEventListener('keydown', e => e.key === 'Escape' && menu(false));

  /* ---------- Shop ---------- */
  let products = [], filter = 'all'; const grid = $('#grid');
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
  function render() {
    grid.replaceChildren();
    const list = products.filter(p => filter === 'all' || p.category === filter);
    if (!list.length) grid.append(el('p', 'muted', 'Nothing here yet. Check back soon.'));
    list.forEach((p, i) => {
      const c = el('button', 'card'); c.type = 'button'; c.style.setProperty('--i', i);
      c.setAttribute('aria-label', `Reserve ${p.name}, ${CURRENCY}${p.price}`);
      const tile = el('div', 'tile ' + p.category);
      if (p.image) { const im = new Image(); im.src = p.image; im.alt = p.name; im.loading = 'lazy'; im.decoding = 'async'; tile.append(im); }
      else tile.append(el('span', 'no', 'No. ' + String(products.indexOf(p) + 1).padStart(2, '0')), el('span', 'big', p.category));
      const meta = el('div', 'meta'); meta.append(el('h3', null, p.name), el('span', 'price', CURRENCY + p.price));
      c.append(tile, meta, el('p', 'note', p.note), el('span', 'res', 'Reserve in store →'));
      c.onclick = () => openReserve(p); grid.append(c);
    });
  }
  function setFilter(f) { filter = f; $$('#filters button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); render(); }
  $('#filters').onclick = e => e.target.dataset.f && setFilter(e.target.dataset.f);
  fetch('/api/products').then(r => r.json()).then(d => { products = d; render(); })
    .catch(() => grid.replaceChildren(el('p', 'muted', 'Start the server (node server.js) to load the shelf.')));

  function openReserve(p) {
    const f = $('#reserveForm'); f.reset(); $('.status', f).textContent = '';
    $('#rName').textContent = p.name; f.productId.value = p.id; f.product.value = p.name; dlg.showModal();
  }
  $('#rCancel').onclick = $('#rClose').onclick = () => dlg.close();
  dlg.addEventListener('click', e => e.target === dlg && dlg.close());

  /* ---------- Forms -> backend ---------- */
  $$('form[data-endpoint]').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const st = $('.status', f) || f.parentElement.querySelector('.status'), btn = $('button[type=submit]', f);
    btn.disabled = true; st.className = 'status'; st.textContent = 'Sending…';
    try {
      const res = await fetch('/api/' + f.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) });
      const d = await res.json(); if (!res.ok) throw new Error(d.error);
      const when = d.holdUntil ? new Date(d.holdUntil + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
      st.textContent = { reservations: `Reserved. We'll hold it until ${when}. Pay in store.`, subscribe: "You're on the list. Thank you.", contact: "Thanks, we'll reply soon." }[f.dataset.endpoint];
      SFX.chime(); f.reset(); if (dlg.open) setTimeout(() => dlg.close(), 3200);
    } catch (err) { SFX.err(); st.className = 'status err'; st.textContent = err.message || 'Something went wrong. Please try again.'; }
    btn.disabled = false;
  }));

  /* ---------- Reveal once on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  $$('.rv').forEach((n, i) => { if (reduce) return n.classList.add('in'); n.style.transitionDelay = (i % 3) * 90 + 'ms'; io.observe(n); });
  $('#yr').textContent = new Date().getFullYear();
})();
