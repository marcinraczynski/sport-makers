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
  var over = window.matchMedia('(min-width: 768px)');   // tekst leży na obrazie
  var DUR = 6.5;                     // sekundy na jedną scenę
  var INK = '#0B1026', logo = null;  // logo: {full, mono}
  var cur = 0, prev = -1, mixT = 1, t = 0, flash = 0, paused = calm.matches, dirty = true;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  /* ---------- sceny ----------
     fx, fy – środek kadru, mx, my – na wąskim ekranie (marka ma być w górnej części, na dole leży tekst);
     q – rogi pola na zdjęciu 2400 px (lewy górny, prawy górny, prawy dolny, lewy dolny); mq – inne rogi na telefonie;
     r – wycinek arkusza nadruków; m – sposób: 0 farba, 1 druk na jasnym, 2 ekran; lod – nieostrość, gain – jasność,
     run – ile razy powtórzyć w ruchu, v – prędkość, a – krycie, grow – nadruk pojawia się od lewej, flag – tkanina na wietrze,
     proj – rzutnik się rozgrzewa, slide – kolejne plansze billboardu.
     cam – wejście kamery: z zbliżenie, x, y przesunięcie, r obrót, d czas; foc – ostrość wędruje od tej głębi; air – efekty w powietrzu */
  var ATLAS = 2048, SPOT = 676;
  var scenes = [
    { src: 'loft', h: 1601, par: .3, fx: .5, fy: .36, mx: .5, my: .36, mz: 1.02, foc: 1, cam: { z: 1.75, x: 0, y: -.12, r: 0, d: 2.6 }, air: { dust: .8 }, quads: [
      { q: [721, 78, 1651, 63, 1664, 760, 729, 774], r: [0, 0, 2048, 1520], m: 1, proj: 1 }] },
    { src: 'mecz', h: 1276, fx: .5, fy: .5, mx: .5, my: .4, flash: 1, pan: [.46, .81], foc: 1, cam: { z: 1.32, x: -.12, y: .02, r: -.05, d: 2.2 }, air: { crowd: 1 }, quads: [
      { q: [0, 635, 2400, 580, 2400, 650, 0, 719], r: [0, 0, 2048, 150], m: 0, lod: .3, gain: 1, run: 2.2, v: .035 },
      { q: [0, 721, 2400, 653, 2400, 706, 0, 787], r: [0, 200, 2048, 130], m: 0, lod: .3, gain: .86, run: 2.6, v: -.012 },
      { q: [960, 223, 1279, 218, 1282, 314, 956, 320], r: [0, 400, 640, 190], m: 0, lod: .1, gain: .95 }] },
    { src: 'tenis', h: 1600, fx: .5, fy: .36, mx: .47, my: .44, cam: { z: 1.2, x: 0, y: .06, r: .34, d: 2.8 }, air: { dust: .5 }, quads: [
      { q: [230, 130, 2170, 130, 2170, 610, 230, 610], mq: [590, 240, 1690, 240, 1690, 590, 590, 590], r: [0, 0, 2048, 507], m: 0, gain: .97, lod: .25, grow: 1 }] },
    { src: 'golf', h: 1266, fx: .5, fy: .5, mx: .5, my: .4, pan: [.3, .74], par: .5, foc: 0, cam: { z: 1.5, x: -.2, y: -.06, r: 0, d: 3 }, air: { dust: .35, cloud: 1 }, quads: [
      { q: [1498, 20, 2290, 20, 2290, 680, 1498, 680], r: [0, 0, 2048, 1706], m: 0, flag: 1 }] },
    { src: 'taras', h: 1601, fx: .46, fy: .64, mx: .43, my: .62, zoom: 1.1, mz: 1.3, foc: 1, cam: { z: 1.45, x: 0, y: -.05, r: 0, d: 2.6 }, air: { dust: .4, lamp: 1 }, quads: [
      { q: [672, 735, 1366, 758, 1366, 960, 672, 965], r: [0, 0, 2048, 600], m: 1, a: .9, lod: .3, proj: 1 }] },
    { src: 'billboard', h: 1600, fx: .46, fy: .47, mx: .4, my: .42, par: .7, extra: ['motor', 'zagle'], cam: { z: 2.5, x: -.03, y: -.075, r: -.13, d: 3.2 }, air: { trail: 1 }, quads: [
      { q: [326, 191, 1682, 443, 1683, 954, 315, 772], r: [0, 0, 2048, SPOT], m: 0, gain: .97, slide: 0 },
      { q: [326, 191, 1682, 443, 1683, 954, 315, 772], r: [0, 0, 2048, SPOT], m: 0, gain: .97, slide: 1 }] },
    { src: 'gala', h: 1800, fx: .52, fy: .7, vmax: .66, mx: .525, my: .5, flash: 1, cam: { z: 1.6, x: 0, y: -.3, r: 0, d: 3.2 }, air: { beam: 1 }, quads: [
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
  function head(g, txt, x, y, s, color) {   // hasło w kroju nagłówków
    if ('letterSpacing' in g) g.letterSpacing = '0em';
    g.font = 'italic 800 ' + s + 'px "Barlow Condensed", Inter, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = color; g.fillText(txt.toUpperCase(), x, y);
  }
  function skew(g, q, fn) {   // rysuj w układzie pola 1000 x 1000 położonego na zdjęciu
    g.save(); g.transform((q[2] - q[0]) / 1000, (q[3] - q[1]) / 1000, (q[6] - q[0]) / 1000, (q[7] - q[1]) / 1000, q[0], q[1]);
    g.globalCompositeOperation = 'multiply'; fn(); g.restore();
  }
  function spot(g, i, im, cx, cy, k, prints) {   // plansza billboardu: ujęcie ze sportu z marką w środku akcji
    var y = i * 682; g.save(); g.beginPath(); g.rect(0, y - 3, 2048, SPOT + 6); g.clip();
    g.translate(1024 - cx * k, y + SPOT / 2 - cy * k); g.scale(k, k);
    g.drawImage(im, 0, 0, 2400, im.height * 2400 / im.width);
    prints.forEach(function (q) {
      var c = document.createElement('canvas'); c.width = 1200; c.height = Math.round(1200 * Math.abs(q[7] - q[1]) / (q[2] - q[0]));
      mark(c.getContext('2d'), 20, c.height * .1, 1160, c.height * .8, INK, true);
      skew(g, q, function () { g.globalAlpha = .92; g.drawImage(c, 0, 0, 1000, 1000); });
    });
    g.restore(); g.save(); g.beginPath(); g.rect(0, y - 3, 2048, SPOT + 6); g.clip();
    var s = g.createLinearGradient(0, 0, 1300, 0); s.addColorStop(0, '#0A1230'); s.addColorStop(.22, '#0A1230'); s.addColorStop(.55, 'rgba(10,18,48,.6)'); s.addColorStop(1, 'rgba(8,14,38,0)');
    g.fillStyle = s; g.fillRect(0, y - 3, 2048, SPOT + 6);
    head(g, 'Gramy', 96, y + 270, 220, '#FFFFFF'); head(g, 'razem', 96, y + 450, 220, '#FFFFFF');
    var p = document.createElement('canvas'); p.width = 760; p.height = 110; var w = mark(p.getContext('2d'), 0, 5, 700, 100, '#FFFFFF');
    g.drawImage(p, 100 - (700 - w) / 2, y + 515); g.restore();
  }
  var draw = {
    loft: function (g) {
      panel(g, -4, -4, 2056, 1530); mark(g, 324, 470, 1400, 330, '#FFFFFF', true);
      g.fillStyle = logo ? INK : '#FFFFFF'; g.globalAlpha = .9; g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = '0em';
      g.font = '500 74px Inter, sans-serif'; g.fillText('Plan współpracy na sezon', 1024, 985); g.globalAlpha = 1;
    },
    mecz: function (g) {
      strip(g, 0, 150, '#F1F4FA', INK, true); strip(g, 200, 130, '#0D1122', '#FFFFFF');
      g.fillStyle = '#0B0C10'; g.fillRect(0, 380, 660, 230); mark(g, 40, 440, 560, 110, '#FFFFFF');
    },
    tenis: function (g) { mark(g, 40, 30, 1968, 447, '#F6EEE6'); },
    golf: function (g) {   // cała flaga; wokół zostaje miejsce na falowanie
      panel(g, 0, 210, 1900, 1240); mark(g, 230, 560, 1440, 500, '#FFFFFF', true);
      g.fillStyle = 'rgba(0,10,50,.16)'; g.fillRect(0, 210, 60, 1240); g.fillRect(0, 210, 1900, 14); g.fillRect(0, 1436, 1900, 14); g.fillRect(1884, 210, 16, 1240);
    },
    billboard: function (g, s) {
      spot(g, 0, s.im[0], 1130, 1000, .92, [[930, 852, 1500, 822, 1512, 926, 926, 926], [850, 1186, 1235, 1168, 1182, 1278, 800, 1290]]);
      spot(g, 1, s.im[1], 760, 940, 1, [[655, 700, 1040, 672, 1034, 800, 640, 822], [470, 1003, 1290, 1096, 1290, 1172, 484, 1148]]);
      panel(g, 0, 1361, 2048, 690); mark(g, 300, 1361 + 170, 1448, 336, '#FFFFFF', true);
    },
    taras: function (g) { mark(g, 40, 40, 1968, 520, INK, true); },
    gala: function (g) {
      panel(g, 0, 0, 1120, 680); mark(g, 90, 150, 920, 360, '#FFFFFF', true);
      g.fillStyle = '#F2F5FB'; g.fillRect(1180, 0, 868, 680); mark(g, 1260, 170, 680, 320, INK, true);
    }
  };

  /* ---------- WebGL ---------- */
  var gl = null, prog, U = {}, ready = false;
  var VS = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}';
  var FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D P,M,B;uniform vec4 cam,air,air2;uniform mat3 Q[4];uniform vec4 R[4],K[4],E[4];
uniform int n,S;uniform float t,fl,al,rot,asp,zb,ev;uniform vec2 res,fp,par,foc;
float rnd(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
vec3 look(vec2 p){
  p-=par*(texture(M,p).g-.35);                                     // pierwszy plan przesuwa się mocniej niż tło
  vec4 m=texture(M,p);
  if(air.w>0.){vec2 g=floor(p*vec2(210,118));float r=rnd(g);       // trybuny żyją
    p+=vec2(sin(t*(1.5+3.*r)+r*40.),cos(t*(2.+4.*r)+r*70.))*vec2(.00042,.0009)*air.w*step(p.y,.43)*step(m.g,.3);}
  float bl=foc.y*smoothstep(0.,.75,abs(m.g-foc.x));vec3 c;
  if(foc.y>.01){c=vec3(0);float L=max(0.,bl*2.6);                  // ostrość wędruje w głąb kadru
    for(int i=0;i<10;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/10.);c+=textureLod(P,p+vec2(cos(a),sin(a)*asp)*r*bl*.0065,L).rgb*.1;}
    c=mix(texture(P,p).rgb,c,smoothstep(0.,.12,bl));}
  else c=texture(P,p).rgb;
  for(int i=0;i<n;i++){
    vec4 r=R[i],k=K[i],e=E[i];vec3 h=Q[i]*vec3(p,1);vec2 u=h.xy/h.z;float sh=1.;
    if(e.w>0.){                                                    // flaga: fala rośnie od drzewca, światło układa się w fałdy
      float g=.35+.65*u.x,w=u.x*8.5-t*3.6+u.y*1.3,w2=u.x*15.-t*5.3-u.y*2.;
      u.y+=(sin(w)*.034+sin(w2)*.011)*g*smoothstep(0.,.25,u.x)-.03*u.x*u.x;
      u.x*=1.+.03*sin(t*1.7+u.y*2.)*u.x;
      sh=1.+(cos(w)*.27+cos(w2)*.12)*g*smoothstep(-.05,.3,u.x)+.05*(ns(u*vec2(420.,340.))-.5);}
    vec2 fw=max(fwidth(u),vec2(1e-5));vec2 ed=clamp(u/fw+.5,0.,1.)*clamp((1.-u)/fw+.5,0.,1.);float cov=ed.x*ed.y;   // gładkie krawędzie pól
    if(cov<=0.)continue;
    u=clamp(u,0.,1.);float rep=k.z>0.?k.z:1.;vec2 tx=fw*vec2(rep,1)*r.zw;
    float ld=max(0.,log2(max(tx.x,tx.y))-.7)+k.x;vec4 b=vec4(0);
    for(int j=0;j<4;j++){vec2 d=(vec2(j==0||j==3?.125:-.125,j<2?.375:-.375)+vec2(j==1||j==2?-.25:.25,0.))*fw;
      vec2 w=u+d;float x=k.z>0.?fract(w.x*k.z+t*k.w):clamp(w.x,0.,1.);
      b+=textureLod(B,vec2(r.x+x*r.z,r.y+clamp(w.y,0.,1.)*r.w)/2048.,ld)*.25;}
    float li=m.b*2.;li=mix(1.,li,smoothstep(.03,.08,abs(li-1.)));   // drobny szum mapy nie ma wpływu na światło
    float a=m.r*e.y*cov;if(e.z>0.)a*=1.-smoothstep(e.z-.12,e.z,u.x);
    if(e.x>1.5){float px=.94+.06*step(.35,fract(u.y*(i==0?46.:40.)));c=c*(1.-b.a*a)+b.rgb*k.y*px*a;}
    else if(e.x>.5)c*=mix(vec3(1),b.rgb+1.-b.a,a);                 // druk: faktura podłoża zostaje
    else c=c*(1.-b.a*a)+b.rgb*li*k.y*sh*a;}
  vec2 w=vec2(p.x*asp,p.y);
  if(air.y>0.){                                                    // reflektory nad salą
    for(int i=0;i<5;i++){float f=float(i);vec2 d=w-vec2((.12+.19*f)*asp,.08);float an=atan(d.x,d.y)-sin(t*(.34+.07*f)+f*1.9)*.42;
      float bm=smoothstep(.075,0.,abs(an))*smoothstep(1.05,.1,length(d))*(.75+.25*ns(w*7.+t*.25));
      c+=(1.-c)*bm*air.y*.26*(1.-.55*m.g)*mix(vec3(.35,.6,1),vec3(.75,.92,1),fract(f*.4));}}
  if(air.z>0.){vec2 d=w-vec2(.975*asp,.703);float r=length(d),an=atan(d.y,-d.x)*46.,id=floor(an),q=rnd(vec2(id,3.));   // światła aut płyną
    float f=fract(log(r+.02)*.55+(q>.5?-1.:1.)*t*(.22+.3*q)+q*9.),pl=smoothstep(.0,.08,f)*exp(-5.*f)*sin(fract(an)*3.1416);
    c+=c*pl*2.6*air.z*smoothstep(.695,.75,p.y);}
  if(air2.x>0.){float hot=smoothstep(.62,.95,c.r)*smoothstep(.1,.4,c.r-c.b);c*=1.+air2.x*hot*(.34*ns(vec2(p.x*14.,t*3.5))-.12);}
  if(air2.y>0.)c*=1.-air2.y*.24*smoothstep(.62,.8,p.y)*smoothstep(.45,.75,ns(w*vec2(1.6,4.)+vec2(-t*.16,t*.02)));   // cienie chmur na trawie
  if(air.x>0.)for(int i=0;i<3;i++){float z=9.+float(i)*7.;vec2 g=w*z+vec2(t*(.1+.05*float(i)),t*.07+sin(t*.3+float(i))*.3)+float(i)*17.3,id=floor(g);   // pył w świetle
    vec2 at=vec2(rnd(id),rnd(id+7.1))*.7+.15;float s=.02+.035*rnd(id+3.3),d=length(fract(g)-at);
    c+=(1.-c)*air.x*.42*smoothstep(s,s*.2,d)*step(.55,rnd(id+9.7))*(.45+.55*sin(t*(.5+rnd(id+1.9))+rnd(id)*6.28))*vec3(1,.96,.88);}
  return c;}
void main(){
  vec2 s=vec2(v.x,1.-v.y),z0=(s-.5)*vec2(cam.z*asp,cam.w);float cr=cos(rot),sr=sin(rot);z0=mat2(cr,sr,-sr,cr)*z0;
  vec2 mid=cam.xy+cam.zw*.5;vec3 c=vec3(0);float jt=S>1?rnd(gl_FragCoord.xy*.013+fract(t)):0.;
  for(int i=0;i<S;i++){float k=S>1?1.-zb*(float(i)+jt)/float(S):1.;c+=look(clamp(mid+z0*k/vec2(asp,1),.001,.999));}
  c/=float(S);
  float f=fl*(.3+.7*exp(-4.*distance(s,fp)));c=1.-(1.-c)*(1.-f*vec3(.95,.98,1));
  c=1.-(1.-c)*(1.-ev*vec3(.62,.8,1.));
  c+=(rnd(v*res*.013+fract(t)*9.)-.5)*.02;
  o=vec4(c,1)*al;}`;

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
    ['P', 'M', 'B', 'cam', 'Q', 'R', 'K', 'E', 'n', 't', 'fl', 'al', 'rot', 'asp', 'res', 'fp', 'par', 'air', 'air2', 'S', 'zb', 'ev', 'foc'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.P, 0); gl.uniform1i(U.M, 1); gl.uniform1i(U.B, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; stage.classList.remove('is-live'); });

    scenes.forEach(function (s, i) {
      var go = i === 0 ? Promise.resolve() : scenes[i - 1].wait;   // po kolei, żeby pierwsza scena była od razu
      s.wait = go.then(function () { return Promise.all([s.src, s.src + '-mapa'].concat(s.extra || []).map(function (n) { return image('assets/img/gra-' + n + '.webp'); })); }).then(function (im) {
        s.im = im.slice(2); s.P = tex(0, im[0], true); s.M = tex(1, im[1], true);
        s.B = tex(2, null, true); s.cv = document.createElement('canvas'); s.cv.width = s.cv.height = ATLAS;
        s.quads.forEach(function (k) { k.wide = solve(unit(k.q, s.h)); k.slim = k.mq ? solve(unit(k.mq, s.h)) : k.wide; });
        s.ok = true; dirty = true;
        if (i === 0) { ready = true; paint(s); stage.classList.add('is-live'); }
      }).catch(function () {});   // brak zdjęcia: zostaje kadr startowy
    });
  }
  function paint(s) {   // przerysuj nadruk sceny i wyślij do karty graficznej
    var g = s.cv.getContext('2d');
    g.clearRect(0, 0, ATLAS, ATLAS); draw[s.src](g, s);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    s.fresh = true;
  }
  function render(s, alpha, time, out) {   // out: 0–1, scena odjeżdża; wtedy zbliżenie i smuga
    if (!s.ok) return;
    if (!s.fresh) paint(s);
    var w = canvas.width, h = canvas.height, slim = w / h < 1.45, still = calm.matches, c = s.cam;
    var e = still ? 1 : Math.min(1, time / c.d); e = e >= 1 ? 1 : 1 - Math.pow(1 - e, 4); var off = 1 - e;   // wejście kamery
    var ph = 2400 / s.h, A = w / h, a = A / ph, rot = c.r * off;
    var push = (still ? 1.03 : 1.025 + .05 * (1 - Math.exp(-time / 7))) * ((slim && s.mz) || s.zoom || 1) * (1 + (c.z - 1) * off);
    push = Math.max(push, (Math.cos(rot) + Math.max(A, 1 / A) * Math.abs(Math.sin(rot))) * 1.01);   // obrócony kadr nie wychodzi poza zdjęcie
    if (out) push *= 1 + .5 * out * out;
    if (s.vmax && over.matches) push = Math.max(push, (a > 1 ? 1 / a : 1) / s.vmax * (1 + (c.z - 1) * off));
    var vw = (a > 1 ? 1 : a) / push, vh = (a > 1 ? 1 / a : 1) / push;
    var fx = slim ? s.mx : s.fx, fy = slim && !(s.vmax && over.matches) ? s.my : s.fy;
    if (slim && s.pan) { var k = still ? 1 : Math.min(1, Math.max(0, (time - 1.2) / 3.4)); fx = s.pan[0] + (s.pan[1] - s.pan[0]) * k * k * (3 - 2 * k); }
    fx += c.x * off; fy += c.y * off;
    if (!still) { fx += Math.sin(time * .43) * .002; fy += Math.sin(time * .61 + 1) * .0024; }
    var mx = .002 + Math.abs(Math.sin(rot)) * vh / ph / 2, my = .002 + Math.abs(Math.sin(rot)) * vw * ph / 2;
    var x = Math.min(1 - vw - mx, Math.max(mx, fx - vw / 2)), y = Math.min(1 - vh - my, Math.max(my, fy - vh / 2));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.P); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.M); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.B);
    function wipe(p) { p = Math.max(.001, Math.min(1, p)); return Math.max(.001, 1.2 * (1 - Math.pow(1 - p, 2))); }
    var Q = [], R = [], K = [], E = [], lamp = still ? 1 : Math.max(0, Math.min(1, (time - .3) / .9));
    if (lamp < 1) lamp *= lamp < .55 ? .55 + .45 * Math.sin(time * 47) * Math.sin(time * 31) : 1;   // rzutnik mruga, zanim złapie obraz
    var step = 2.9, at = still ? 0 : Math.max(0, time - 1.1), no = Math.floor(at / step), go = still ? 0 : Math.max(0, (at - no * step - step + .8) / .8);
    s.quads.forEach(function (k) {
      var r = k.r, g = k.grow ? (still ? 1.2 : wipe((time - .5) / 1.1)) : 0;
      if (k.slide != null) { r = [0, ((no + k.slide) % 3) * 682, 2048, SPOT]; g = k.slide ? wipe(go) : 0; }
      Q = Q.concat(slim ? k.slim : k.wide); R = R.concat(r); K = K.concat([k.lod || 0, k.gain || 1, k.run || 0, k.v || 0]);
      E = E.concat([k.m, (k.a || 1) * (k.proj ? lamp : k.slide && !go ? 0 : 1), g, k.flag || 0]);
    });
    while (Q.length < 36) Q.push(0); while (R.length < 16) { R.push(0); K.push(0); E.push(0); }
    var r = s.air || {}, come = still ? 0 : Math.max(0, 1 - time / .7), blur = Math.max(out || 0, come * come);
    gl.uniform4f(U.cam, x, y, vw, vh); gl.uniform1f(U.asp, ph); gl.uniform1f(U.rot, rot);
    gl.uniform2f(U.par, (s.par || 1) * ptr.x * .007 + (still ? 0 : Math.sin(time * .5) * .0022 + off * .03), (s.par || 1) * ptr.y * .007 + off * .012);
    gl.uniformMatrix3fv(U.Q, false, Q); gl.uniform4fv(U.R, R); gl.uniform4fv(U.K, K); gl.uniform4fv(U.E, E);
    gl.uniform4f(U.air, still ? 0 : r.dust || 0, still ? 0 : r.beam || 0, still ? 0 : r.trail || 0, still ? 0 : r.crowd || 0);
    gl.uniform4f(U.air2, still ? 0 : r.lamp || 0, still ? 0 : r.cloud || 0, 0, 0);
    gl.uniform2f(U.foc, s.foc == null ? 0 : s.foc, still || s.foc == null ? 0 : Math.max(0, 1 - time / 1.7));
    gl.uniform1i(U.S, blur > .02 ? 9 : 1); gl.uniform1f(U.zb, blur * .22); gl.uniform1f(U.ev, blur * .16);
    gl.uniform1i(U.n, s.quads.length); gl.uniform1f(U.t, still ? 0 : time); gl.uniform1f(U.al, alpha);
    gl.uniform1f(U.fl, s.flash ? flash : 0); gl.uniform2f(U.fp, fpx, fpy); gl.uniform2f(U.res, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- przebieg ---------- */
  var sharp = 1, slow = 0, lazy = false, fixed = stage.hasAttribute('data-play-fixed');   // jakość spada tylko na słabszym sprzęcie
  var fpx = .2, fpy = .5, shots = [], old = 0, seen = false, raf = 0, prevT = 0;
  function pop(n) {   // błyski aparatów z trybun, najwyżej trzy na sekundę
    if (calm.matches || !scenes[cur].flash) return;
    shots = []; for (var i = 0; i < n; i++) shots.push(t + .15 + i * .42 + Math.random() * .1);
  }
  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 1.75) * sharp, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (w > 2400) { h = Math.round(h * 2400 / w); w = 2400; }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
  }
  function show(i, by) {
    if (i === cur && by) { t = 0; pop(2); return; }
    prev = cur; prevT = t; cur = i; t = 0; mixT = calm.matches ? 1 : 0; dirty = true;
    tabs.forEach(function (b, k) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', String(k === i)); b.style.setProperty('--t', k === i && paused ? 1 : 0); });
    if (by && tabs[i].parentNode.scrollWidth > tabs[i].parentNode.clientWidth) tabs[i].parentNode.scrollTo({ left: tabs[i].offsetLeft - 20, behavior: calm.matches ? 'auto' : 'smooth' });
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
    if (lazy && now - old < 30) return;
    var gap = now - old, dt = Math.min(.1, gap / 1000); old = now;
    if (!fixed && ready && mixT === 1 && t > 2 && gap < 250) {      // średni czas klatki; gdy sprzęt nie nadąża, obraz liczy się w mniejszej skali
      slow += (gap - slow) * .06;
      if (slow > 25 && !lazy) { slow = 0; if (sharp > .6) sharp *= .8; else lazy = true; }
    }
    if (!calm.matches) { t += dt; prevT += dt; }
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
    mixT = Math.min(1, mixT + dt / .7);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (mixT < 1 && prev >= 0) render(scenes[prev], 1, prevT, mixT);
    var next = scenes[cur].ok ? scenes[cur] : scenes[0];
    render(next, mixT * mixT * (3 - 2 * mixT), t, 0);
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
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 80px Inter', 'Aą'), document.fonts.load('italic 800 80px "Barlow Condensed"', 'Aą')]).then(function () { refresh(true); });
  if (!('IntersectionObserver' in window)) { seen = true; start(); wake(); return; }
  var near = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { near.disconnect(); start(); } }, { rootMargin: '900px 0px' });
  near.observe(stage);
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) { wake(); if (ready && t < 1) pop(3); } }, { threshold: .15 }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('resize', function () { dirty = true; });
})();
