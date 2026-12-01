/* Jax · Interactive Micro-Motion & UX Engine v2
 * Magnetic buttons, cursor spotlight, 3D tilt glare, rolling counters,
 * real Siren OST player with Web Audio spectrum, draggable carousel,
 * accordion, instant Contact Modal, error shake, and page curtain transition. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMAIL = '1065433314@qq.com';

  /* ---------- #19 Progress-Bar Toast ---------- */
  const toast = $('.toast');
  function say(t) {
    if (!toast) return;
    toast.classList.remove('show');
    void toast.offsetWidth; // restart progress bar animation
    toast.textContent = t;
    toast.classList.add('show');
    clearTimeout(say.t);
    say.t = setTimeout(() => toast.classList.remove('show'), 2350);
  }

  /* ---------- Header & Top Scroll Progress ---------- */
  const head = $('.site-head');
  const sbar = $('.scroll-bar');
  function onScroll() {
    if (head) head.classList.toggle('scrolled', scrollY > 36);
    if (sbar) {
      const max = Math.max(1, root.scrollHeight - innerHeight);
      sbar.style.width = Math.min(100, Math.max(0, (scrollY / max) * 100)) + '%';
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- #14 Sliding Pill Quick / Explore Mode ---------- */
  const modeBtns = $$('[data-set-mode]');
  function setMode(m, jump) {
    root.dataset.mode = m;
    modeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setMode === m)));
    try { localStorage.setItem('jax-mode', m); } catch (e) {}
    dispatchEvent(new CustomEvent('jax:mode', { detail: m }));
    if (jump && m === 'quick') {
      const b = $('#metrics');
      if (b) b.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
    if (jump) say(m === 'quick' ? '已切换至速读模式 · 直达核心指标' : '已切换至探索模式 · 沿山脊漫游');
  }
  modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.setMode, true)));
  setMode(root.dataset.mode === 'quick' ? 'quick' : 'explore', false);

  /* ---------- Reveal on Scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .1, rootMargin: '0px 0px -5% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- #18 Rolling Number Counters ---------- */
  const counters = $$('[data-count]');
  if (counters.length) {
    const cio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target; cio.unobserve(el);
      const to = parseFloat(el.dataset.count);
      const dec = parseInt(el.dataset.decimals || '0', 10);
      const comma = el.dataset.comma === 'true';
      if (reduced || isNaN(to)) return;
      const dur = 1100, t0 = performance.now();
      function tick(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        const val = to * eased;
        let txt = dec ? val.toFixed(dec) : String(Math.round(val));
        if (comma) txt = Math.round(val).toLocaleString('en-US');
        el.textContent = txt;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }), { threshold: .4 });
    counters.forEach(c => cio.observe(c));
  }

  /* ---------- #3 Magnetic Buttons ---------- */
  if (!reduced) {
    $$('[data-magnetic]').forEach(el => {
      const strength = parseFloat(el.dataset.magnetic) || 0.26;
      el.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * strength;
        const dy = (e.clientY - (r.top + r.height / 2)) * strength;
        el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- #11 Dark Card Cursor Spotlight ---------- */
  $$('[data-spotlight]').forEach(card => {
    card.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  });

  /* ---------- #8 3D Tilt + Specular Glare ---------- */
  if (!reduced) {
    $$('[data-tilt]').forEach(el => {
      const maxDeg = parseFloat(el.dataset.tilt) || 7;
      el.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((px - .5) * maxDeg * 2).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (-(py - .5) * maxDeg * 2).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ---------- #16 Button Click Ripple ---------- */
  document.addEventListener('pointerdown', e => {
    const btn = e.target.closest('.btn, .head-cta, .state-btn');
    if (!btn || reduced) return;
    btn.classList.add('ripple-host');
    const r = btn.getBoundingClientRect();
    const s = document.createElement('span');
    const size = Math.max(r.width, r.height);
    s.className = 'ripple';
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left) + 'px';
    s.style.top = (e.clientY - r.top) + 'px';
    btn.appendChild(s);
    setTimeout(() => s.remove(), 600);
  });

  /* ---------- #24 Instant Contact Modal (Direct Overlay Page!) ---------- */
  const cmodal = $('dialog#contact-modal');
  function openContact(e) {
    if (!cmodal) return;
    if (e) e.preventDefault();
    if (!cmodal.open) cmodal.showModal();
  }
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-contact]');
    if (trigger) openContact(e);
  });
  if (cmodal) {
    cmodal.addEventListener('click', e => {
      if (e.target === cmodal || e.target.closest('.cmodal-close')) cmodal.close();
    });
  }

  /* ---------- #17 Spinner -> Checkmark Copy Feedback ---------- */
  $$('[data-copy]').forEach(btn => {
    const orig = btn.textContent;
    btn.addEventListener('click', async () => {
      if (btn.classList.contains('loading')) return;
      btn.classList.add('loading');
      btn.textContent = '复制中';
      try { await navigator.clipboard.writeText(btn.dataset.copy); } catch (e) {}
      setTimeout(() => {
        btn.classList.remove('loading');
        btn.classList.add('done');
        btn.textContent = '✓ 已复制';
        say(`邮箱 ${btn.dataset.copy} 已复制到剪贴板`);
        setTimeout(() => { btn.classList.remove('done'); btn.textContent = orig; }, 1800);
      }, 280);
    });
  });

  /* ---------- Real《塞壬之环》Soundtrack Player + #15 Morph + Spectrum ---------- */
  const sirenBg = $('.siren-bg');
  if (sirenBg && !reduced) {
    const sec = sirenBg.parentElement;
    const par = () => {
      const r = sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      sirenBg.style.transform = `translateY(${(r.top + r.height / 2 - innerHeight / 2) / innerHeight * -60}px) scale(1.08)`;
    };
    addEventListener('scroll', par, { passive: true }); par();
  }

  const player = $('.ost-player');
  if (player) {
    const audio = $('#siren-audio');
    const playBtn = $('.play-morph', player);
    const iconPath = $('.icon-shape', player);
    const scrub = $('.ost-scrub', player);
    const fill = $('.ost-fill', player);
    const timeEl = $('.ost-time', player);
    const eqBars = $$('.eq-bars i', player);

    const PLAY_D = 'M5 3.5L16 10L5 16.5V3.5Z';
    const PAUSE_D = 'M4.5 3.5H8.5V16.5H4.5V3.5ZM11.5 3.5H15.5V16.5H11.5V3.5Z';

    let actx = null, analyser = null, dataArr = null, rafId = 0;

    const fmt = sec => {
      if (!isFinite(sec) || sec < 0) return '00:00';
      const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    function setupAnalyser() {
      if (actx || !audio) return;
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        const src = actx.createMediaElementSource(audio);
        analyser = actx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        analyser.connect(actx.destination);
        dataArr = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) { analyser = null; }
    }

    function drawEq() {
      if (!audio || audio.paused) {
        eqBars.forEach(b => { b.style.height = '4px'; });
        return;
      }
      if (analyser && dataArr) {
        analyser.getByteFrequencyData(dataArr);
        eqBars.forEach((b, i) => {
          const v = dataArr[2 + i * 2] || 0;
          b.style.height = Math.max(4, Math.round((v / 255) * 22)) + 'px';
        });
      } else {
        const t = performance.now() * 0.008;
        eqBars.forEach((b, i) => { b.style.height = Math.round(6 + Math.abs(Math.sin(t + i * 1.1)) * 15) + 'px'; });
      }
      rafId = requestAnimationFrame(drawEq);
    }

    function syncUI(playing) {
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.setAttribute('aria-label', playing ? '暂停原声配乐' : '播放《塞壬之环》游戏原声');
      if (iconPath) iconPath.setAttribute('d', playing ? PAUSE_D : PLAY_D);
      cancelAnimationFrame(rafId);
      if (playing) drawEq();
      else eqBars.forEach(b => { b.style.height = '4px'; });
    }

    playBtn.addEventListener('click', async () => {
      if (!audio) return;
      setupAnalyser();
      if (actx && actx.state === 'suspended') await actx.resume();
      if (audio.paused) {
        audio.volume = 0.85;
        await audio.play();
        syncUI(true);
      } else {
        audio.pause();
        syncUI(false);
      }
    });

    if (audio) {
      audio.addEventListener('loadedmetadata', () => {
        if (timeEl) timeEl.textContent = `00:00 / ${fmt(audio.duration)}`;
      });
      audio.addEventListener('timeupdate', () => {
        const p = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
        if (fill) fill.style.width = p + '%';
        if (timeEl) timeEl.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
      });
      audio.addEventListener('ended', () => syncUI(false));
    }

    if (scrub && audio) {
      scrub.addEventListener('click', e => {
        if (!audio.duration) return;
        const r = scrub.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        audio.currentTime = ratio * audio.duration;
      });
    }
  }

  /* ---------- #13 Click-and-Drag Carousel + Lightbox ---------- */
  const lb = $('dialog.lightbox');
  let dragMoved = false;

  $$('.carousel-wrap').forEach(wrap => {
    const track = $('.carousel-track', wrap);
    if (!track) return;
    let down = false, startX = 0, startLeft = 0;

    track.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      down = true; dragMoved = false;
      startX = e.clientX; startLeft = track.scrollLeft;
      track.classList.add('dragging');
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) dragMoved = true;
      track.scrollLeft = startLeft - dx;
    });
    const endDrag = () => { if (!down) return; down = false; track.classList.remove('dragging'); setTimeout(() => { dragMoved = false; }, 40); };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);

    $('.c-prev', wrap)?.addEventListener('click', () => track.scrollBy({ left: -track.clientWidth * .72, behavior: reduced ? 'auto' : 'smooth' }));
    $('.c-next', wrap)?.addEventListener('click', () => track.scrollBy({ left: track.clientWidth * .72, behavior: reduced ? 'auto' : 'smooth' }));
  });

  if (lb) {
    const img = $('img', lb), cap = $('figcaption', lb);
    $$('[data-zoom]').forEach(b => b.addEventListener('click', e => {
      if (dragMoved) { e.preventDefault(); return; }
      img.src = b.dataset.zoom; img.alt = b.querySelector('img')?.alt || '';
      const fc = b.closest('figure')?.querySelector('figcaption');
      cap.textContent = fc?.querySelector('span')?.textContent || fc?.textContent || '';
      lb.showModal();
    }));
    lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lb-close')) lb.close(); });
  }

  /* ---------- #22 Smooth Accordion FAQ ---------- */
  $$('.acc-item').forEach(item => {
    const btn = $('.acc-btn', item);
    btn?.addEventListener('click', () => {
      const willOpen = !item.classList.contains('open');
      $$('.acc-item', item.parentElement).forEach(sib => {
        sib.classList.remove('open');
        $('.acc-btn', sib)?.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---------- Positive-Sum Prisoner's Dilemma Mini-Game ---------- */
  const game = $('.pd-card');
  if (game) {
    const R = 5, rounds = $$('.round', game), msg = $('.game-msg', game), btns = $$('[data-move]', game), reset = $('.pd-reset', game);
    const sYou = $('[data-score="you"]', game), sJax = $('[data-score="jax"]', game);
    const pay = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
    const lines = {
      CC: '双赢合作：各得 +3 分。',
      CD: '我回应了你上一轮的背叛；既然这轮你重回合作，下一轮我也会合作。',
      DC: '你拿走 +5 分。下一轮我会对等回应，但随时欢迎回到合作。',
      DD: '互相防备各得 +1 分——零和内耗是整局最低效的结果。'
    };
    const word = m => m === 'C' ? '合作' : '背叛';
    let hist = [], you = 0, jax = 0;
    function play(m) {
      if (hist.length >= R) return;
      const j = hist.length ? hist[hist.length - 1].y : 'C';
      const [a, b] = pay[m + j]; you += a; jax += b; hist.push({ y: m, j });
      const cell = rounds[hist.length - 1];
      cell.classList.add('done'); cell.classList.toggle('coop', m === 'C' && j === 'C');
      cell.innerHTML = `<span>R${hist.length}</span><b>你·${word(m)}</b><b class="j">Jax·${word(j)}</b>`;
      sYou.textContent = you; sJax.textContent = jax;
      msg.textContent = lines[m + j];
      if (hist.length === R) finish();
    }
    function finish() {
      const total = you + jax, defects = hist.filter(h => h.y === 'D').length;
      let t;
      if (!defects) t = `5 轮全合作，共得 ${total} 分（全场最高总和）——我最想加入的就是这样的正和团队。`;
      else if (defects >= 3) t = `共得 ${total} 分（最高可达 30 分）。我的底色是善良先合作，但有原则、懂复盘。`;
      else t = `共得 ${total} 分。试探之后回到合作，正和博弈就该如此。`;
      msg.textContent = t + ' ';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'tlink'; btn.dataset.openContact = 'true';
      btn.textContent = '来现实里合作一次 →';
      msg.appendChild(btn);
      btns.forEach(b => { b.disabled = true; }); reset.hidden = false;
    }
    btns.forEach(b => b.addEventListener('click', () => play(b.dataset.move)));
    reset.addEventListener('click', () => {
      hist = []; you = jax = 0; sYou.textContent = sJax.textContent = '0';
      rounds.forEach((r, i) => { r.className = 'round'; r.innerHTML = `<span>R${i + 1}</span>`; });
      btns.forEach(b => { b.disabled = false; }); reset.hidden = true;
      msg.textContent = '第一步我永远先选合作。来做个 15 秒的小测试：';
    });
  }

  /* ---------- Personalized ABM (?for=TeamName) + #25 Shake Error ---------- */
  const forName = new URLSearchParams(location.search).get('for');
  function applyTeam(raw) {
    const name = raw.trim().slice(0, 24);
    if (!name) return;
    $$('.for-banner').forEach(b => { $('.for-name', b).textContent = name; b.hidden = false; });
    $$(`a[href^="mailto:${EMAIL}"]`).forEach(a => {
      a.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`来自 ${name} 团队：聊聊 AI 产品与增长实习`)}`;
    });
    document.title = `刘佳鑫 · Jax × ${name}`;
    $$('a[href^="work.html"],a[href^="index.html"]').forEach(a => {
      const u = new URL(a.href, location.href);
      u.searchParams.set('for', name);
      a.href = u.pathname.split('/').pop() + u.search + u.hash;
    });
  }
  if (forName) applyTeam(forName);

  $$('.abm-form').forEach(form => {
    const input = $('input', form);
    const errEl = $('.abm-err', form);
    const submitBtn = $('button[type="submit"]', form);
    const origTxt = submitBtn?.textContent || '生成链接';
    input?.addEventListener('input', () => {
      input.classList.remove('err');
      if (errEl) errEl.hidden = true;
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const team = (input.value || '').trim().slice(0, 24);
      if (!team) {
        input.classList.remove('err'); void input.offsetWidth; input.classList.add('err');
        if (errEl) errEl.hidden = false;
        input.focus();
        return;
      }
      const u = new URL('index.html', location.href);
      u.searchParams.set('for', team);
      try { await navigator.clipboard.writeText(u.href); } catch (err) {}
      applyTeam(team);
      if (submitBtn) {
        submitBtn.classList.add('done'); submitBtn.textContent = '✓ 已复制';
        setTimeout(() => { submitBtn.classList.remove('done'); submitBtn.textContent = origTxt; }, 1800);
      }
      say(`专属投递链接 ?for=${team} 已复制`);
    });
  });

  /* ---------- Work Page Filter ---------- */
  const chips = $$('[data-filter]');
  if (chips.length) {
    chips.forEach(c => c.addEventListener('click', () => {
      const f = c.dataset.filter;
      chips.forEach(x => x.setAttribute('aria-pressed', String(x === c)));
      $$('.case').forEach(cs => {
        const show = f === 'all' || cs.dataset.cat.split(' ').includes(f);
        cs.hidden = !show;
        if (show) cs.classList.add('in');
      });
    }));
  }

  /* ---------- #26 Page Curtain Transition ---------- */
  const curtain = $('.curtain');
  if (curtain && !reduced) {
    $$('[data-transition]').forEach(link => {
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#')) return;
        e.preventDefault();
        curtain.classList.add('active');
        setTimeout(() => { location.href = href; }, 380);
      });
    });
    addEventListener('pageshow', () => curtain.classList.remove('active'));
  }
})();
