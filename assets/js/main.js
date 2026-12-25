/* =========================================================
   Sport Makers – main.js
   Menu, animacje GSAP + ScrollTrigger, boisko „Dla kogo”, oś czasu „Jak działamy”.
   Bez jQuery. GSAP ładowany lokalnie z assets/js/vendor/.
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var EASE = 'power3.out';

  document.addEventListener('DOMContentLoaded', function () {
    var hasGsap = !!(window.gsap && window.ScrollTrigger);
    if (hasGsap) gsap.registerPlugin(ScrollTrigger);
    window.smReady = true;   // skrypt w <head> wie, że nie trzeba zdejmować klasy .anim

    initMenu();
    initStickyHeader(hasGsap);
    initCurrentSection();
    initPitch();
    initProcess(hasGsap);
    initTrust(hasGsap);
    initReveal();

    if (hasGsap) {
      initAnimations();
      // Po wczytaniu zdjęć i fontów przelicz pozycje wyzwalaczy
      window.addEventListener('load', function () { ScrollTrigger.refresh(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    }
  });

  function reduced() { return reduceMQ.matches; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* Płynne przewijanie strony (GSAP zamiast CSS scroll-behavior, który gryzie się z przypinaniem sekcji).
     Przerywa je kółko myszy, dotyk lub klawisz. */
  var scrollTween = null;
  function smoothScrollTo(y, dur, onDone, ease) {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    y = clamp(Math.round(y), 0, max);
    if (scrollTween) scrollTween.kill();
    if (!window.gsap || reduced() || Math.abs(y - window.scrollY) < 2) {
      window.scrollTo(0, y);
      if (onDone) onDone();
      return;
    }
    var o = { y: window.scrollY };
    var d = dur || clamp(Math.abs(y - o.y) / 2200, 0.6, 1.4);
    scrollTween = gsap.to(o, {
      y: y, duration: d, ease: ease || 'power2.inOut',
      onUpdate: function () { window.scrollTo(0, o.y); },
      onComplete: function () { scrollTween = null; if (onDone) onDone(); },
      onInterrupt: function () { scrollTween = null; if (onDone) onDone(); }
    });
  }
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (scrollTween) scrollTween.kill(); }, { passive: true });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    var el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    smoothScrollTo(el.getBoundingClientRect().top + window.scrollY);
    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* =========================================================
     MENU MOBILNE (poniżej 1024 px)
     ========================================================= */
  function initMenu() {
    var toggle = document.querySelector('[data-menu-toggle]');
    var label = document.querySelector('[data-menu-label]');
    var nav = document.getElementById('site-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      root.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (label) label.textContent = open ? 'Zamknij menu' : 'Otwórz menu';
    }
    toggle.addEventListener('click', function () { setOpen(!root.classList.contains('menu-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('menu-open')) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function (mq) { if (mq.matches) setOpen(false); });
  }

  /* =========================================================
     3. MENU PRZYKLEJONE PO 80 PX
     ========================================================= */
  function initStickyHeader(hasGsap) {
    var header = document.querySelector('[data-header]');
    if (!header) return;
    var bar = header.querySelector('.site-header__bar');
    var stuck = false;
    var ticking = false;

    function update() {
      ticking = false;
      var should = window.scrollY > 80;
      if (should === stuck) return;
      stuck = should;
      header.classList.toggle('is-stuck', stuck);
      if (stuck && hasGsap) {
        gsap.fromTo(bar, { yPercent: -120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.3, ease: EASE, overwrite: true, clearProps: 'transform' }); // bez transformu menu fixed na telefonie zajmuje cały ekran
        if (reduced()) gsap.set(bar, { yPercent: 0 });
      } else if (hasGsap) {
        gsap.set(bar, { clearProps: 'transform' });
        gsap.set(bar, { opacity: 1 });
      }
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* Podświetlenie linku sekcji, w której jesteśmy */
  function initCurrentSection() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.site-nav a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (!a) return;
        if (en.isIntersecting) {
          links.forEach(function (l) { l.classList.remove('is-current'); l.removeAttribute('aria-current'); });
          a.classList.add('is-current');
          a.setAttribute('aria-current', 'true');
        } else if (a.classList.contains('is-current')) {
          a.classList.remove('is-current');
          a.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* =========================================================
     POJAWIANIE SIĘ TREŚCI
     Bez ScrollTriggera: IntersectionObserver patrzy na to, co naprawdę widać na ekranie,
     więc nie zależy od tempa wczytywania zdjęć, fontów ani od przeliczania pozycji.
     Sam ruch jest w CSS (.is-in). Hero i pasek „Zaufały nam” wchodzą czystym CSS.
     ========================================================= */
  function initReveal() {
    if (!('IntersectionObserver' in window)) { root.classList.remove('anim'); return; }
    // grupa: obserwujemy pojemnik, elementy wchodzą po kolei
    var groups = [
      ['.points', '[data-anim="card"]', 0.15],
      ['.skills__grid', '[data-anim="card"]', 0.08],
      ['[data-process-viewport]', '[data-anim="card"]', 0.12],
      ['.steps', '[data-anim="card"]', 0.12],
      ['.questions', '.question', 0.15],
      ['[data-split]', '.chip', 0.1]
    ];
    var targets = new Map();
    groups.forEach(function (g) {
      document.querySelectorAll(g[0]).forEach(function (box) {
        var els = Array.prototype.slice.call(box.querySelectorAll(g[1]));
        els.forEach(function (el, i) { el.style.setProperty('--d', (i * g[2]).toFixed(2) + 's'); });
        targets.set(box, els);
      });
    });
    document.querySelectorAll('.reveal, [data-anim="card"]').forEach(function (el) {
      var grouped = false;
      targets.forEach(function (els) { if (els.indexOf(el) > -1) grouped = true; });
      if (!grouped) targets.set(el, [el].concat(targets.get(el) || []));   // pojemnik grupy też może się pojawiać
    });
    function show(t) {
      targets.get(t).forEach(function (el) { el.classList.add('is-in'); });
      io.unobserve(t);
    }
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (en) {
        var above = en.boundingClientRect.bottom < 0;
        if (!en.isIntersecting && !above) return;
        var els = targets.get(en.target);
        if (els.length === 1 && !above) els[0].style.setProperty('--d', (n++ * 0.1).toFixed(2) + 's');
        show(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (els, t) { io.observe(t); });
  }

  /* =========================================================
     ANIMACJE SEKCJI
     ========================================================= */
  function initAnimations() {
    var mm = gsap.matchMedia();

    mm.add({ motion: '(prefers-reduced-motion: no-preference)', still: '(prefers-reduced-motion: reduce)' }, function (ctx) {
      var still = ctx.conditions.still;

      aboutWords(still);
      splitPhotos(still);
      bulletOs(still);
      band(still);
      contact(still);
      footer(still);
    });
  }

  /* 4. O nas – szara część zdania ciemnieje słowo po słowie */
  function aboutWords(still) {
    var muted = document.querySelector('.about__lead-muted');
    if (!muted) return;
    if (!muted.dataset.split) {
      // dzielimy tylko po zwykłych spacjach, twarde spacje (po i, w, z…) zostają w słowie
      var words = muted.textContent.split(' ');
      muted.textContent = '';
      words.forEach(function (w, i) {
        var s = document.createElement('span');
        s.className = 'word';
        s.textContent = w;
        muted.appendChild(s);
        if (i < words.length - 1) muted.appendChild(document.createTextNode(' '));
      });
      muted.dataset.split = '1';
    }
    var spans = muted.querySelectorAll('.word');
    if (still) { gsap.set(spans, { color: '#0B1026' }); return function () { gsap.set(spans, { clearProps: 'color' }); }; }
    gsap.fromTo(spans, { color: '#7B84A0' }, {
      color: '#0B1026', ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: muted, start: 'top 80%', end: 'top 40%', scrub: true }
    });
  }

  /* 5. O nas – połówki zdjęć dosuwają się wzdłuż cięcia 40° (efekt wow) */
  function splitPhotos(still) {
    var split = document.querySelector('[data-split]');
    if (!split || still) return;
    gsap.fromTo(split, { '--sep': '120px' }, {
      '--sep': '0px', ease: 'none',
      scrollTrigger: { trigger: split, start: 'top 95%', end: 'center 55%', scrub: 0.6 }
    });
  }

  /* 6. Punktory – połówki małego O złączają się */
  function bulletOs(still) {
    if (still) return;
    gsap.utils.toArray('.point').forEach(function (p) {
      var top = p.querySelector('.o-top');
      var bottom = p.querySelector('.o-bottom');
      if (!top || !bottom) return;
      // 3 px na ekranie ≈ 16 jednostek w viewBox 128 przy 24 px szerokości
      gsap.timeline({ scrollTrigger: { trigger: p, start: 'top 85%', once: true } })
        .fromTo(top, { x: -10, y: -13 }, { x: 0, y: 0, duration: 0.5, ease: EASE }, 0.25)
        .fromTo(bottom, { x: 10, y: 13 }, { x: 0, y: 0, duration: 0.5, ease: EASE }, 0.25);
    });
  }

  /* 9. Pasek ze zdjęciem – paralaksa, karty pytań, cyfry wskakują */
  function band(still) {
    var media = document.querySelector('.band__media');
    if (still) return;
    if (media) {
      gsap.fromTo(media, { yPercent: 0 }, {
        yPercent: -6, ease: 'none',
        scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
  }

  /* Kontakt – karta formularza i lista kroków */
  function contact(still) {
    var card = document.querySelector('.contact__card');
    if (!card || still) return;
    gsap.fromTo(card, { y: 48 }, {
      y: 0, ease: 'none',
      scrollTrigger: { trigger: '#kontakt', start: 'top bottom', end: 'top 30%', scrub: true }
    });
  }

  /* 12. Stopka – logo widoczne od razu; po obrysie krąży subtelna limonkowa poświata (CSS) */
  function footer(still) {
    var mark = document.querySelector('.footer__mark');
    if (!mark || mark.querySelector('.footer__glow')) return;
    var ns = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'footer__glow');
    mark.querySelectorAll('.footer__stroke').forEach(function (p, i) {
      var c = document.createElementNS(ns, 'path');
      c.setAttribute('d', p.getAttribute('d'));
      c.setAttribute('pathLength', '1');
      c.style.setProperty('--i', String(i));
      g.appendChild(c);
    });
    mark.appendChild(g);
  }

  /* =========================================================
     PASEK „ZAUFAŁY NAM” – na komputerze logotypy wchodzą po kolei,
     poniżej 1024 px przesuwają się w pętli (marquee)
     ========================================================= */
  function initTrust(hasGsap) {
    var trust = document.querySelector('[data-trust]');
    if (!trust || !hasGsap) return;
    var viewport = trust.querySelector('.trust__viewport');
    var list = trust.querySelector('.trust__list');

    var mm = gsap.matchMedia();
    mm.add('(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)', function () {
      var track = document.createElement('div');
      track.className = 'trust__track';
      var clone = list.cloneNode(true);
      clone.classList.add('trust__list--clone');
      clone.setAttribute('aria-hidden', 'true');
      clone.removeAttribute('aria-labelledby');
      clone.querySelectorAll('svg').forEach(function (s) { s.removeAttribute('role'); s.removeAttribute('aria-label'); });
      viewport.appendChild(track);
      track.appendChild(list);
      track.appendChild(clone);
      trust.classList.add('is-marquee');
      var tween = gsap.to(track, {
        x: function () { return -list.offsetWidth; },
        duration: function () { return list.offsetWidth / 40; },   // ok. 40 px/s
        ease: 'none', repeat: -1
      });
      // zatrzymanie, gdy pasek jest poza ekranem albo pod palcem
      var st = ScrollTrigger.create({ trigger: trust, start: 'top bottom', end: 'bottom top', onToggle: function (self) { self.isActive ? tween.play() : tween.pause(); } });
      function pause() { tween.pause(); }
      function play() { if (st.isActive) tween.play(); }
      trust.addEventListener('pointerenter', pause);
      trust.addEventListener('pointerleave', play);
      return function () {
        tween.kill(); st.kill();
        trust.removeEventListener('pointerenter', pause);
        trust.removeEventListener('pointerleave', play);
        viewport.appendChild(list);
        track.remove();
        trust.classList.remove('is-marquee');
      };
    });
  }

  /* =========================================================
     7. BOISKO (Dla kogo) – piłkę można przeciągnąć, kliknąć połowę albo użyć strzałek
     ========================================================= */
  function initPitch() {
    var pitch = document.querySelector('[data-pitch]');
    if (!pitch) return;
    var ball = pitch.querySelector('[data-ball]');
    var halves = pitch.querySelectorAll('[data-side]');
    var mobile = window.matchMedia('(max-width: 1179px)');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var p = 0, touched = false;
    var texts = { '-1': 'Dla firm', '0': 'Obie strony', '1': 'Dla sportu' };

    function set(v) {
      p = Math.max(-1, Math.min(1, v));
      pitch.style.setProperty('--p', p.toFixed(3));
      var r = Math.round(p);
      ball.setAttribute('aria-valuenow', r);
      ball.setAttribute('aria-valuetext', texts[r]);
    }
    function travel() { return parseFloat(getComputedStyle(pitch).getPropertyValue('--travel')) || 80; }

    /* przeciąganie */
    var drag = null;
    ball.addEventListener('pointerdown', function (e) {
      if (mobile.matches) return;
      drag = { x: e.clientX, p: p, moved: false };
      ball.setPointerCapture(e.pointerId);
      pitch.classList.add('is-dragging');
      touched = true;
    });
    ball.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 3) drag.moved = true;
      /* piłka idzie 1:1 z palcem, a pełne odsłonięcie jest na końcu drogi */
      set(drag.p + dx / travel());
    });
    function end() {
      if (!drag) return;
      pitch.classList.remove('is-dragging');
      if (!drag.moved) set(0);
      else set(p < -0.35 ? -1 : p > 0.35 ? 1 : 0);
      drag = null;
    }
    ball.addEventListener('pointerup', end);
    ball.addEventListener('pointercancel', end);

    /* klik w połowę */
    halves.forEach(function (h) {
      h.addEventListener('click', function () {
        if (mobile.matches) return;
        var side = +h.getAttribute('data-side');
        touched = true;
        set(Math.round(p) === side ? 0 : side);
      });
    });

    /* klawiatura */
    ball.addEventListener('keydown', function (e) {
      var r = Math.round(p);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(r - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(r + 1); e.preventDefault(); }
      else if (e.key === 'Home') { set(-1); e.preventDefault(); }
      else if (e.key === 'End') { set(1); e.preventDefault(); }
      touched = true;
    });

    /* telefon: stan zależy od tego, która połowa jest na ekranie */
    function onScroll() {
      if (!mobile.matches) return;
      var r = pitch.getBoundingClientRect();
      var t = (window.innerHeight * 0.5 - r.top) / r.height;   /* 0 = góra boiska, 1 = dół */
      set((t - 0.5) / 0.09);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    mobile.addEventListener('change', function () { if (mobile.matches) onScroll(); else set(0); });
    onScroll();

    /* podpowiedź: piłka raz się kołysze, gdy sekcja wejdzie na ekran */
    if (!reduce && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        if (mobile.matches) return;
        setTimeout(function () { if (!touched) set(-0.3); }, 500);
        setTimeout(function () { if (!touched) set(0.3); }, 1100);
        setTimeout(function () { if (!touched) set(0); }, 1700);
      }, { threshold: 0.5 });
      io.observe(pitch);
    }
  }

  /* =========================================================
     10. JAK DZIAŁAMY – oś czasu
     ========================================================= */
  function initProcess(hasGsap) {
    var section = document.querySelector('[data-process]');
    if (!section) return;
    var pin = section.querySelector('[data-process-pin]');
    var viewport = section.querySelector('[data-process-viewport]');
    var track = section.querySelector('[data-process-track]');
    var stages = Array.prototype.slice.call(track.children);
    var counter = section.querySelector('[data-process-current]');
    var prev = section.querySelector('[data-process-prev]');
    var next = section.querySelector('[data-process-next]');
    var n = stages.length;
    var active = 0;
    var pinST = null;   // ScrollTrigger, gdy sekcja jest przyklejona
    var navLock = false; // podczas przewijania strzałkami nie przełączamy etapów pośrednich

    function setActive(i) {
      i = clamp(i, 0, n - 1);
      if (i === active && stages[i].classList.contains('is-active')) return;
      active = i;
      stages.forEach(function (s, k) {
        s.classList.toggle('is-active', k === i);
        s.classList.toggle('is-done', k < i);
      });
      if (counter) counter.textContent = String(i + 1).padStart(2, '0');
      prev.disabled = i === 0;
      next.disabled = i === n - 1;
      prev.classList.toggle('is-on', i > 0);
      if (hasGsap && !reduced()) {
        var o = stages[i].querySelector('.stage__o');
        if (o) gsap.fromTo(o, { scale: 0.7, rotate: -40 }, { scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(2.5)', transformOrigin: '50% 50%' });
      }
    }

    function step() { return stages.length > 1 ? stages[1].offsetLeft - stages[0].offsetLeft : 0; }

    // Natywne przewijanie (telefon, tablet, „mniej ruchu”)
    var raf = 0;
    viewport.addEventListener('scroll', function () {
      if (pinST) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var st = step() || 1;
        var max = viewport.scrollWidth - viewport.clientWidth;
        var i = viewport.scrollLeft >= max - 4 ? n - 1 : Math.round(viewport.scrollLeft / st);
        setActive(i);
      });
    }, { passive: true });

    function goTo(i) {
      i = clamp(i, 0, n - 1);
      if (pinST) {
        // ten sam przelicznik co w onUpdate: etap i ⇔ postęp i / (n - 1)
        var y = pinST.start + (i / (n - 1)) * (pinST.end - pinST.start);
        setActive(i);
        navLock = true;
        smoothScrollTo(y, 0.8, function () { navLock = false; }, 'power2.out');   // scrub osi dodaje miękki start
      } else {
        viewport.scrollTo({ left: stages[i].offsetLeft - stages[0].offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
        setActive(i);
      }
    }
    prev.addEventListener('click', function () { goTo(active - 1); });
    next.addEventListener('click', function () { goTo(active + 1); });

    setActive(0);

    if (!hasGsap) return;

    // Komputer: przyklejenie sekcji i przesuw osi w poziomie
    var mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', function () {
      section.classList.add('is-pinned');
      viewport.scrollLeft = 0;
      function distance() {
        var vpRect = viewport.getBoundingClientRect();
        var padL = parseFloat(getComputedStyle(viewport).paddingLeft) || 0;
        var lastRight = stages[n - 1].offsetLeft + stages[n - 1].offsetWidth;   // względem tracka
        // ostatnia karta kończy się przy prawej krawędzi kontenera (tam gdzie zaczyna się lewy margines)
        return Math.max(0, padL + lastRight - (vpRect.width - padL));
      }
      var tween = gsap.to(track, {
        x: function () { return -distance(); },
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: function () { return '+=' + Math.max(600, distance() * 1.1); },
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: function (self) {
            // etap aktywny = postęp przewijania podzielony na 5 równych części
            if (!navLock) setActive(Math.round(self.progress * (n - 1)));
          }
        }
      });
      pinST = tween.scrollTrigger;
      return function () {
        pinST = null;
        section.classList.remove('is-pinned');
        gsap.set(track, { clearProps: 'transform' });
        setActive(0);
      };
    });
  }

  /* „Zobacz swoją markę w grze”: nazwa i kolor gościa na zdjęciach */
  (function play() {
    var root = document.querySelector('[data-play]');
    if (!root) return;
    var input = root.querySelector('[data-play-name]');
    var colors = root.querySelectorAll('input[name="play-color"]');
    var org = document.getElementById('f-org');
    var orgAuto = '';

    var stage = root.querySelector('[data-play-stage]');
    var own = root.querySelector('[data-play-own]');
    var views = [].slice.call(root.querySelectorAll('[data-view]'));
    var big = [].slice.call(root.querySelectorAll('[data-scene]'));
    var narrow = window.matchMedia('(max-width: 1099.98px)');
    var push = 1;   // najazd kamery na wyjście z tunelu (0–1), zależny od przewijania

    // miniatury to żywe kopie scen, więc nazwa i kolor zmieniają się wszędzie naraz
    views.forEach(function (v) {
      var c = root.querySelector('[data-scene="' + v.dataset.view + '"]').cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('img').forEach(function (i) { i.alt = ''; });
      c.dataset.thumb = '1';
      v.querySelector('.view__pic').appendChild(c);
    });

    function frame(scene) { // kadr jak object-fit: cover, ale razem z nadrukami
      var d = scene.dataset, el = scene.querySelector('.scene__stage');
      var w = scene.clientWidth, h = scene.clientHeight, W = +d.w, H = +d.h;
      if (!w || !h) return;
      var tight = narrow.matches || d.thumb;
      var z = +(tight && d.mzoom || d.zoom) || 1, fx = +(tight && d.mx || d.x);
      if (d.scene === 'koszulka' && !d.thumb) z = 1 + (z - 1) * push;
      var k = Math.max(w / W, h / H) * z;
      var x = Math.min(0, Math.max(w - W * k, w / 2 - W * k * fx));
      var y = Math.min(0, Math.max(h - H * k, h / 2 - H * k * d.y));
      el.style.width = W + 'px'; el.style.height = H + 'px';
      el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
    }
    function name() {
      var t = input.value.trim() || 'Twoja marka';
      root.querySelectorAll('[data-brand]').forEach(function (el) {
        el.textContent = t;
        el.style.fontSize = el.dataset.size + 'px';
        el.style.display = 'inline-block';
        var w = el.offsetWidth; el.style.display = '';
        if (w > +el.dataset.max) el.style.fontSize = Math.floor(el.dataset.size * el.dataset.max / w) + 'px';
      });
      root.querySelectorAll('[data-brand-text]').forEach(function (el) { el.textContent = t; });
      root.querySelectorAll('[data-led]').forEach(function (el) {   // dwie równe połowy, żeby pętla była bez szwu
        el.textContent = '';
        for (var i = 0; i < 16; i++) { var s = document.createElement('span'); s.textContent = t; el.appendChild(s); }
      });
    }
    function color(c) {
      var n = parseInt(c.slice(1), 16);
      var light = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 150;
      root.style.setProperty('--brand', c);
      root.style.setProperty('--on-brand', light ? '#0B1026' : '#FFFFFF');
    }
    var scenes = [].slice.call(root.querySelectorAll('[data-scene]'));
    scenes.forEach(frame);
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (es) { es.forEach(function (e) { frame(e.target); }); });
      scenes.forEach(function (s) { ro.observe(s); });
    } else window.addEventListener('resize', function () { scenes.forEach(frame); });

    input.addEventListener('input', function () {
      name();
      // wpisana nazwa trafia do formularza, o ile gość sam nic tam nie wpisał
      if (org && org.value === orgAuto) { orgAuto = input.value.trim(); org.value = orgAuto; }
    });
    colors.forEach(function (c) {
      c.addEventListener('change', function () { if (c.checked) { own.parentNode.classList.remove('is-on'); color(c.value); } });
      if (c.checked) color(c.value);
    });
    function pickOwn() {
      colors.forEach(function (c) { c.checked = false; });
      own.parentNode.classList.add('is-on');
      color(own.value);
    }
    own.addEventListener('input', pickOwn);
    own.addEventListener('change', pickOwn);

    views.forEach(function (v) {
      v.addEventListener('click', function () {
        views.forEach(function (o) { var on = o === v; o.classList.toggle('is-on', on); o.setAttribute('aria-pressed', String(on)); });
        big.forEach(function (s) { s.classList.toggle('is-on', s.dataset.scene === v.dataset.view); });
      });
    });

    if (!reduced()) {
      var shirt = big[0], tick = false;
      var cam = function () {
        tick = false;
        var r = stage.getBoundingClientRect(), vh = window.innerHeight;
        if (r.bottom < 0 || r.top > vh) return;
        var t = clamp((vh - r.top) / (vh * 0.9), 0, 1);   // 1, gdy scena jest już prawie cała na ekranie
        t = 1 - Math.pow(1 - t, 2);
        if (Math.abs(t - push) > 0.001) { push = t; frame(shirt); }
      };
      window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(cam); } }, { passive: true });
      cam();
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        stage.addEventListener('pointermove', function (e) {
          var r = stage.getBoundingClientRect();
          stage.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
          stage.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
        });
        stage.addEventListener('pointerleave', function () { stage.style.setProperty('--mx', 0); stage.style.setProperty('--my', 0); });
      }
    }

    name();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(name);
  })();
})();
