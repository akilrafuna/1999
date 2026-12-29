/* 1999. On big screens the page is a film that the scroll wheel plays; on phones it is a plain page. */
(() => {
  const root = document.documentElement, fx = root.classList.contains('fx') && window.gsap && window.ScrollTrigger;
  if (!fx) { root.classList.remove('fx'); root.classList.add('still'); }
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const base = document.body.dataset.root, bar = $('.bar');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => (t = clamp(t), t * t * (3 - 2 * t)), span = (v, a, b) => clamp((v - a) / (b - a));

  /* ---------------- sound: the game's own music and voices, only after a click */
  const sound = (() => {
    let on = false, ctx, tune = null, wanted = null, queue = null, talking = null;
    const btn = $('.sound'), play = $('.play'), music = {}, level = .5;
    const fade = (a, to, end) => { clearInterval(a._f); a._f = setInterval(() => { const d = to - a.volume; if (Math.abs(d) < .02) { a.volume = to; clearInterval(a._f); end && end(); } else a.volume = clamp(a.volume + d * .12); }, 40); };
    const set = name => {
      wanted = name; if (!on || tune === name) return;
      if (tune) { const old = music[tune]; fade(old, 0, () => old.pause()); }
      tune = name; if (!name) return;
      const a = music[name] ||= Object.assign(new Audio(`${base}sound/${name}.mp3`), { loop: true, volume: 0 });
      a.play().then(() => fade(a, talking ? level * .3 : level)).catch(() => {});
    };
    const say = (id, muffle) => {
      if (!on || !VOICES.has(id)) return;
      if (talking) { queue = [id, muffle]; return; }
      const a = talking = new Audio(`${base}voice/${id}.mp3`);
      if (muffle) { ctx ||= new AudioContext(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle; ctx.createMediaElementSource(a).connect(f).connect(ctx.destination); }
      if (tune) fade(music[tune], level * .3);
      const done = () => { if (talking !== a) return; talking = null; if (tune) fade(music[tune], level); if (queue) { const q = queue; queue = null; say(...q); } };
      a.onended = a.onerror = done; a.play().catch(done);
    };
    const flip = to => {
      on = to; btn.setAttribute('aria-pressed', on); btn.textContent = on ? btn.dataset.off : btn.dataset.on; play.textContent = on ? play.dataset.pause : play.dataset.play;
      if (on) { ctx && ctx.resume(); set(wanted || 'theme'); } else { if (tune) { const old = music[tune]; fade(old, 0, () => old.pause()); tune = null; } if (talking) { talking.pause(); talking = null; } queue = null; }
    };
    btn.onclick = () => flip(!on);
    play.onclick = () => { if (!on) wanted = 'theme'; flip(!on); };
    document.addEventListener('visibilitychange', () => { if (tune) document.hidden ? music[tune].pause() : music[tune].play().catch(() => {}); });
    return { set, say };
  })();
  const VOICES = new Set(['S1_BABA_01', 'S1_NENA_01', 'S1_BABA_02', 'S1_NENA_03', 'S1_BABA_04', 'S2_BESI_02', 'S2_BESI_06', 'S2_BESI_07']);

  /* ---------------- pictures on the wall */
  const look = $('.look');
  $$('[data-shot]').forEach(b => b.onclick = () => { const i = $('img', look); i.src = b.dataset.shot; i.alt = b.getAttribute('aria-label'); look.showModal(); });
  look.onclick = e => { if (e.target !== $('img', look)) look.close(); };

  /* ---------------- the kilim, one stitch per pixel */
  const kilim = $('.kilim'), COL = { r: [142, 42, 33], d: [30, 25, 23], c: [226, 212, 176], g: [58, 92, 82], o: [198, 138, 52], w: [170, 122, 66] };
  const stitch = (x, y) => {
    const Y = y % 72;
    if (Y < 3) return 'd'; if (Y < 5) return 'c';
    if (Y < 14) { const z = Math.abs((x % 12) - 6); return Y - 5 < z + 1 ? 'g' : Y - 5 < z + 3 ? 'c' : 'd'; }
    if (Y < 16) return 'c'; if (Y < 18) return 'd';
    if (Y >= 70) return 'c'; if (Y >= 68) return 'd';
    const cx = Math.abs((x % 56) - 28), cy = Math.abs(Y - 43), d = Math.floor(cx / 2) * 2 + Math.floor(cy / 2) * 2;
    if (d < 4) return 'c'; if (d < 8) return 'r'; if (d < 12) return 'd'; if (d < 16) return 'o'; if (d < 20) return 'g'; if (d < 22) return 'c'; if (d < 26) return 'd';
    if (d > 44) { const e = 56 - d + 0; return e < 2 ? 'c' : e < 6 ? 'o' : 'd'; }
    return 'r';
  };
  const weave = (() => {
    const g = kilim.getContext('2d'); let W = 0, H = 0, px, img, last = -1;
    const size = () => { const cell = innerWidth < 900 ? 4 : 6; W = Math.ceil(kilim.clientWidth / cell); H = Math.ceil(kilim.clientHeight / cell); if (!W || !H) return; kilim.width = W; kilim.height = H; px = new Uint8ClampedArray(W * H * 4); const off = 28 - Math.floor(W / 2) % 56 + 56; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = COL[stitch(x + off, y)], n = ((x * 7 + y * 13) % 5 - 2) * 3, k = (y * W + x) * 4; px[k] = c[0] + n; px[k + 1] = c[1] + n; px[k + 2] = c[2] + n; px[k + 3] = 255; } img = g.createImageData(W, H); last = -1; };
    const draw = p => {
      if (!W) return; const done = Math.floor(clamp(p) * H * W / 12); if (done === last) return; last = done; const row = Math.floor(done * 12 / W), part = done * 12 - row * W, D = img.data;
      D.fill(0); D.set(px.subarray(0, row * W * 4));
      for (let y = row; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, woven = y === row && (row % 2 ? W - x : x) < part; if (woven) { D[k] = px[k]; D[k + 1] = px[k + 1]; D[k + 2] = px[k + 2]; D[k + 3] = 255; } else if (x % 3 === 0) { D[k] = 236; D[k + 1] = 214; D[k + 2] = 170; D[k + 3] = 190; } }
      g.putImageData(img, 0, 0);
    };
    return { size, draw };
  })();

  /* ---------------- 412 people on the road over the pass */
  const crowd = (() => {
    const c = $('.people'), g = c.getContext('2d'), N = 412; let w, h, road = [], seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const folk = [...Array(N)].map(() => { const child = rnd() < .24; return { h: child ? .55 + rnd() * .15 : .88 + rnd() * .2, w: .3 + rnd() * .09, load: !child && rnd() < .34, side: (rnd() - .5) * 1.1, gap: (rnd() - .5) * .7, tone: rnd(), step: rnd() * 6 }; });
    const size = () => {
      w = c.clientWidth; h = c.clientHeight; const d = Math.min(devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); road = [];
      const P = fx ? [[1.04, .97], [.62, .93], [.36, .74], [.66, .66], [1.02, .6], [.86, .47], [.7, .45], [.735, .335]] : [[1.05, .98], [.5, .95], [.02, .72], [.4, .6], [.95, .52], [.75, .36], [.5, .34], [.56, .2]];
      const n = P.length - 1;
      for (let i = 0; i <= 400; i++) { const t = i / 400 * n, k = Math.min(n - 1, Math.floor(t)), f = t - k, q = j => P[clamp(j, 0, n)], a = q(k - 1), b = q(k), e = q(k + 1), z = q(k + 2), cr = m => .5 * (2 * b[m] + (e[m] - a[m]) * f + (2 * a[m] - 5 * b[m] + 4 * e[m] - z[m]) * f * f + (3 * b[m] - a[m] - 3 * e[m] + z[m]) * f * f * f); road.push([cr(0) * w, cr(1) * h]); }
      let s = 0; road[0][2] = 0; for (let i = 1; i < road.length; i++) { const y = (road[i][1] / h - .3) / .67; s += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]) / lerp(.3, 1, clamp(y)); road[i][2] = s; } road.len = s;
    };
    const at = u => { const s = u * road.len; let a = 0, b = 400; while (b - a > 1) { const m = a + b >> 1; road[m][2] < s ? a = m : b = m; } const f = clamp((s - road[a][2]) / (road[b][2] - road[a][2] || 1)); return [lerp(road[a][0], road[b][0], f), lerp(road[a][1], road[b][1], f)]; };
    const hill = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(-5, h + 5); pts.forEach(([x, y], i) => { if (!i) g.lineTo(x * w, y * h); else { const p = pts[i - 1]; g.bezierCurveTo((p[0] + (x - p[0]) * .5) * w, p[1] * h, (p[0] + (x - p[0]) * .5) * w, y * h, x * w, y * h); } }); g.lineTo(w + 5, h + 5); g.fill(); };
    const draw = p => {
      if (!w) return 0; g.clearRect(0, 0, w, h);
      const o = fx ? 0 : -.13;
      hill([[-.01, .5 + o], [.2, .4 + o], [.45, .44 + o], [.6, .24 + o], [.735, .325 + o], [.88, .2 + o], [1.01, .3 + o]], '#aca391');
      hill([[-.01, .68 + o], [.22, .6 + o], [.5, .56 + o], [.735, .345 + o], [1.01, .46 + o]], '#9d937f');
      g.strokeStyle = '#b9ae98'; g.lineCap = g.lineJoin = 'round';
      for (let i = 1; i < road.length; i += 2) { const y = clamp((road[i][1] / h - .3) / .67); g.lineWidth = lerp(5, fx ? 40 : 20, y * y); g.beginPath(); g.moveTo(road[i - 1][0], road[i - 1][1]); const e = road[Math.min(i + 1, road.length - 1)]; g.lineTo(e[0], e[1]); g.stroke(); }
      const len = 1.12, head = lerp(.62, 1 + len, p); let over = 0; const H = (fx ? .062 : .1) * h;
      for (let i = 0; i < N; i++) {
        const f = folk[i], u = head - (i + f.gap) / (N - 1) * len; if (u >= 1) { over++; continue; } if (u < 0) continue;
        const [x, y] = at(u), k = lerp(.3, 1, clamp((y / h - .3) / .67)), fh = H * k * f.h, fw = H * k * f.w, bob = Math.abs(Math.sin(u * 420 + f.step)) * fh * .035, X = x + f.side * fw * 1.6, Y = y - bob + f.side * fw * .5, v = lerp(96, 30, k) + f.tone * 22;
        g.fillStyle = `rgb(${v + 6},${v},${v - 7})`; g.beginPath(); g.moveTo(X - fw * .34, Y); g.lineTo(X - fw * .5, Y - fh * .66); g.quadraticCurveTo(X, Y - fh * .92, X + fw * .5, Y - fh * .66); g.lineTo(X + fw * .34, Y); g.fill();
        g.beginPath(); g.arc(X, Y - fh * .9, fh * .1, 0, 6.3); g.fill();
        if (f.load) { g.beginPath(); g.ellipse(X + fw * .5, Y - fh * .6, fw * .36, fh * .17, .3, 0, 6.3); g.fill(); }
      }
      return over >= N ? N : over;
    };
    return { size, draw };
  })();
  const count = $('[data-count]');

  /* ================================================= plain page */
  if (!fx) {
    const paint = () => { weave.size(); weave.draw(1); crowd.size(); crowd.draw(.32); }; paint();
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; paint(); } });
    if (innerWidth < 760 && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const io = new IntersectionObserver(l => l.forEach(({ target: v, isIntersecting: i }) => { if (i) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else if (v.src) v.pause(); }), { rootMargin: '15% 0px' });
      $$('.loop').forEach(v => io.observe(v));
    }
    return;
  }

  /* ================================================= scroll film */
  gsap.registerPlugin(ScrollTrigger);
  const lenis = window.Lenis ? new Lenis({ lerp: .1, wheelMultiplier: .95 }) : null;
  if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (t) { e.preventDefault(); lenis.scrollTo(t, { duration: 1.6 }); history.replaceState(null, '', a.getAttribute('href')); if (a.classList.contains('skip')) { t.tabIndex = -1; t.focus({ preventScroll: true }); } } })); }

  class Film {
    constructor(el) {
      this.el = el; this.sec = el.closest('.reel,.wall'); this.set = el.dataset.film; this.n = window.FILM[this.set]; this.c = $('canvas', el); this.c.width = 1440; this.c.height = 810; this.g = this.c.getContext('2d', { alpha: false });
      this.blob = Array(this.n); this.pic = new Map(); this.want = 0; this.shown = -1; this.started = false; this.busy = 0;
      const seen = new Set(); this.order = []; for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < this.n; i += s) if (!seen.has(i)) { seen.add(i); this.order.push(i); }
      this.c.style.visibility = 'hidden';
    }
    start() { if (this.started) return; this.started = true; for (let i = 0; i < 6; i++) this.next(); }
    async next() {
      const i = this.order.shift(); if (i === undefined) return;
      try { const r = await fetch(`${base}film/${this.set}/${String(i).padStart(3, '0')}.webp`); if (r.ok) { this.blob[i] = await r.blob(); if (Math.abs(i - this.want) < 12 || this.shown < 0) this.paint(); } } catch {}
      this.next();
    }
    to(p) { const i = Math.round(clamp(p) * (this.n - 1)); if (i !== this.want || this.shown !== i) { this.want = i; this.paint(); } }
    paint() {
      const w = this.want; let best = -1;
      for (let d = 0; d < this.n; d++) { if (this.pic.get(w - d)?.close) { best = w - d; break; } if (this.pic.get(w + d)?.close) { best = w + d; break; } }
      if (best >= 0 && best !== this.shown) { this.g.drawImage(this.pic.get(best), 0, 0); if (this.shown < 0) this.c.style.visibility = ''; this.shown = best; }
      for (let d = 0; d <= 9; d++) for (const i of d ? [w + d, w - d] : [w]) this.decode(i);
      if (best < 0 || Math.abs(best - w) > 9) { for (let d = 10; d < this.n; d++) { if (this.blob[w - d]) { this.decode(w - d); break; } if (this.blob[w + d]) { this.decode(w + d); break; } } }
      for (const [i, b] of this.pic) if (Math.abs(i - w) > 16 && i !== best && b.close) { b.close(); this.pic.delete(i); }
    }
    decode(i) { if (!this.blob[i] || this.pic.has(i) || this.busy > 5) return; this.busy++; this.pic.set(i, {}); createImageBitmap(this.blob[i]).then(b => { this.busy--; this.pic.set(i, b); this.paint(); }, () => { this.busy--; this.pic.delete(i); }); }
    rest() { for (const [i, b] of this.pic) if (b.close && i !== this.shown) { b.close(); this.pic.delete(i); } }
  }
  const films = $$('.stage').map(e => new Film(e)), hero = films[0]; hero.start();

  /* words that light up while you read them */
  $$('.pro p,.epi p').forEach(p => { p.innerHTML = p.textContent.split(' ').map(w => `<span class="w">${w}</span>`).join(' '); gsap.to($$('.w', p), { opacity: 1, ease: 'none', stagger: .5, scrollTrigger: { trigger: p, start: 'top 88%', end: 'top 48%', scrub: true } }); });
  /* behind the door: blurred until you are close enough */
  $$('.far').forEach((b, i) => gsap.fromTo(b, { filter: `blur(${11 - i * 1.5}px)`, opacity: .55 }, { filter: 'blur(0px)', opacity: 1, ease: 'none', scrollTrigger: { trigger: b, start: 'top 100%', end: `top ${50 + i * 5}%`, scrub: true } }));
  const lows = [520, 900, 1700, 3600, 14000];
  $$('[data-say]').forEach(b => ScrollTrigger.create({ trigger: b, start: 'top 72%', onEnter: () => sound.say(b.dataset.say, b.classList.contains('far') ? lows[$$('.far').indexOf(b)] : 0) }));
  /* names are painted on the wall */
  $$('.wall.blue .name,.wall.green .name,.weave .name,.on-wall .name,.on-sky .name').forEach(n => { const s = n.closest('section'); gsap.fromTo(n, { clipPath: 'inset(-20% 100% -20% -5%)' }, { clipPath: 'inset(-20% -5% -20% -5%)', ease: 'none', scrollTrigger: { trigger: s, start: 'top 62%', end: 'top 8%', scrub: .4 } }); });
  gsap.fromTo('.cal path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', stagger: .5, scrollTrigger: { trigger: '.wall.blue', start: 'top 45%', end: 'top -32%', scrub: .3 } });
  gsap.fromTo('.cal', { rotate: 4 }, { rotate: -.8, ease: 'none', scrollTrigger: { trigger: '.wall.blue', start: 'top 80%', end: 'top 0%', scrub: 1 } });
  gsap.fromTo('.no blockquote', { scale: .4 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.no', start: 'top 80%', end: 'top 5%', scrub: .3 } });
  /* the picture in the clinic hangs on the wall, then grows until you are in the room */
  gsap.fromTo('.hung', { rotate: -5 }, { rotate: 0, ease: 'none', scrollTrigger: { trigger: '.wall.green', start: 'top 80%', end: 'top 0%', scrub: .8 } });
  gsap.fromTo('.hung', { scale: .44, x: () => innerWidth * .28 - parseFloat(getComputedStyle($('.open')).paddingLeft), y: () => innerHeight * .13 }, { scale: 1, x: 0, y: 0, ease: 'power1.inOut', scrollTrigger: { trigger: '.wall.green', start: 'top -18%', end: 'top -110%', scrub: true, invalidateOnRefresh: true } });
  $$('.hang li').forEach((l, i) => gsap.fromTo(l, { rotate: i % 2 ? 5 : -5, transformOrigin: '50% -10%' }, { rotate: 0, duration: 2.2, ease: 'elastic.out(1,.32)', scrollTrigger: { trigger: l, start: 'top 86%', once: true } }));
  gsap.fromTo('.end .bg', { scale: 1.16 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.end', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.fromTo('.stop .big,.stop .small', { opacity: 0 }, { opacity: 1, stagger: .4, ease: 'none', scrollTrigger: { trigger: '.stop', start: 'top -62%', end: 'top -100%', scrub: true } });

  /* the watch: wound back to the morning, then forward until it stops at 3:07 */
  const watch = $('.watch'), dial = $('.dial', watch), when = $('.when', watch), kase = $('.case', watch), hh = $('.hh', watch), mh = $('.mh', watch);
  const S = {}, secs = $$('main>section'); let vw, vh, box = [], keys = [], pad;
  const TUNES = { fillimi: 'theme', mengjesi: 'theme', muri: 'theme', mbremja: 'theme', nata: null, ora: null, klinika: null, mali: 'climb', qafa: 'tension', loja: 'theme', fundi: 'end' };
  const measure = () => {
    vw = innerWidth; vh = innerHeight; pad = parseFloat(getComputedStyle($('.open')).paddingLeft);
    box = secs.map(e => { const r = e.getBoundingClientRect(); return { e, top: r.top + scrollY, h: r.height, tone: e.dataset.tone, date: e.dataset.date, id: e.id }; });
    box.forEach(o => { const p = $('.paint', o.e); if (!p) return; o.paint = o.top + p.offsetTop; o.pics = $$('.hang li,.cal', o.e).map(l => { const r = l.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; }); });
    { const o = box.find(q => q.e.matches('.green')); o.paint = Infinity; o.pics = [[o.top + vh * .76, o.top + o.h]]; }
    { const o = box.find(q => q.e.matches('.weave')); o.paint = Infinity; o.pics = [[o.top + o.h - kilim.clientHeight, o.top + o.h + 99]]; }
    const b = s => box.find(o => o.e.matches(s));
    Object.assign(S, { hero: b('.hero'), wall: b('.blue'), c1: b('.c1'), c2: b('.c2'), weave: b('.weave'), c3: b('.c3'), no: b('.no'), c4: b('.c4'), stop: b('.stop'), pass: b('.pass') });
    keys = [[2.25 * vh, 1627], [5.1 * vh, 400], [S.c1.top, 401], [S.c1.top + S.c1.h - vh, 422], [S.c2.top, 450], [S.c2.top + S.c2.h - vh, 478], [S.weave.top + S.weave.h - vh * 1.1, 1230], [S.no.top + vh * .2, 1262], [S.c4.top, 1620], [S.c4.top + S.c4.h - vh, 1623.4], [S.stop.top + vh * .55, 1627]];
    films.forEach(f => { f.box = box.find(o => o.e === f.sec); }); weave.size(); crowd.size();
  };
  const under = (y, v) => { let r = box[0]; for (const o of box) if (o.top <= y + v) r = o; return r; };
  let shown = 0, lastBar, lastWatch, lastTune, lastDate;
  const frame = () => {
    const y = lenis ? lenis.animatedScroll : scrollY; if (!vh) return;
    for (const f of films) {
      const { top, h } = f.box; if (y + vh * 3 > top && y < top + h + vh) f.start(); if (!f.started) continue;
      const live = y + vh > top - 80 && y < top + h + 80; if (!live) { if (f.live) f.rest(); f.live = false; continue; } f.live = true;
      f.to(f === hero ? y / (2 * vh) : f.set === 'c4' ? (y - top + vh * .1) / (h - vh * 1.1) : (y - top + vh * .35) / (h - vh * .7));
    }
    hero.c.style.display = hero.shown > 0 ? '' : 'none'; hero.c.style.opacity = 1 - span(y, 2.12 * vh, 2.75 * vh);
    if (y > 2.1 * vh) $('.hero .still-img').style.visibility = 'hidden'; else $('.hero .still-img').style.visibility = '';
    /* time */
    let m = keys[0][1]; for (let i = 1; i < keys.length; i++) if (y >= keys[i - 1][0]) m = lerp(keys[i - 1][1], keys[i][1], span(y, keys[i - 1][0], keys[i][0]));
    hh.setAttribute('transform', `rotate(${(m / 2 % 360).toFixed(2)})`); mh.setAttribute('transform', `rotate(${(m * 6 % 360).toFixed(2)})`);
    /* place */
    const cover = Math.max(vw / 1600, vh / 900) * 200 / 201, ds = 96 / 524, dx = vw / 2 - pad - 48, dy = vh / 2 - 74;
    const out = smooth(span(y, 5.0 * vh, 5.85 * vh)), inn = smooth(span(y, S.stop.top - vh * .75, S.stop.top + vh * .05)), back = smooth(span(y, S.stop.top + S.stop.h - vh * 1.05, S.stop.top + S.stop.h - vh * .3));
    const mid = inn - back, big = vh * .5 / 524;
    const s = y < S.c1.top ? lerp(lerp(cover, Math.min(vh * .64, vw * .385) / 524, smooth(span(y, 2.3 * vh, 3 * vh))), ds, out) : lerp(ds, big, mid), k = y < S.c1.top ? out : 1 - mid;
    const cy = y < S.c1.top ? 0 : -vh * .15 * mid;
    watch.style.transform = `translate3d(${(dx * k).toFixed(1)}px,${(dy * k + cy).toFixed(1)}px,0) scale(${s.toFixed(4)})`;
    const gone = span(y, box.at(-2).top - vh * .5, box.at(-2).top);
    watch.style.opacity = span(y, 1.98 * vh, 2.1 * vh) * (1 - gone); kase.style.opacity = span(y, 2.15 * vh, 2.5 * vh);
    /* labels and colours */
    const a = under(y, 34), tb = a === S.hero ? (y < vh * .3 ? 'ink' : 'film') : a.paint ? (a.pics.some(([p, q]) => y + 54 > p && y + 14 < q) ? 'film' : y + 34 > a.paint ? 'cream' : 'ink') : a.tone; if (tb !== lastBar) bar.dataset.tone = lastBar = tb;
    const wsec = under(y, vh - 74), tw = wsec.paint && y + vh - 74 > wsec.paint ? 'cream' : wsec === S.weave || wsec === S.pass ? 'film' : wsec.tone; if (tw !== lastWatch) watch.dataset.tone = lastWatch = tw;
    const d = wsec.date || ''; if (d !== lastDate) { lastDate = d; if (d) when.textContent = d; } when.style.opacity = d && k > .97 && y > 5 * vh ? 1 : 0;
    const mus = under(y, vh * .5); if (mus.id in TUNES && mus.id !== lastTune) { lastTune = mus.id; sound.set(TUNES[mus.id]); }
    /* kilim and people */
    if (y + vh > S.weave.top && y < S.weave.top + S.weave.h) { const kt = S.weave.top + S.weave.h - kilim.clientHeight; weave.draw((y + vh * .8 - kt) / kilim.clientHeight * 1.02); }
    if (y + vh > S.pass.top && y < S.pass.top + S.pass.h) { const n = crowd.draw(span(y, S.pass.top - vh * .3, S.pass.top + S.pass.h - vh * 1.25)); if (n !== shown) { shown = n; count.textContent = n; } }
  };
  count.textContent = 0;
  measure(); gsap.ticker.add(frame);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 120); }); addEventListener('load', () => { measure(); ScrollTrigger.refresh(); });
  document.fonts && document.fonts.ready.then(() => { measure(); ScrollTrigger.refresh(); });
  window.__site = { measure, films, S, lenis };
})();
