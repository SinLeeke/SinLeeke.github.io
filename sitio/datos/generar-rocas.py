"""Recorta cada roca de su fondo y elige los puntos que la dibujan (medio tono: mas grande donde la roca es mas oscura)."""
# Uso: py generar-rocas.py <este repo> <salida> <carpeta de prueba> <carpeta de fotos de la app>
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
W=sys.argv[1]; SAL=sys.argv[2]; prueba=sys.argv[3]
R=[('basalto',sys.argv[4]+'/basalto.webp','claro',46),
   ('granito',W+'/assets/img/photo-f163489211-500.jpg','azul',0),
   ('arenisca',W+'/assets/img/photo-f105398633-500.jpg','claro',52),
   ('obsidiana',sys.argv[4]+'/obsidiana.webp','claro',60)]
rng=np.random.default_rng(7); D={}; ims=[]
for nom,f,modo,u in R:
    im=Image.open(f).convert('RGB'); a=np.asarray(im).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]
    lum=.3*r+.59*g+.11*b; sat=a.max(2)-a.min(2)
    if modo=='azul': m=~((b>r+45)&(b>g+15))
    elif nom=='obsidiana': m=(sat>48)|(lum<46)
    elif nom=='arenisca': m=(lum<150)&((sat>14)|(lum<105)); m[430:]&=(np.arange(a.shape[1])>95); m&=~((lum>118)&(sat<34)&(np.arange(a.shape[0])[:,None]>400))
    else: m=(lum<255-u*1.9)|(sat>u*.8)
    m=nd.binary_opening(m,iterations=2); l,n=nd.label(m); t=nd.sum(m,l,range(1,n+1)); m=l==1+int(np.argmax(t))
    if nom=='arenisca':
        Y,X=np.mgrid[:a.shape[0],:a.shape[1]]; m&=~((sat<26)&(lum>92)&(Y>a.shape[0]*.72)); m&=~((lum<30)&(Y>a.shape[0]*.72))
    m=nd.binary_fill_holes(nd.binary_closing(m,iterations=6)); m=nd.binary_opening(m,iterations={'arenisca':12,'obsidiana':10,'basalto':8,'granito':3}[nom]); l,n=nd.label(m); t=nd.sum(m,l,range(1,n+1)); m=l==1+int(np.argmax(t)); m=nd.binary_erosion(m,iterations=2)
    sg={'arenisca':7,'obsidiana':7,'basalto':3,'granito':1.5}[nom]; m=nd.gaussian_filter(m.astype(float),sg)>.56; l,n=nd.label(m); t=nd.sum(m,l,range(1,n+1)); m=l==1+int(np.argmax(t))
    al=np.clip(nd.gaussian_filter(m.astype(float),1.2)*2-1+.5*(m),0,1)
    ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    o=np.dstack([a,al*255]).astype('uint8')[y0:y1,x0:x1]; rec=Image.fromarray(o,'RGBA'); s=min(1,760/max(rec.size)); rec=rec.resize((round(rec.width*s),round(rec.height*s)),Image.LANCZOS)
    
    if nom=='arenisca':
        from PIL import ImageDraw,ImageFilter
        w,h=rec.size; k=Image.new('L',(w*4,h*4),255); ImageDraw.Draw(k).polygon([(x*4*w/436,y*4*h/478) for x,y in [(-5,328),(30,364),(62,389),(100,409),(135,433),(165,448),(200,455),(245,462),(262,490),(-5,490)]],fill=0); k=k.resize((w,h),Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8)); al2=np.minimum(np.asarray(rec)[...,3],np.asarray(k)); q0=np.asarray(rec).copy(); q0[...,3]=al2; rec=Image.fromarray(q0,'RGBA')
    rec.save(f'{SAL}/roca-{nom}.webp',quality=80,method=6); ims.append(rec)
    q=np.asarray(rec).astype(float); M=q[...,3]>200; L=.3*q[...,0]+.59*q[...,1]+.11*q[...,2]; L=nd.gaussian_filter(L,3); v=L[M]; lo,hi=np.percentile(v,[4,96]); O=1-np.clip((L-lo)/(hi-lo),0,1)
    # puntos separados y parejos: rejilla hexagonal ajustada hasta que caben unos 640
    H,A=M.shape; p=np.sqrt(M.sum()/640*1.1547)
    for _ in range(12):
        P=[(x,y) for j,y in enumerate(np.arange(p/2,H,p*.866)) for x in np.arange(p/2+(j%2)*p/2,A,p) if M[int(y),int(x)]]
        p*=np.sqrt(len(P)/640)
        if abs(len(P)-640)<4: break
    P=P[:640]; D[nom]={'w':A,'h':H,'p':[v for x,y in P for v in (round(x/A*1000),round(y/A*1000),round(O[int(y),int(x)]*9))]}
    print(nom,rec.size,len(P))
json.dump(D,open(prueba+'/rocas.json','w'))
W2=sum(i.width for i in ims)+40; o=Image.new('RGB',(W2,780),'#DAD6CC'); x=0
for i in ims: o.paste(i,(x,0),i); x+=i.width+10
o.save(prueba+'/hojas/rocas3.png')
