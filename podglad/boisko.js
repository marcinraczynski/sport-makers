/* Boisko: piłkę można przeciągnąć w lewo/prawo, kliknąć połowę albo użyć strzałek. */
(function () {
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
})();
