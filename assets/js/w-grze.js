/* =========================================================
   Sport Makers – w-grze.js
   „Zobacz swoją markę w grze”: nazwa lub logo gościa wtopione w prawdziwe zdjęcia.
   Każda scena to zdjęcie (gra-*.webp) i mapa (gra-*-mapa.webp):
     R – gdzie wchodzi nadruk (z wycięciem ludzi i sprzętu), G – co przyjmuje kolor marki, B – światło i fałdy.
     Koszulka: nadruk trzyma się maski G, a R mówi, jak bardzo fałda go ugina.
   Pliki buduje tools/build-w-grze.py. Bez WebGL2 zostaje zwykłe zdjęcie.
   ========================================================= */
(function () {
  'use strict';
  var root = document.querySelector('[data-play]');
  if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var all = function (s) { return [].slice.call(root.querySelectorAll(s)); };
  var stage = $('[data-play-stage]'), canvas = $('[data-play-canvas]');
  var input = $('[data-play-name]'), own = $('[data-play-own]'), file = $('[data-play-logo]');
  var radios = all('input[name="play-color"]'), tabs = all('[data-view]'), moments = all('.moment');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var DUR = 7;                       // sekundy na jeden moment
  var brand = '#1F5DFF', on = '#FFFFFF', logo = null;   // logo: {full, mono, light}
  var cur = 0, prev = -1, mixT = 1, t = 0, clock = 0, flash = 0, paused = calm.matches, dirty = true;

  /* ---------- sceny; rogi pól w ułamkach zdjęcia: lewy górny, prawy górny, prawy dolny, lewy dolny ---------- */
  var W = 2000, H = 1064;
  function q(p) { return p.map(function (v, i) { return v / (i % 2 ? H : W); }); }
  var ATLAS = 2048;
  var scenes = [
    { src: 'konferencja', fx: 0.62, fy: 0.25, mfx: 0.66, kind: 0,
      quads: [{ c: q([724, -57, 1960, -121, 1960, 680, 724, 618]), r: [0, 0, 2048, 1152], lod: .35, gain: 1 }] },
    { src: 'koszulka', fx: 0.55, fy: 0.2, mfx: 0.55, kind: 1,
      quads: [{ c: q([778, 262, 1372, 214, 1384, 372, 790, 408]), r: [0, 0, 2048, 512], lod: 0, gain: 1 }] },
    { src: 'mecz', fx: 0.5, fy: 0.42, mfx: 0.5, kind: 2,
      quads: [
        { c: q([0, 529, 2000, 483, 2000, 542, 0, 599]), r: [0, 0, 2048, 150], lod: .6, gain: 1.05, run: 2.2 },
        { c: q([0, 601, 2000, 544, 2000, 588, 0, 656]), r: [0, 400, 2048, 130], lod: .6, gain: .86, run: 2.6 },
        { c: q([800, 186, 1066, 182, 1068, 262, 797, 267]), r: [0, 600, 640, 190], lod: .1, gain: .95 }] },
    { src: 'transmisja', fx: 0.6, fy: 0.25, mfx: 0.7, kind: 3,
      quads: [{ c: q([1238, 149, 1596, 152, 1608, 382, 1250, 371]), r: [0, 0, 960, 616], lod: 0, gain: 1.05 }] }
  ];

  /* ---------- nadruki rysowane na zwykłym canvasie ---------- */
  function label() { return input.value.trim() || 'Twoja marka'; }
  function mark(g, x, y, w, h, color, original) {   // logo albo nazwa, wpisane w prostokąt
    if (logo) {
      var im = original ? logo.full : logo.mono, k = Math.min(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k;
      if (original) { g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); return iw; }
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw)); c.height = Math.max(1, Math.round(ih));
      var d = c.getContext('2d'); d.drawImage(im, 0, 0, c.width, c.height);
      d.globalCompositeOperation = 'source-in'; d.fillStyle = color; d.fillRect(0, 0, c.width, c.height);
      g.drawImage(c, x + (w - iw) / 2, y + (h - ih) / 2); return iw;
    }
    var s = h * 0.98, txt = label();
    if ('letterSpacing' in g) g.letterSpacing = '-0.035em';
    g.font = '800 ' + s + 'px Inter, sans-serif';
    var tw = g.measureText(txt).width;
    if (tw > w) { s *= w / tw; g.font = '800 ' + s + 'px Inter, sans-serif'; tw = w; }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(txt, x + w / 2, y + h / 2 + s * 0.36);
    return tw;
  }
  function small(g, txt, x, y, s, color, align) {
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.font = '600 ' + s + 'px Inter, sans-serif'; g.fillStyle = color; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y);
  }
  var draw = [
    function (g) {                                 // ścianka: na zmianę kolorowa plakietka i samo logo
      g.fillStyle = '#10131F'; g.fillRect(0, 0, 2048, 1200);
      var cw = 2048 / 5, ch = 1152 / 6;
      for (var r = 0; r < 7; r++) for (var k = -1; k < 6; k++) {
        var x = k * cw + (r % 2 ? cw / 2 : 0), y = r * ch;
        if ((k + r + 10) % 2) {
          g.fillStyle = brand; g.fillRect(x + 34, y + 34, cw - 68, ch - 68);
          mark(g, x + 66, y + 62, cw - 132, ch - 124, on);
        } else mark(g, x + 40, y + 50, cw - 80, ch - 100, '#FFFFFF');
      }
    },
    function (g) { mark(g, 60, 70, 1928, 372, on); },
    function (g) {
      function strip(y, h, bg, fg, orig, sub) {
        g.fillStyle = bg; g.fillRect(0, y - 20, 2048, h + 40);
        var pic = document.createElement('canvas'); pic.width = 1400; pic.height = h;
        var w = Math.min(1240, mark(pic.getContext('2d'), 80, h * 0.17, 1240, h * 0.66, fg, orig));
        var n = Math.max(1, Math.min(6, Math.floor(2048 / (w + 170)))), slot = 2048 / n;
        for (var i = 0; i < n; i++) g.drawImage(pic, i * slot + slot / 2 - 700, y);
      }
      strip(0, 150, brand, on);
      strip(200, 150, '#F4F6FA', on === '#FFFFFF' ? brand : '#0B1026', true);
      strip(400, 130, '#0D1122', '#FFFFFF');
      g.fillStyle = '#0B0C10'; g.fillRect(0, 580, 660, 230);
      mark(g, 40, 640, 560, 110, '#FFFFFF');
    },
    function (g) { monitor(g); }
  ];
  var feed = null;
  function monitor(g) {                            // podgląd w kamerze: transmisja z grafiką partnera
    var w = 960, h = 616, z = 1.04 + 0.03 * Math.sin(t * 0.35);
    g.fillStyle = '#0B1026'; g.fillRect(0, 0, w + 20, h + 20);
    if (feed) g.drawImage(feed, -(z - 1) * w * .5 - 8 * Math.sin(t * .5), -(z - 1) * h * .5, w * z + 16, h * z);
    var s = Math.floor(clock) % 60, m = 67 + Math.floor(clock / 60);
    g.fillStyle = 'rgba(8,11,26,.82)'; g.fillRect(44, 40, 176, 52); small(g, m + ':' + (s < 10 ? '0' : '') + s, 132, 67, 30, '#FFFFFF');
    g.fillStyle = '#E0162B'; g.fillRect(w - 176, 40, 132, 52); small(g, 'NA ŻYWO', w - 110, 67, 25, '#FFFFFF');
    var e = calm.matches ? 1 : Math.min(1, Math.max(0, (t - .5) / .7)); e = 1 - Math.pow(1 - e, 4);
    g.save(); g.beginPath(); g.rect(44, 390, (w - 88) * e, 182); g.clip();
    g.fillStyle = 'rgba(8,11,26,.86)'; g.fillRect(44, 390, w - 88, 48); small(g, 'Partner główny transmisji', 72, 415, 27, '#FFFFFF', 'left');
    g.fillStyle = brand; g.fillRect(44, 438, w - 88, 134); mark(g, 84, 460, w - 168, 90, on);
    g.restore();
  }

  /* ---------- WebGL ---------- */
  var gl = null, prog, U = {}, ready = false;
  var VS = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}';
  var FS = '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;' +
    'uniform sampler2D P,M,B;uniform vec4 cam;uniform vec3 col;uniform mat3 Q[3];uniform vec4 R[3];uniform vec4 K[3];' +
    'uniform int n,kind;uniform float t,fl,al,wipe;uniform vec2 res,fp;' +
    'float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'void main(){vec2 s=vec2(v.x,1.-v.y);vec2 p=cam.xy+s*cam.zw;' +
    'vec3 c=texture(P,p).rgb;vec4 m=texture(M,p);float sh=m.b*2.;' +
    'vec3 rc=sh<1.?col*mix(sh,1.,.04):mix(col,vec3(1),min((sh-1.)*(kind==1?.42:.55),.75));' +
    'c=mix(c,rc,m.g);' +
    'for(int i=0;i<n;i++){vec3 h=Q[i]*vec3(p,1);vec2 u=h.xy/h.z;' +
    'if(kind==1){u.y+=(m.r-.5)*.1;u.y+=.05*pow(abs(u.x-.5)*2.,2.);u.x=.5+asin(clamp((u.x-.5)*1.72,-1.,1.))/1.99;}' +
    'vec2 fw=fwidth(u)*R[i].zw;if(K[i].z>0.)fw.x*=K[i].z;float ld=max(0.,log2(max(fw.x,fw.y))-.45)+K[i].x;' +
    'if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;vec4 r=R[i],k=K[i];float x=u.x,y=r.y;' +
    'if(k.z>0.){x=fract(u.x*k.z+t*(i==0?.035:-.012));if(i==0&&u.x<wipe)y+=200.;}' +
    'vec4 b=textureLod(B,vec2(r.x+x*r.z,y+u.y*r.w)/2048.,ld);' +
    'float lit=kind==1?clamp(sh*.62+.34,0.,1.08):sh;' +
    'if(kind==2&&i==0)lit*=.97+.03*step(.5,fract(u.y*17.));' +
    'float a=kind==1?m.g*.94:m.r;c=c*(1.-b.a*a)+b.rgb*lit*k.y*a;' +
    'if(kind==3){float gls=smoothstep(.62,.0,u.x+u.y*.7);c+=m.r*gls*.07;}}' +
    'if(kind==2){vec3 h=Q[1]*vec3(p,1);float d=h.y/h.z-1.;c+=col*.13*exp(-d*1.1)*step(0.,d)*(1.-m.g)*smoothstep(.05,.14,c.g-c.r)*(1.-smoothstep(.5,.62,c.g));}' +
    'float f=fl*(.35+.65*exp(-3.*distance(s,fp)));c=1.-(1.-c)*(1.-f*vec3(.95,.98,1));' +
    'c+=(rnd(floor(v*res*.75)+fract(t)*91.)-.5)*.02;' +
    'o=vec4(c,1)*al;}';

  function solve(c) {   // macierz: punkt na zdjęciu -> położenie w polu nadruku (0–1)
    var A = [], uv = [0, 0, 1, 0, 1, 1, 0, 1], i, j, k;
    for (i = 0; i < 4; i++) {
      var x = c[i * 2], y = c[i * 2 + 1], u = uv[i * 2], v = uv[i * 2 + 1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (i = 0; i < 8; i++) {
      var b = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[b][i])) b = j;
      var s = A[i]; A[i] = A[b]; A[b] = s;
      for (j = 0; j < 8; j++) if (j !== i) { var f = A[j][i] / A[i][i]; for (k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
    }
    var r = A.map(function (row, n) { return row[8] / row[n]; });
    return [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], 1];
  }
  function tex(unit, src, mip) {
    var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); }
    return x;
  }
  function image(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.decoding = 'async'; i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
  }
  function start() {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    prog = gl.createProgram();
    try { gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); } catch (e) { console.warn(e.message); gl = null; return; }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'a')); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    ['P', 'M', 'B', 'cam', 'col', 'Q', 'R', 'K', 'n', 'kind', 't', 'fl', 'al', 'wipe', 'res', 'fp'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.P, 0); gl.uniform1i(U.M, 1); gl.uniform1i(U.B, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; stage.classList.remove('is-live'); });

    image('assets/img/gra-antena.webp').then(function (i) { feed = i; dirty = true; }, function () {});
    scenes.forEach(function (s, i) {
      var go = i === 0 ? Promise.resolve() : scenes[0].wait;   // najpierw pierwsza scena
      s.wait = go.then(function () { return Promise.all([image('assets/img/gra-' + s.src + '.webp'), image('assets/img/gra-' + s.src + '-mapa.webp')]); }).then(function (im) {
        s.P = tex(0, im[0], true); s.M = tex(1, im[1], true);
        s.B = tex(2, null, true); s.cv = document.createElement('canvas'); s.cv.width = s.cv.height = ATLAS;
        s.quads.forEach(function (k) { k.m = solve(k.c); });
        s.ok = true; dirty = true;
        if (i === 0) { ready = true; paint(s); stage.classList.add('is-live'); flash = calm.matches ? 0 : .8; }
      }, function () {});
    });
  }
  function paint(s) {   // przerysuj nadruk sceny i wyślij do karty graficznej
    var g = s.cv.getContext('2d');
    g.clearRect(0, 0, ATLAS, ATLAS); draw[s.kind](g);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    s.fresh = true; s.at = clock;
  }
  function render(s, alpha, time) {
    if (!s.ok) return;
    if (!s.fresh || (s.kind === 3 && !calm.matches && clock - s.at > .12)) paint(s);
    var w = canvas.width, h = canvas.height, narrow = stage.clientWidth < 1000;
    var push = calm.matches ? 1.03 : 1.02 + .055 * (1 - Math.exp(-time / 7));
    var a = (w / h) / (W / H), vw = a > 1 ? 1 : a, vh = a > 1 ? 1 / a : 1;
    vw /= push; vh /= push;
    var dx = calm.matches ? 0 : Math.sin(time * .43) * .0022, dy = calm.matches ? 0 : Math.sin(time * .61 + 1) * .0026;
    var fx = narrow ? s.mfx : s.fx;
    if (narrow && s.kind === 2) { var pan = calm.matches ? 1 : Math.min(1, Math.max(0, (time - 1.4) / 3.6)); fx = .46 + .35 * pan * pan * (3 - 2 * pan); }   // telefon: od tablicy zmian do band
    var x = Math.min(1 - vw, Math.max(0, fx - vw / 2 + dx)), y = Math.min(1 - vh, Math.max(0, (1 - vh) * s.fy * (a > 1 ? 1.6 : 1) + dy + (push - 1) * .1));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.P); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.M); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    var c = parseInt(brand.slice(1), 16);
    gl.uniform4f(U.cam, x, y, vw, vh); gl.uniform3f(U.col, (c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
    var Q = [], R = [], K = [];
    s.quads.forEach(function (k) { Q = Q.concat(k.m); R = R.concat(k.r); K = K.concat([k.lod, k.gain, k.run || 0, 0]); });
    while (Q.length < 27) Q.push(0); while (R.length < 12) { R.push(0); K.push(0); }
    gl.uniformMatrix3fv(U.Q, false, Q); gl.uniform4fv(U.R, R); gl.uniform4fv(U.K, K);
    gl.uniform1i(U.n, s.quads.length); gl.uniform1i(U.kind, s.kind); gl.uniform1f(U.t, calm.matches ? 0 : time); gl.uniform1f(U.al, alpha);
    var ph = time % 9;   // banda LED: kolor marki, potem przejście na białe tło i z powrotem
    gl.uniform1f(U.wipe, calm.matches ? 0 : ph < 2.6 ? 0 : ph < 3.3 ? (ph - 2.6) / .7 : ph < 6.6 ? 1 : ph < 7.3 ? 1 - (ph - 6.6) / .7 : 0);
    gl.uniform1f(U.fl, flash); gl.uniform2f(U.fp, fpx, fpy); gl.uniform2f(U.res, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- przebieg ---------- */
  var fpx = .2, fpy = .5, shots = [], old = 0, seen = false, raf = 0, prevT = 0;
  function pop(n) {   // błyski aparatów, tylko na konferencji i najwyżej trzy na sekundę
    if (calm.matches || cur !== 0) return;
    shots = []; for (var i = 0; i < n; i++) shots.push(t + .15 + i * .42 + Math.random() * .1);
  }
  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 1.75), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (w > 2400) { h = Math.round(h * 2400 / w); w = 2400; }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
  }
  function show(i, by) {
    if (i === cur && by) { t = 0; pop(2); return; }
    prev = cur; prevT = t; cur = i; t = 0; mixT = calm.matches ? 1 : 0; dirty = true;
    tabs.forEach(function (b, k) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', String(k === i)); b.style.setProperty('--t', k === i && paused ? 1 : 0); });
    moments.forEach(function (m, k) { m.classList.toggle('is-on', k === i); });
    pop(3);
  }
  function hold(v) {
    paused = v; root.classList.toggle('is-paused', v);
    $('[data-play-pause]').setAttribute('aria-label', v ? 'Wznów pokaz' : 'Zatrzymaj pokaz');
    tabs[cur].style.setProperty('--t', v ? 1 : 0); if (!v) held = t;
  }
  var held = 0;
  function tick(now) {
    raf = 0; if (!seen || document.hidden) return;
    raf = requestAnimationFrame(tick);
    if (now - old < 30) return;                       // ok. 30 klatek na sekundę wystarcza
    var dt = Math.min(.1, (now - old) / 1000); old = now;
    if (!calm.matches) { t += dt; clock += dt; prevT += dt; }
    if (!paused && ready) {
      var k = (t - held) / DUR;
      tabs[cur].style.setProperty('--t', Math.min(1, k).toFixed(3));
      if (k >= 1) { held = 0; show((cur + 1) % scenes.length); }
    }
    if (!ready) return;
    if (calm.matches && !dirty) return;
    size(); gl.viewport(0, 0, canvas.width, canvas.height);
    if (shots.length && t > shots[0]) { shots.shift(); flash = .5 + Math.random() * .2; fpx = Math.random() * .4; fpy = .3 + Math.random() * .5; }
    flash = flash > .01 ? flash * Math.pow(.0018, dt) : 0;
    mixT = Math.min(1, mixT + dt / .8);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (mixT < 1 && prev >= 0) render(scenes[prev], 1, prevT);
    var next = scenes[cur].ok ? scenes[cur] : scenes[0];
    render(next, mixT * mixT * (3 - 2 * mixT), t);
    dirty = false;
  }
  function wake() { if (!raf && seen && !document.hidden) { old = performance.now(); raf = requestAnimationFrame(tick); } }

  /* ---------- sterowanie ---------- */
  function refresh(quick) {
    scenes.forEach(function (s) { s.fresh = false; }); dirty = true;
    var txt = label(); all('[data-play-label]').forEach(function (e) { e.textContent = txt; });
    if (!quick) pop(2);
  }
  function setColor(c) {
    var n = parseInt(c.slice(1), 16), l = .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255);
    brand = c; on = l > 165 ? '#0B1026' : '#FFFFFF';
    root.style.setProperty('--brand', c); refresh(true);
  }
  function setOwn(c) { own.value = c; radios.forEach(function (r) { r.checked = false; }); own.parentNode.classList.add('is-on'); setColor(c); }
  function touch() { held = t; }                      // każda zmiana daje scenie pełny czas
  var org = document.getElementById('f-org'), orgAuto = '', later = 0;
  input.addEventListener('input', function () {
    if (org && org.value === orgAuto) { orgAuto = input.value.trim(); org.value = orgAuto; }   // nazwa trafia do formularza
    refresh(true); touch(); clearTimeout(later); later = setTimeout(function () { pop(3); }, 500);
  });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
  radios.forEach(function (r) { r.addEventListener('change', function () { if (r.checked) { own.parentNode.classList.remove('is-on'); setColor(r.value); touch(); } }); });
  ['input', 'change'].forEach(function (ev) { own.addEventListener(ev, function () { setOwn(own.value); touch(); }); });
  tabs.forEach(function (b, i) { b.addEventListener('click', function () { show(i, true); hold(true); }); });
  $('[data-play-pause]').addEventListener('click', function () { hold(!paused); });

  file.addEventListener('change', function () {
    var f = file.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { image(rd.result).then(useLogo, function () { $('[data-play-logo-text]').textContent = 'Inny plik'; }); };
    rd.readAsDataURL(f);
  });
  function useLogo(im) {
    var iw = im.naturalWidth || 800, ih = im.naturalHeight || 400, k = 1000 / Math.max(iw, ih);
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
    var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
    var d = g.getImageData(0, 0, c.width, c.height), p = d.data, w = c.width, h = c.height, i, x, y;
    var solid = p[3] > 250 && p[(w - 1) * 4 + 3] > 250 && p[(w * h - 1) * 4 + 3] > 250, r = p[0], gr = p[1], b = p[2];
    var hue = {}, best = null, x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (i = 0, y = 0; y < h; y++) for (x = 0; x < w; x++, i += 4) {
      if (solid) p[i + 3] = Math.min(255, Math.max(0, (Math.abs(p[i] - r) + Math.abs(p[i + 1] - gr) + Math.abs(p[i + 2] - b) - 18) * 3));   // zdejmij jednolite tło
      if (p[i + 3] < 40) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      var mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]);
      if (p[i + 3] > 200 && mx - mn > 60) { var key = (p[i] >> 5) + '-' + (p[i + 1] >> 5) + '-' + (p[i + 2] >> 5), a = hue[key] || (hue[key] = [0, 0, 0, 0]); a[0]++; a[1] += p[i]; a[2] += p[i + 1]; a[3] += p[i + 2]; if (!best || a[0] > best[0]) best = a; }
    }
    if (x1 <= x0 || y1 <= y0) return;
    g.putImageData(d, 0, 0);
    function cut(src) { var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(src, -x0, -y0); return o; }
    logo = { full: cut(c), mono: cut(c) };
    $('[data-play-logo-text]').textContent = 'Zmień logo';
    if (best && best[0] > 200) setOwn('#' + [1, 2, 3].map(function (n) { return ('0' + Math.round(best[n] / best[0]).toString(16)).slice(-2); }).join(''));
    refresh(); touch();
  }

  if (paused) hold(true);
  setColor(brand);
  if (document.fonts && document.fonts.load) document.fonts.load('800 80px Inter', 'Aą').then(function () { refresh(true); });
  if (!('IntersectionObserver' in window)) { seen = true; start(); wake(); return; }
  var near = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { near.disconnect(); start(); } }, { rootMargin: '900px 0px' });
  near.observe(stage);
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) { wake(); if (ready && t < 1) pop(3); } }, { threshold: .15 }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('resize', function () { dirty = true; });
})();
