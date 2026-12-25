"""Buduje zdjęcia i mapy sekcji „Zobacz swoją markę w grze” (gra-*.webp, gra-*-mapa.webp).
Uruchom w pustym katalogu roboczym: python3 build-w-grze.py ŹRÓDŁA MODEL_ISNET.onnx KATALOG_IMG
Źródła: darmowe zdjęcia Adobe Stock, sportmakers/strona-podglad-2/zdjecia-stock/ w plikach projektu.
Mapa: R = miejsce nadruku (koszulka: ugięcie na fałdach), G = co przyjmuje kolor marki, B = światło (0.5 = bez zmian).
"""
import os,sys
SRC,MODEL,OUT=[os.path.join(os.path.abspath(a),'') if i!=1 else os.path.abspath(a) for i,a in enumerate(sys.argv[1:4])]
os.makedirs('sc',exist_ok=True)
# kadry robocze (jednostki: 1500 px szerokości) -> 2600 px
import cv2,numpy as np,onnxruntime as ort
Z=SRC
C={'konferencja':('198846683-konferencja',150,0,1500,720),'koszulka':('279219104-koszulka-przod',100,0,1500,745),'mecz':('669680419-mecz',120,250,1470,968),'transmisja':('216618680-kamera',250,95,1350,680),'antena':('253874554-trybuna',0,120,1100,740)}
sess=ort.InferenceSession(MODEL)
def net(c):
    x=cv2.resize(c,(1024,1024),interpolation=cv2.INTER_AREA)[:,:,::-1].astype('float32')/255-.5
    o=sess.run(None,{sess.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0]
    o=(o-o.min())/(o.max()-o.min()); return cv2.resize(o,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0,1)
P=[]
for n,(f,x0,y0,x1,y1) in C.items():
    im=cv2.imread(Z+f+'.jpg');k=im.shape[1]/1500
    c=im[int(y0*k):int(y1*k),int(x0*k):int(x1*k)];W=2400;c=cv2.resize(c,(W,round(c.shape[0]*W/c.shape[1])),interpolation=cv2.INTER_AREA);cv2.imwrite(f'sc/{n}.png',c);print(n,c.shape)
    if n in('konferencja','mecz'):
        r={'konferencja':(1250,0,2200,1000),'mecz':(800,0,2400,1276)}[n]
        a=np.zeros(c.shape[:2],'float32');a[r[1]:r[3],r[0]:r[2]]=net(c[r[1]:r[3],r[0]:r[2]]);np.save(f'sc/{n}-a.npy',a)
        g=(c*a[...,None]+np.array([255,0,255])*(1-a[...,None])).astype('uint8');cv2.imwrite(f'sc/{n}-cut.png',cv2.resize(g,None,fx=.5,fy=.5))
import cv2,numpy as np,onnxruntime as ort
G=lambda a,s:cv2.GaussianBlur(a.astype('float32'),(0,0),s)
rd=lambda n:cv2.imread(f'sc/{n}.png').astype('float32')/255
def poly(shape,pts,k=1.2,s=1):
    m=np.zeros(shape[:2],'uint8');cv2.fillPoly(m,[np.int32(np.array(pts)*k*8)],255,cv2.LINE_AA,3);return G(m/255.,s)
def hsv(c): h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV);return h[...,0],h[...,1],h[...,2]
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def out(n,plate,R,Gm,B):
    cv2.imwrite(f'sc/{n}-plate.png',(np.clip(plate,0,1)*255).astype('uint8'))
    m=np.dstack([B,Gm,R]);cv2.imwrite(f'sc/{n}-map.png',(np.clip(m,0,1)*255).astype('uint8'))
def desat(c,a): g=c@np.array([.114,.587,.299],'float32');return g[...,None]+(c-g[...,None])*a
yy,xx=np.mgrid[0:1290,0:2400].astype('float32')
def vig(c,lo=.55,cx=.6,cy=.42):
    h,w=c.shape[:2];d=np.hypot((xx[:h]/w-cx)*1.15,(yy[:h]/h-cy)*.95);return c*(1-(1-lo)*sm(d,.25,.85))[...,None]
def tint(c,k=.12,b=(1.06,.98,.93)): return c*(1-k)+c*np.array(b,'float32')*k

# 1 konferencja
c=rd('konferencja');a=np.load('sc/konferencja-a.npy');a=np.clip((a-.08)/.84,0,1)
h,s,v=hsv(c)
wall=poly(c.shape,[(726,-5),(2000,-5),(2000,664),(1700,646),(815,597),(731,593)],s=1.5)
chair=poly(c.shape,[(655,516),(690,507),(800,508),(819,520),(803,690),(655,690)],s=1.5)
R=wall*(1-chair)*(1-a)*(1-sm(xx[:c.shape[0]]/1.2,1865,1935))
jac=sm(h,42,52)*(1-sm(h,165,180))*sm(s,.03,.09)*sm(yy[:c.shape[0]]/1.2,295,330)*np.clip(a*1.4,0,1);jac=G(jac,1.2)
L=c.max(2);light=.52+.12*(1-sm(xx[:c.shape[0]]/1.2,724,1100))
sh=np.where(jac>.02,np.clip(L/.62,0,2)*.5,light);sh=sh*(R<.5)+light*(R>=.5)
p=c**1.28;p=desat(p,.86)*np.array([1.03,.96,.93],'float32')*.9
p=p*(1-R[...,None])+np.array([.06,.05,.045],'float32')*R[...,None]
out('konferencja',vig(p,.42,.6,.36),R,jac,sh)

# 2 koszulka
def fold(sh):
    g=G(np.gradient(G(sh,12))[0],7);m=np.abs(g[240:500,930:1660]).max();return np.clip(.5+.5*g/m,0,1)
c=rd('koszulka');h,s,v=hsv(c)
EDGE=[(957,42),(940,85),(905,190),(860,235),(780,280),(722,325),(715,370),(732,480)]
main=poly(c.shape,[(1015,-5),(1535,-5),(1602,55),(1652,130),(1722,240),(1744,295),(1766,350),(1520,464),(1505,412),(1492,400),(1480,450),(1450,560),(1450,700),(1440,1070),(755,1070),(763,800),(751,620)]+EDGE[::-1],s=1.1)
redp=poly(c.shape,[(895,-5),(937,-5)]+EDGE+[(690,462),(692,380),(698,200),(722,130),(745,95),(790,62),(870,22)],s=1.1)
ball=np.zeros(c.shape[:2],'uint8');cv2.ellipse(ball,(int(1502*1.2),int(805*1.2)),(int(232*1.2),int(251*1.2)),0,0,360,255,-1);ball=G(ball/255.,1.2)
jer=main*(1-ball);red=redp
V=c@np.array([.45,.35,.2],'float32')
shade=np.clip(V/.34,0,2)**.92*.5
p=c.copy();rl=c@np.array([.2,.3,.5],'float32')
p=p*(1-red[...,None])+(np.array([.17,.12,.1],'float32')*(rl/.45)[...,None]**1.2)*red[...,None]
p=desat(p,.8)
out('koszulka',vig(p,.5,.58,.35),fold(shade),jer,shade)  # R = pionowe ugięcie nadruku na fałdach (0.5 = bez zmian)

# 3 mecz
c=rd('mecz');a=np.clip((np.load('sc/mecz-a.npy')-.08)/.84,0,1);a[:, :800]=0
h,s,v=hsv(c)
band=poly(c.shape,[(-5,530),(2005,484),(2005,588),(-5,656)],s=2.2)*(1-a)
pan=poly(c.shape,[(800,186),(1066,182),(1068,262),(797,267)],s=1.2)*(1-sm(G(v,1),.26,.36))
R=np.maximum(band,pan)
pl=poly(c.shape,[(1540,555),(1930,555),(1930,1070),(1540,1070)],s=2)
orange=(1-sm(h,22,30))*sm(s,.45,.62)*sm(v,.28,.46)
hr=sm(h,346,352)*sm(s,.45,.62)*sm(v,.28,.46)
orange=np.maximum(orange,hr)
board=poly(c.shape,[(740,10),(1110,10),(1110,300),(740,300)],s=2)
arms=np.clip(a*1.2,0,1)*(1-pl)
Gm=orange*(1-board)*(1-arms)*(1-pl)*(1-band);hat=np.clip(G(Gm,2.4)*1.5,0,1);Gm=np.minimum(G(Gm,2.2)*.75,.6)
shirt=poly(c.shape,[(1700,561),(1629,603),(1601,636),(1593,701),(1580,757),(1642,770),(1638,948),(1627,1070),(1852,1070),(1850,982),(1838,888),(1837,800),(1851,747),(1907,732),(1892,675),(1877,633),(1851,600),(1788,560),(1740,569)],s=1)
# koszulka zawodnika bez skory
skp=pl*a*(1-sm(s,.74,.84));Gm=np.maximum(Gm,shirt*sm(v,.25,.42))
seats=(1-sm(h,30,38))*sm(s,.2,.34)*(1-a)*(1-sm(yy[:c.shape[0]]/1.2,500,520))*(1-board)
L=c.max(2)*.6+c.mean(2)*.4
shd=np.clip(L/.8,0,2)*.5;low=G(L,9);shd=np.where(shirt>.02,shd,np.clip(.5+(L-low)*1.6,.1,1)*np.clip(low/.62,.4,1));shd=shd*(1-R)+.5*R
p=c*(1-(.75*seats*(1-Gm))[...,None])+desat(c,.15)*(.75*seats*(1-Gm))[...,None]
p=p*(1-hat[...,None])+desat(p,.12)*hat[...,None];p=p**1.22;gr=sm(h,70,85)*(1-sm(h,140,150))*(1-a);p=p*(1-gr[...,None])+desat(p,.72)*np.array([1.05,.88,.9],'float32')*gr[...,None]
p=p*(1-band[...,None])+np.array([.1,.06,.05],'float32')*band[...,None]
out('mecz',vig(p*.94,.5,.5,.45),R,Gm,shd)

# 4 transmisja
c=rd('transmisja');h,s,v=hsv(c)
R=poly(c.shape,[(1238,149),(1596,152),(1608,382),(1250,371)],s=1)
pur=np.clip((np.minimum(c[...,0],c[...,2])-c[...,1]+.005)/.035,0,1)*(1-sm(c.mean(2),.76,.86))
y=yy[:c.shape[0]]/1.2;bnd=sm(y,640,690)*(1-sm(y,775,800))
cam=poly(c.shape,[(835,595),(1110,560),(1110,500),(1540,500),(1540,1070),(1000,1070),(1000,900),(850,880)],s=2)
Gm=G(pur*bnd*(1-cam),9)
L=c.mean(2);shd=np.clip(G(L,3)/.62,0,2)*.5;shd=shd*(1-R)+.5*R
p=desat(c**1.45,.85)*np.array([1.05,.97,.92],'float32')*.92
out('transmisja',vig(p,.45,.62,.4),R,Gm,shd)
a=rd('antena');cv2.imwrite('sc/antena-plate.png',(a*255).astype('uint8'))

from PIL import Image
D=OUT
for n in('konferencja','koszulka','mecz','transmisja'):
    Image.open(f'sc/{n}-plate.png').convert('RGB').save(D+f'gra-{n}.webp',quality=80,method=6)
    im=Image.open(f'sc/{n}-map.png');im.resize((1200,round(im.height/2)),Image.LANCZOS).convert('RGB').save(D+f'gra-{n}-mapa.webp',quality=95,method=6,use_sharp_yuv=True)
im=Image.open('sc/antena-plate.png').crop((0,0,2160,1353)).resize((960,600),Image.LANCZOS);im.save(D+'gra-antena.webp',quality=80,method=6)
