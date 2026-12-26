/* =========================================================
   Sport Makers – w-grze.js
   „Zobacz swoją markę w grze”: nazwa lub logo gościa wtopione w siedem scen jednej współpracy: biznes, sport i event.
   Każda scena to zdjęcie (gra-*.webp) i mapa (gra-*-mapa.webp):
     R – gdzie wchodzi nadruk (bez ludzi i sprzętu), G – głębia (pierwszy plan jasny), B – światło na nadruku.
   Pliki buduje tools/build-w-grze.py. Bez WebGL2 zostaje zwykłe zdjęcie.
   ========================================================= */
(function () {
  'use strict';
  var root = document.querySelector('[data-play]');
  if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var all = function (s) { return [].slice.call(root.querySelectorAll(s)); };
  var stage = $('[data-play-stage]'), canvas = $('[data-play-canvas]');
  var input = $('[data-play-name]'), file = $('[data-play-logo]');
  var tabs = all('[data-view]'), moments = all('.moment');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var DUR = 6.5;                     // sekundy na jedną scenę
  var INK = '#0B1026', logo = null;  // logo: {full, mono}
  var cur = 0, prev = -1, mixT = 1, t = 0, clock = 0, flash = 0, paused = calm.matches, dirty = true;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  /* ---------- sceny ----------
     fx, fy – środek kadru, mx, my – na wąskim ekranie; q – rogi pola na zdjęciu 2400 px (lewy górny, prawy górny, prawy dolny, lewy dolny);
     mq – inne rogi na telefonie; r – wycinek arkusza nadruków; m – sposób: 0 farba, 1 druk na jasnym, 2 ekran;
     lod – nieostrość, gain – jasność, run – ile razy powtórzyć w ruchu, v – prędkość, a – krycie, blur – rozmycie ruchu, grow – nadruk pojawia się od lewej */
  var ATLAS = 2048;
  var scenes = [
    { src: 'sala', h: 1600, par: .22, fx: .5, fy: .37, mx: .5, my: .37, zoom: 1.1, mz: 1.35, quads: [
      { q: [742, 352, 1640, 352, 1640, 694, 742, 694], r: [0, 0, 2048, 780], m: 2, gain: 1.08 },
      { q: [742, 1130, 1640, 1130, 1640, 770, 742, 770], r: [0, 0, 2048, 780], m: 0, a: .42, lod: 5, gain: .9 }] },
    { src: 'mecz', h: 1276, fx: .5, fy: .3, mx: .5, my: .4, flash: 1, pan: [.46, .81], quads: [
      { q: [0, 635, 2400, 580, 2400, 650, 0, 719], r: [0, 0, 2048, 150], m: 0, lod: .6, gain: 1, run: 2.2, v: .035 },
      { q: [0, 721, 2400, 653, 2400, 706, 0, 787], r: [0, 200, 2048, 130], m: 0, lod: .6, gain: .86, run: 2.6, v: -.012 },
      { q: [960, 223, 1279, 218, 1282, 314, 956, 320], r: [0, 400, 640, 190], m: 0, lod: .1, gain: .95 }] },
    { src: 'tenis', h: 1600, fx: .5, fy: .34, mx: .47, my: .5, quads: [
      { q: [230, 130, 2170, 130, 2170, 610, 230, 610], mq: [590, 240, 1690, 240, 1690, 590, 590, 590], r: [0, 0, 2048, 507], m: 0, gain: .97, lod: .25, grow: 1 }] },
    { src: 'zagle', h: 1500, fx: .44, fy: .56, mx: .41, my: .5, sway: 1, quads: [
      { q: [655, 700, 1040, 672, 1034, 800, 640, 822], r: [0, 0, 1024, 330], m: 1, a: .9, cloth: 1 },
      { q: [470, 1003, 1290, 1096, 1290, 1172, 484, 1148], r: [0, 400, 2048, 330], m: 1, a: .92, grow: 1 }] },
    { src: 'taras', h: 1601, fx: .46, fy: .62, mx: .43, my: .64, zoom: 1.1, mz: 1.3, quads: [
      { q: [672, 735, 1366, 758, 1366, 960, 672, 965], r: [0, 0, 2048, 600], m: 1, a: .9, lod: .3, grow: 1 }] },
    { src: 'motor', h: 1600, fx: .5, fy: .55, mx: .47, my: .56, shake: 1, quads: [
      { q: [930, 852, 1500, 822, 1512, 926, 926, 926], r: [0, 0, 1536, 270], m: 1, a: .93, grow: 1 },
      { q: [850, 1186, 1235, 1168, 1182, 1278, 800, 1290], r: [0, 0, 1536, 270], m: 1, a: .9 },
      { q: [0, 656, 2400, 656, 2400, 748, 0, 748], r: [0, 400, 2048, 110], m: 1, a: .62, lod: 1, run: 1.6, v: .3, blur: 1 }] },
    { src: 'gala', h: 1800, fx: .52, fy: .69, zoom: 1.02, mx: .525, my: .5, flash: 1, quads: [
      { q: [997, 1055, 1519, 1055, 1519, 1368, 997, 1368], r: [0, 0, 1100, 660], m: 2, gain: 1.1 },
      { q: [1121, 243, 1559, 243, 1559, 511, 1121, 511], r: [0, 0, 1100, 660], m: 2, gain: 1.05 },
      { q: [322, 1039, 703, 1039, 703, 1352, 322, 1352], r: [1200, 0, 800, 660], m: 2, gain: .84 },
      { q: [1811, 1047, 2192, 1047, 2192, 1360, 1811, 1360], r: [1200, 0, 800, 660], m: 2, gain: .84 }] }
  ];

  /* ---------- nadruki rysowane na zwykłym canvasie ---------- */
  function label() { return input.value.trim() || 'Twoja marka'; }
  function mark(g, x, y, w, h, color, original, stretch) {   // logo albo nazwa, wpisane w prostokąt
    if (logo) {
      var im = original ? logo.full : logo.mono, k = Math.min(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k;
      if (stretch) ih = Math.min(h, ih * stretch);
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw)); c.height = Math.max(1, Math.round(ih));
      var d = c.getContext('2d'); d.drawImage(im, 0, 0, c.width, c.height);
      if (!original) { d.globalCompositeOperation = 'source-in'; d.fillStyle = color; d.fillRect(0, 0, c.width, c.height); }
      g.drawImage(c, x + (w - iw) / 2, y + (h - ih) / 2); return iw;
    }
    var s = h * 1.02, txt = label();
    if ('letterSpacing' in g) g.letterSpacing = '-0.035em';
    g.font = '800 ' + s + 'px Inter, sans-serif';
    var tw = g.measureText(txt).width;
    if (tw > w) { s *= w / tw; g.font = '800 ' + s + 'px Inter, sans-serif'; tw = w; }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.save(); g.translate(x + w / 2, y + h / 2); if (stretch) g.scale(1, Math.min(stretch, h / (s * 1.02))); g.fillText(txt, 0, s * 0.36); g.restore();
    return tw;
  }
  function strip(g, y, h, bg, color, orig, most) {   // powtórzenia na bandzie
    if (bg) { g.fillStyle = bg; g.fillRect(0, y - 20, 2048, h + 40); }
    var pic = document.createElement('canvas'); pic.width = 1400; pic.height = h;
    var w = Math.min(1240, mark(pic.getContext('2d'), 80, h * 0.17, 1240, h * 0.66, color, orig));
    var n = Math.max(1, Math.min(most || 6, Math.floor(2048 / (w + 170)))), slot = 2048 / n;
    for (var i = 0; i < n; i++) g.drawImage(pic, i * slot + slot / 2 - 700, y);
  }
  function panel(g, x, y, w, h) {   // tło ekranu: jasne pod wgrane logo, inaczej niebieski gradient
    if (logo) g.fillStyle = '#F2F5FB';
    else { var b = g.createLinearGradient(x, y + h, x + w, y); b.addColorStop(0, '#1238E6'); b.addColorStop(.6, '#1F6BFF'); b.addColorStop(1, '#19B4FF'); g.fillStyle = b; }
    g.fillRect(x, y, w, h);
  }
  var draw = {
    sala: function (g) {
      panel(g, 0, 0, 2048, 780); mark(g, 330, 190, 1388, 290, '#FFFFFF', true);
      g.fillStyle = logo ? INK : '#FFFFFF'; g.globalAlpha = .82; g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = '0em';
      g.font = '500 62px Inter, sans-serif'; g.fillText('Plan współpracy na sezon', 1024, 610); g.globalAlpha = 1;
    },
    mecz: function (g) {
      strip(g, 0, 150, '#F1F4FA', INK, true); strip(g, 200, 130, '#0D1122', '#FFFFFF');
      g.fillStyle = '#0B0C10'; g.fillRect(0, 380, 660, 230); mark(g, 40, 440, 560, 110, '#FFFFFF');
    },
    tenis: function (g) { mark(g, 40, 30, 1968, 447, '#F6EEE6'); },
    zagle: function (g) { mark(g, 30, 30, 964, 270, INK, true); mark(g, 40, 440, 1968, 250, INK, true); },
    motor: function (g) { mark(g, 30, 25, 1476, 220, INK, true); strip(g, 400, 110, null, INK, true, 4); },
    taras: function (g) { mark(g, 40, 40, 1968, 520, INK, true); },
    gala: function (g) {
      panel(g, 0, 0, 1120, 680); mark(g, 90, 150, 920, 360, '#FFFFFF', true);
      g.fillStyle = '#F2F5FB'; g.fillRect(1180, 0, 868, 680); mark(g, 1260, 170, 680, 320, INK, true);
    }
  };

  /* ---------- WebGL ---------- */
  var gl = null, prog, U = {}, ready = false;
  var VS = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}';
  var FS = '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;' +
    'uniform sampler2D P,M,B;uniform vec4 cam;uniform mat3 Q[4];uniform vec4 R[4],K[4],E[4];' +
    'uniform int n;uniform float t,fl,al,rot,asp;uniform vec2 res,fp,par;' +
    'float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'void main(){vec2 s=vec2(v.x,1.-v.y);vec2 q=(s-.5)*vec2(cam.z*asp,cam.w);float cr=cos(rot),sr=sin(rot);' +
    'q=mat2(cr,sr,-sr,cr)*q;vec2 p=cam.xy+cam.zw*.5+q/vec2(asp,1);' +
    'p-=par*(texture(M,p).g-.35);' +                                   // pierwszy plan przesuwa się mocniej niż tło
    'vec3 c=texture(P,p).rgb;vec4 m=texture(M,p);' +
    'for(int i=0;i<n;i++){vec3 h=Q[i]*vec3(p,1);vec2 u=h.xy/h.z;vec4 r=R[i],k=K[i],e=E[i];' +
    'if(e.w>0.)u.y+=sin(u.x*5.-t*2.1)*.022*u.x;' +                     // żagiel pracuje na wietrze
    'vec2 fw=fwidth(u)*r.zw;if(k.z>0.)fw.x*=k.z;float ld=max(0.,log2(max(fw.x,fw.y))-.45)+k.x;' +
    'if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;' +
    'float x=k.z>0.?fract(u.x*k.z+t*k.w):u.x;vec4 b=vec4(0);' +
    'if(e.z<0.){for(int j=0;j<9;j++)b+=textureLod(B,vec2(r.x+fract(x+(float(j)-4.)*.0026)*r.z,r.y+u.y*r.w)/2048.,ld)/9.;}' +
    'else b=textureLod(B,vec2(r.x+x*r.z,r.y+u.y*r.w)/2048.,ld);' +
    'float a=m.r*e.y;if(e.z>0.)a*=1.-smoothstep(e.z-.12,e.z,u.x);' +
    'if(e.x>1.5){float px=.94+.06*step(.35,fract(u.y*(i==0?46.:40.)));c=c*(1.-b.a*a)+b.rgb*k.y*px*a;}' +
    'else if(e.x>.5)c*=mix(vec3(1),b.rgb+1.-b.a,a);' +                 // druk: faktura podłoża zostaje
    'else c=c*(1.-b.a*a)+b.rgb*m.b*2.*k.y*a;}' +
    'float f=fl*(.3+.7*exp(-4.*distance(s,fp)));c=1.-(1.-c)*(1.-f*vec3(.95,.98,1));' +
    'c+=(rnd(floor(v*res*.75)+fract(t)*91.)-.5)*.022;' +
    'o=vec4(c,1)*al;}';

  function unit(p, h) { return p.map(function (v, i) { return v / (i % 2 ? h : 2400); }); }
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
    ['P', 'M', 'B', 'cam', 'Q', 'R', 'K', 'E', 'n', 't', 'fl', 'al', 'rot', 'asp', 'res', 'fp', 'par'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.P, 0); gl.uniform1i(U.M, 1); gl.uniform1i(U.B, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; stage.classList.remove('is-live'); });

    scenes.forEach(function (s, i) {
      var go = i === 0 ? Promise.resolve() : scenes[i - 1].wait;   // po kolei, żeby pierwsza scena była od razu
      s.wait = go.then(function () { return Promise.all([image('assets/img/gra-' + s.src + '.webp'), image('assets/img/gra-' + s.src + '-mapa.webp')]); }).then(function (im) {
        s.P = tex(0, im[0], true); s.M = tex(1, im[1], true);
        s.B = tex(2, null, true); s.cv = document.createElement('canvas'); s.cv.width = s.cv.height = ATLAS;
        s.quads.forEach(function (k) { k.wide = solve(unit(k.q, s.h)); k.slim = k.mq ? solve(unit(k.mq, s.h)) : k.wide; });
        s.ok = true; dirty = true;
        if (i === 0) { ready = true; paint(s); stage.classList.add('is-live');  }
      }).catch(function () {});   // brak zdjęcia: zostaje kadr startowy
    });
  }
  function paint(s) {   // przerysuj nadruk sceny i wyślij do karty graficznej
    var g = s.cv.getContext('2d');
    g.clearRect(0, 0, ATLAS, ATLAS); draw[s.src](g);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    s.fresh = true;
  }
  function render(s, alpha, time) {
    if (!s.ok) return;
    if (!s.fresh) paint(s);
    var w = canvas.width, h = canvas.height, slim = w / h < 1.25, still = calm.matches;
    var push = still ? 1.04 : 1.035 + .06 * (1 - Math.exp(-time / 6)); push *= (slim && s.mz) || s.zoom || 1;
    var ph = 2400 / s.h, a = (w / h) / ph, vw = (a > 1 ? 1 : a) / push, vh = (a > 1 ? 1 / a : 1) / push;
    var fx = slim ? s.mx : s.fx, fy = slim ? s.my : s.fy, jx = 0, jy = 0;
    if (slim && s.pan) { var k = still ? 1 : Math.min(1, Math.max(0, (time - 1.2) / 3.4)); fx = s.pan[0] + (s.pan[1] - s.pan[0]) * k * k * (3 - 2 * k); }
    if (!still) {
      jx = Math.sin(time * .43) * .002; jy = Math.sin(time * .61 + 1) * .0024;
      if (s.shake) { jx += (Math.sin(time * 23) + Math.sin(time * 37.3)) * .00035 * s.shake; jy += (Math.sin(time * 29.7) + Math.sin(time * 41.1)) * .0006 * s.shake; }
      if (s.sway) jy += Math.sin(time * .9) * .006;
    }
    var x = Math.min(1 - vw - .004, Math.max(.004, fx - vw / 2 + jx)), y = Math.min(1 - vh - .004, Math.max(.004, fy - vh / 2 + jy));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.P); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.M); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    var Q = [], R = [], K = [], E = [], grow = still ? 1.2 : Math.max(.001, Math.min(1.2, (time - .35) / .95));
    grow = grow >= 1.2 ? 1.2 : 1.2 * (1 - Math.pow(1 - grow / 1.2, 2)); if (grow < .001) grow = .001;
    s.quads.forEach(function (k) {
      Q = Q.concat(slim ? k.slim : k.wide); R = R.concat(k.r); K = K.concat([k.lod || 0, k.gain || 1, k.run || 0, k.v || 0]);
      E = E.concat([k.m, k.a || 1, k.blur ? -1 : k.grow ? grow : 0, k.cloth || 0]);
    });
    while (Q.length < 36) Q.push(0); while (R.length < 16) { R.push(0); K.push(0); E.push(0); }
    gl.uniform4f(U.cam, x, y, vw, vh); gl.uniform1f(U.asp, ph); gl.uniform1f(U.rot, s.sway && !still ? Math.sin(time * .7) * .009 : 0);
    gl.uniform2f(U.par, (s.par || 1) * ptr.x * .007 + (still ? 0 : Math.sin(time * .5) * .0022), (s.par || 1) * ptr.y * .007);
    gl.uniformMatrix3fv(U.Q, false, Q); gl.uniform4fv(U.R, R); gl.uniform4fv(U.K, K); gl.uniform4fv(U.E, E);
    gl.uniform1i(U.n, s.quads.length); gl.uniform1f(U.t, still ? 0 : time); gl.uniform1f(U.al, alpha);
    gl.uniform1f(U.fl, s.flash ? flash : 0); gl.uniform2f(U.fp, fpx, fpy); gl.uniform2f(U.res, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- przebieg ---------- */
  var fpx = .2, fpy = .5, shots = [], old = 0, seen = false, raf = 0, prevT = 0;
  function pop(n) {   // błyski aparatów z trybun, najwyżej trzy na sekundę
    if (calm.matches || !scenes[cur].flash) return;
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
    if (by && tabs[i].parentNode.scrollWidth > tabs[i].parentNode.clientWidth) tabs[i].parentNode.scrollTo({ left: tabs[i].offsetLeft - 60, behavior: calm.matches ? 'auto' : 'smooth' });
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
    if (shots.length && t > shots[0]) { shots.shift(); flash = .2 + Math.random() * .12; fpx = Math.random(); fpy = .15 + Math.random() * .3; }
    ptr.x += (ptr.tx - ptr.x) * .08; ptr.y += (ptr.ty - ptr.y) * .08;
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
  function touch() { held = t; }                      // każda zmiana daje scenie pełny czas
  var org = document.getElementById('f-org'), orgAuto = '', later = 0;
  input.addEventListener('input', function () {
    if (org && org.value === orgAuto) { orgAuto = input.value.trim(); org.value = orgAuto; }   // nazwa trafia do formularza
    refresh(true); touch(); clearTimeout(later); later = setTimeout(function () { pop(3); }, 500);
  });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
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
    var x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (i = 0, y = 0; y < h; y++) for (x = 0; x < w; x++, i += 4) {
      if (solid) p[i + 3] = Math.min(255, Math.max(0, (Math.abs(p[i] - r) + Math.abs(p[i + 1] - gr) + Math.abs(p[i + 2] - b) - 18) * 3));   // zdejmij jednolite tło
      if (p[i + 3] < 40) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 <= x0 || y1 <= y0) return;
    g.putImageData(d, 0, 0);
    function cut(src) { var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(src, -x0, -y0); return o; }
    logo = { full: cut(c), mono: cut(c) };
    $('[data-play-logo-text]').textContent = 'Zmień logo';
    refresh(); touch();
  }

  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || calm.matches) return;
    var r = stage.getBoundingClientRect(); ptr.tx = ((e.clientX - r.left) / r.width - .5) * -2; ptr.ty = ((e.clientY - r.top) / r.height - .5) * -2;
  });
  stage.addEventListener('pointerleave', function () { ptr.tx = ptr.ty = 0; });

  if (paused) hold(true);
  refresh(true);
  if (document.fonts && document.fonts.load) document.fonts.load('800 80px Inter', 'Aą').then(function () { refresh(true); });
  if (!('IntersectionObserver' in window)) { seen = true; start(); wake(); return; }
  var near = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { near.disconnect(); start(); } }, { rootMargin: '900px 0px' });
  near.observe(stage);
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) { wake(); if (ready && t < 1) pop(3); } }, { threshold: .15 }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('resize', function () { dirty = true; });
})();
