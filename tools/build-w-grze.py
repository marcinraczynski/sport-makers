"""Buduje zdjęcia i mapy sekcji „Zobacz swoją markę w grze” (gra-*.webp, gra-*-mapa.webp).
Uruchom w pustym katalogu roboczym: python3 build-w-grze.py ŹRÓDŁA MODEL_ISNET.onnx KATALOG_IMG [scena …]
Źródła: darmowe zdjęcia Adobe Stock, sportmakers/strona-podglad-2/zdjecia-stock/ w plikach projektu.
Mapa: R = gdzie wchodzi nadruk (bez ludzi i sprzętu), G = głębia (pierwszy plan jasny), B = światło na nadruku (0.5 = bez zmian).
"""
import os,sys,cv2,numpy as np,onnxruntime as ort
from PIL import Image
SRC,MODEL,OUT=os.path.abspath(sys.argv[1]),os.path.abspath(sys.argv[2]),os.path.abspath(sys.argv[3])
PLIK={'hokej':'305222295-hokej','mecz':'669680419-mecz','tenis':'605092998-tenis','zagle':'287718490-zagle','kosz':'296531608-kosz','motor':'181639981-motor','kolarz':'416790130-kolarz','sala':'129872584-sala','taras':'443892059-taras','gala':'274754553-gala','loft':'485537866-loft','billboard':'131634302-billboard','golf':'575943369-golf'}
ONLY=sys.argv[4:] or list(PLIK)
W=2400
G=lambda a,s:cv2.GaussianBlur(a.astype('float32'),(0,0),s)
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
_s=None
def net(c):
    global _s
    if _s is None: _s=ort.InferenceSession(MODEL)
    x=cv2.resize((c*255).astype('uint8'),(1024,1024),interpolation=cv2.INTER_AREA)[:,:,::-1].astype('float32')/255-.5
    o=_s.run(None,{_s.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0]
    a=cv2.resize((o-o.min())/(o.max()-o.min()),(c.shape[1],c.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0,1)
    return np.clip((a-.08)/.84,0,1)
def load(n):
    im=cv2.imread(f'{SRC}/{PLIK[n]}.jpg')
    if n=='mecz': k=im.shape[1]/1500;im=im[int(250*k):int(968*k),int(120*k):int(1470*k)]
    return cv2.resize(im,(W,round(im.shape[0]*W/im.shape[1])),interpolation=cv2.INTER_AREA).astype('float32')/255
def poly(c,pts,s=1,k=1):
    m=np.zeros(c.shape[:2],'uint8');cv2.fillPoly(m,[np.int32(np.array(pts)*k*8)],255,cv2.LINE_AA,3);return G(m/255.,s)
def hsv(c): h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV);return h[...,0],h[...,1],h[...,2]
lum=lambda c:c@np.array([.114,.587,.299],'float32')
def desat(c,a): g=lum(c);return g[...,None]+(c-g[...,None])*a
def mix(a,b,m): return a*(1-m[...,None])+b*m[...,None]
def grid(c): return np.mgrid[0:c.shape[0],0:c.shape[1]].astype('float32')
def vig(c,cx=.5,cy=.5,lo=.5,r0=.35,r1=.95):
    y,x=grid(c);h,w=c.shape[:2];return c*(1-(1-lo)*sm(np.hypot((x/w-cx)*1.15,(y/h-cy)*.95),r0,r1))[...,None]
def grade(c,gam=1.15,con=.18,sat=.92,sh=(1.06,1,.95)):   # wspólny charakter: głębsze cienie, chłodne cienie, ciepłe światła
    c=np.clip(c,0,1)**gam;c=c*(1-con)+con*(c*c*(3-2*c));l=lum(c)[...,None]
    c=desat(c,sat);return c*np.array(sh,'float32')*(1-l)+c*l
def depth(a,y0=None,c=None):
    d=G(cv2.dilate(a.astype('float32'),np.ones((9,9))),14)
    if y0 is not None: y,_=grid(c);d=np.maximum(d,.75*sm(y,y0,c.shape[0]))
    return d
def out(n,p,R,D,B):
    os.makedirs(OUT,exist_ok=True)
    Image.fromarray((np.clip(p,0,1)*255).astype('uint8')[...,::-1]).save(f'{OUT}/gra-{n}.webp',quality=(60 if n=='tenis' else 76),method=6)
    m=(np.clip(np.dstack([R,D,B]),0,1)*255).astype('uint8');h=p.shape[0]
    Image.fromarray(m).resize((1200,h//2),Image.LANCZOS).save(f'{OUT}/gra-{n}-mapa.webp',quality=(74 if n=='tenis' else 92),method=6,use_sharp_yuv=True)
    print(n,p.shape[:2])

def hokej():
    c=load('hokej');a=net(c);y,x=grid(c)
    st=poly(c,[(1640,1130),(1700,1060),(1830,1075),(1830,1130),(1660,1165)],2);a2=np.maximum(a,st*sm(np.abs(lum(c)-G(lum(c),30)),.02,.07))
    a2=np.maximum(a2,poly(c,[(1500,1172),(1572,1172),(1575,1200),(1498,1200)],2))
    main=poly(c,[(1198,206),(1522,86),(1522,237),(1198,338)],1.2);side=poly(c,[(1540,92),(1650,264),(1650,381),(1540,237)],1.2)
    scr=np.maximum(main,side);h,s,v=hsv(c)
    p=c.copy();vio=sm(h,205,225)*(1-sm(h,280,300));p=mix(p,np.dstack([p[...,0],p[...,1]*1.12,p[...,2]*.72]),vio*.8)   # bez fioletu
    ice=sm(y,1025,1050);R=np.maximum(scr,ice*(1-a2))
    p=mix(p,p*0+np.array([.10,.05,.03],'float32'),scr)
    B=np.full(a.shape,.5,'float32')
    out('hokej',vig(grade(p,1.04,.15,.95,(1,1,1)),.55,.45,.6),R,depth(a),B)

def mecz():
    c=load('mecz');a=np.zeros(c.shape[:2],'float32');a[:,800:]=net(c[:,800:]);h,s,v=hsv(c)
    band=poly(c,[(-5,524),(2005,478),(2005,594),(-5,662)],1,1.2)*(1-a)
    pan=poly(c,[(800,186),(1066,182),(1068,262),(797,267)],1.2,1.2)*(1-sm(G(v,1),.26,.36))
    y,_=grid(c);board=poly(c,[(740,10),(1110,10),(1110,300),(740,300)],2,1.2)
    seats=(1-sm(h,30,38))*sm(s,.2,.34)*(1-sm(s,.42,.55))*(1-a)*(1-sm(y/1.2,500,520))*(1-board)*.75
    p=mix(c,desat(c,.15),seats)**1.22;gr=sm(h,70,85)*(1-sm(h,140,150))*(1-a);p=mix(p,desat(p,.72)*np.array([1.05,.88,.9],'float32'),gr)
    p=mix(p,p*0+np.array([.1,.06,.05],'float32'),band)
    p=mix(p,p*0+np.array([.93,.9,.88],'float32'),band*poly(c,[(-5,635),(2405,580),(2405,650),(-5,719)],1))   # pod jasną bandą jasny podkład: brak ciemnej obwódki przy sylwetkach
    p=desat(p,.84);out('mecz',vig(p*.94,.5,.45,.6),np.maximum(band,pan),depth(np.maximum(a,board)),np.full(a.shape,.5,'float32'))

def tenis():
    c=load('tenis');a=net(c);y,x=grid(c)
    m=((x>1268)&(x<1332)&(y<715)&(a*0+1>0)).astype('float32')   # biała linia nad zawodnikiem ustępuje miejsca nadrukowi
    src=np.roll(c,-90,1);wm=G(m,3);p0=mix(c,src+(G(c,60)-G(src,60))*.6,wm)
    p0=mix(p0,c,sm(y,690,712)*wm)
    dark=(1-sm(lum(c),.16,.27));h,s,v=hsv(c);sh=dark*sm(s,.45,.65)*(1-sm(h,22,28));ob=a*(1-np.clip(sh*1.3,0,1)*(y>1040))
    ob[y<715]*=np.where(m[y<715]>0,0,1);ob=np.where((x<1110)&(y>1190),0,ob)
    L=lum(p0);B=np.clip(L/np.median(L[200:600,300:1200])*.5,0,1);hp=L-G(L,7)
    wear=1-np.clip(sm(-hp,.012,.06)*.55,0,.6)
    out('tenis',vig(grade(p0,1.2,.2,.9),.5,.4,.62),np.clip((1-ob)*wear*.95,0,1),depth(ob),np.clip(.5+(B-.5)*.85,0,1))

def zagle():
    c=load('zagle');a=net(c);y,x=grid(c)
    w=poly(c,[(672,668),(745,636),(885,828),(858,846),(700,745)],5);ref=G(c,2);fill=np.roll(ref,150,1);p=mix(c,fill*.35+.65*np.array([.80,.825,.83],'float32')*(.97+.0*x[...,None]),np.clip(w*1.25,0,1))
    jib=poly(c,[(1190,120),(1065,640),(1052,960),(560,930),(500,890)],2);hull=poly(c,[(392,945),(1400,1095),(1400,1180),(1180,1190),(480,1205),(420,1150)],3)
    flag=poly(c,[(1350,672),(1452,670),(1456,752),(1356,742)],3)
    L=lum(p);d=G(a,2)
    p=grade(p,1.16,.22,.85);p=mix(p,p*np.array([1.0,1,1],'float32')*1.06,jib)
    out('zagle',vig(p,.45,.5,.6),np.clip(jib+hull,0,1),depth(a),np.full(a.shape,.5,'float32'))

def kosz():
    c=load('kosz');a=net(c);y,x=grid(c);h,s,v=hsv(c)
    bd=sm(y,650,672)*(1-sm(y,1010,1040))*sm(x,320,350)
    red=G(np.maximum(sm(h,325,335),1-sm(h,8,14))*sm(s,.12,.3)*sm(v,.8,.9)*(((np.abs(x-895)<90)|(np.abs(x-1275)<80)|(np.abs(x-1830)<90)|(np.abs(x-590)<90))&(y>690)&(y<850)),14)
    p=mix(c,np.dstack([v*0+1,v*0+.965,v*0+.955]).astype('float32'),np.clip(red*2.2,0,1))
    ppl=(1-sm(lum(p),.45,.72));R=bd*(1-a)*(1-ppl*.8)
    out('kosz',vig(grade(p,1.3,.2,.86),.5,.55,.55),R,depth(a),np.full(a.shape,.5,'float32'))

def motor():
    c=load('motor');a=net(c);y,x=grid(c);h,s,v=hsv(c)
    nose=poly(c,[(850,845),(1200,842),(1330,790),(1420,700),(1490,720),(1545,850),(1555,935),(1500,950),(1200,945),(845,932)],2)
    bel=poly(c,[(880,1165),(1290,1148),(1210,1292),(690,1306),(690,1270)],2)
    rail=sm(y,652,662)*(1-sm(y,742,752))*(1-a)
    p=grade(c,1.42,.25,.72);p=mix(p,p*np.array([1.05,.96,.9],'float32')*.86,1-G(a,3))
    out('motor',vig(p,.5,.55,.5),np.clip((nose+bel)*a+rail,0,1),depth(a),np.full(a.shape,.5,'float32'))

def kolarz():
    c=load('kolarz');a=net(c);y,x=grid(c);L=lum(c)
    B=np.clip(L/np.maximum(G(L,45),.05)*.5,0,1);hp=L-G(L,5)
    road=sm(y,650,690)*(1-a);wear=1-np.clip(sm(-hp,.01,.055)*.7,0,.7)
    jer=poly(c,[(745,400),(960,400),(1000,470),(970,560),(735,555),(715,450)],3)*a
    B=np.where(y>640,np.clip(.5+(B-.5)*1.2,0,1),.5)*np.where(y>640,.93,1)
    out('kolarz',vig(grade(c,1.22,.2,.88),.5,.5,.58),np.clip(road*wear+jer,0,1),depth(a),B)

def sala():
    c=load('sala');a=net(c);y,x=grid(c)
    lap=poly(c,[(812,752),(854,634),(912,640),(872,762)],1.5);pen=poly(c,[(925,556),(990,556),(990,566),(925,570)],1.5)
    a=np.maximum(np.maximum(a,lap),pen*(1-sm(lum(c),.45,.62)))
    led=poly(c,[(742,352),(1640,352),(1640,694),(742,694)],1.2);bez=poly(c,[(732,342),(1650,342),(1650,704),(732,704)],1.2)
    h,s,v=hsv(c);beam=poly(c,[(890,340),(1445,340),(1445,770),(890,770)],9)*(1-a)
    p=mix(c,desat(c,.1)*np.array([.60,.58,.57],'float32'),beam)          # stary rzutnik gaśnie
    tab=sm(y,752,770)*(1-a);p=mix(p,desat(p,.25),tab);h2=sm(h,225,240)*(1-sm(h,290,310))*tab;p=mix(p,desat(p,.1),h2)
    p=grade(p,1.35,.25,.8,(1.1,1,.92));p=mix(p,p*0+.022,bez*(1-a));p=mix(p,p*0+np.array([.10,.05,.03],'float32'),led*(1-a))
    glow=G(led,90)*(1-led)*.22;p=p+glow[...,None]*np.array([1,.55,.25],'float32')*(1-a[...,None]*.5)
    fade=(1-sm(y,800,1150))*sm(y,756,775)*sm(x,740,900)*(1-sm(x,1480,1640))
    out('sala',vig(p,.5,.4,.55),np.clip(led*(1-a)+fade*(1-a)*(1-sm(np.abs(lum(c)-G(lum(c),25)),.05,.14)),0,1),depth(a),np.full(a.shape,.5,'float32'))

def taras():
    c=load('taras');y,x=grid(c);h,s,v=hsv(c)
    vio=sm(h,215,235)*(1-sm(h,335,350))*sm(s,.05,.14);p=mix(c,np.dstack([c[...,0]*1.04,c[...,1]*1.08,c[...,2]*.80]),G(vio,3))
    wall=poly(c,[(640,664),(850,664),(1372,696),(1372,1200),(640,1240)],2)
    shade=sm(lum(c)/np.maximum(G(lum(c),4),.01),.6,.8)
    L=lum(c);people=1-sm(L,.10,.17)
    p=grade(p,1.12,.18,.95)
    out('taras',vig(p,.45,.5,.6),wall*(1-people*.9)*shade,depth(1-sm(y,1130,1180)*0-1+sm(y,1180,1300)),np.full(L.shape,.5,'float32'))

def gala():
    c=load('gala');y,x=grid(c);L=lum(c);m=(L>.93).astype('uint8');n,lab,st,_=cv2.connectedComponentsWithStats(m)
    scr=np.zeros(L.shape,'float32')
    for i in sorted(range(1,n),key=lambda i:-st[i][4])[:4]: scr[lab==i]=1;print('ekran',st[i][:4])
    hull=G(cv2.morphologyEx(scr,cv2.MORPH_CLOSE,np.ones((15,15))),1.2);big=cv2.dilate(hull,np.ones((7,7)))
    g=desat(c,.18);p=g*np.array([1.5,1.02,.72],'float32')                 # noc w granacie zamiast różu
    p=mix(p**.92,p*0+np.array([.10,.05,.03],'float32'),big)
    glow=(G(big,70)*.10+G(big,220)*.32)*(1-big);low=sm(y,1340,1420)
    p=p+glow[...,None]*np.array([.62,.32,.12],'float32')*(.35+low[...,None]*lum(c)[...,None]*14*.35)
    cr=sm(y,1385,1440)*(1-big);d=G(lum(c),1);p=p+(np.clip(d*1.9,0,.5)*(1-sm(y,1500,1800)*.45)*cr)[...,None]*np.array([.95,.62,.42],'float32')
    out('gala',vig(p,.5,.5,.6),big,np.maximum(sm(y,1400,1560),0),np.full(L.shape,.5,'float32'))

def loft():
    c=load('loft');y,x=grid(c);scr=poly(c,[(714,71),(1658,56),(1671,767),(722,781)],1)
    inn=poly(c,[(721,78),(1651,63),(1664,760),(729,774)],1.2)
    p=grade(c,1.85,.2,.9,(1.04,1,.96));L=lum(c);light=np.clip(L/.62,.75,1.25)[...,None]
    p=mix(p,np.clip(light*np.array([1.0,.99,.97],'float32')*.93,0,1),inn)
    p=p+(G(inn,150)*(1-scr)*.13)[...,None]*np.array([1,.6,.3],'float32')
    d=np.maximum(sm(y,900,1150),0)*.8
    out('loft',vig(p,.5,.42,.55),scr,d,np.full(L.shape,.5,'float32'))

def billboard():
    c=load('billboard');y,x=grid(c);h,s,v=hsv(c);bb=poly(c,[(319,184),(1689,437),(1691,961),(307,778)],1)
    vio=sm(h,225,245)*(1-sm(h,325,340));p=mix(c,np.dstack([c[...,0],c[...,1]*1.02,c[...,2]*.74]),G(vio,2))
    p=grade(p,1.12,.2,.95,(1.04,1,.98));p=mix(p,p*0+np.array([.08,.05,.03],'float32'),bb)
    p=p+((G(bb,60)*.16+G(bb,200)*.16)*(1-bb))[...,None]*np.array([.8,.7,.6],'float32')
    out('billboard',vig(p,.5,.5,.6),bb,sm(y,1050,1500),np.full(y.shape,.5,'float32'))

def golf():
    c=load('golf');a=net(c);y,x=grid(c);h,s,v=hsv(c)
    sky=(1-sm(y,380,520))*(1-a)*sm(v,.45,.6);p=mix(c,desat(c,.45)*np.array([1.02,1,.97],'float32'),sky)
    p=grade(p,1.22,.22,.88)
    ax=1500+(y-70)*-.012;u=(x-ax)/9;pole=np.clip((1-np.abs(u))*6,0,1)*sm(y,66,70)*(1-sm(y,1236,1240))
    shade=(.34+.6*np.exp(-((u+.35)/.38)**2))[...,None]*np.array([.98,.97,.95],'float32')
    p=mix(p,shade,G(pole,.8));foot=np.exp(-(((x-1486)/46)**2+((y-1238)/9)**2))*.6;p=p*(1-foot[...,None]*(1-pole[...,None]))
    fl=poly(c,[(1498,20),(2290,20),(2290,680),(1490,680)],4)
    out('golf',vig(p,.5,.5,.62),(fl>.02).astype('float32'),np.maximum(depth(a)*.55,sm(x,1330,1420)*.5),np.full(y.shape,.5,'float32'))

for n in ONLY: globals()[n]()
