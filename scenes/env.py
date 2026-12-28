import OpenEXR, numpy as np, json, sys
from PIL import Image
names=['morning','evening','snow','garden','shore']
out={}
for nm in names:
    ch=OpenEXR.File(f'scenes/out/{nm}_env.exr').channels(); k=[c for c in ch][0]; a=ch[k].pixels if k in('RGB','RGBA') else np.stack([ch[c].pixels for c in 'RGB'],-1)
    a=np.array(a[...,:3],dtype=np.float64); H,W,_=a.shape
    th=(np.arange(H)+.5)/H*np.pi; ph=(np.arange(W)+.5)/W*2*np.pi
    # blender equirect, camera facing +y: image centre = +y, right = +x
    lon=ph-np.pi; dx=np.sin(lon)[None]*np.sin(th)[:,None]; dyb=np.cos(lon)[None]*np.sin(th)[:,None]; dz=np.repeat(np.cos(th)[:,None],W,1)
    D=np.stack([dx,dz,-dyb],-1)      # three.js axes: x, up, toward viewer
    dw=(np.sin(th)*np.pi/H*2*np.pi/W)[:,None]; L=a@[.2126,.7152,.0722]
    lights=[dict(dir=l['dir'],color=[c for c in l['color']],angle=l['angle']) for l in json.load(open(f'scenes/out/{nm}.json'))['lights']]
    b=a.copy(); Om=lambda an: np.pi*(an/2)**2
    keep=[]
    for l in lights:                    # broad lights: half stays a soft area in the surroundings, half casts a shadow
        if l['angle']>.3:
            m=(D@np.array(l['dir']))>np.cos(l['angle']/2); o=(dw*m).sum(); b[m]+=np.array(l['color'])*.5/o; l=dict(l,color=[c*.5 for c in l['color']],angle=l['angle']*.6)
        keep.append(l)
    lights=keep
    b2=a.copy()
    for it in range(4):                 # pull bright compact emitters out as real lights that can cast shadows
        LL=b2@[.2126,.7152,.0722]; E=LL*dw*(D[...,1]>.02); 
        i=np.unravel_index(np.argmax(np.where(D[...,1]>.02,LL,0)),LL.shape); d0=D[i]; reg=((D@d0)>np.cos(np.radians(24)))&(D[...,1]>.0); med=np.median(LL[reg]); msk=reg&(LL>max(med*5,LL[i]*.12))
        if msk.sum()<2: break
        e=(b2*dw[...,None])[msk].sum(0)-med*0; irr=e@[.2126,.7152,.0722]; tot=(LL*dw*np.clip(D[...,1],0,1)).sum()
        d=(D*(LL*dw)[...,None])[msk].sum(0); d/=np.linalg.norm(d); print(nm,it,'E',round(irr,3),'ambient',round(tot,3),'dir',d.round(2),'px',msk.sum())
        if irr<.05*tot: break
        om=(dw*msk).sum(); lights.append(dict(dir=[float(q) for q in d],color=[float(q) for q in e],angle=float(2*np.sqrt(om/np.pi))))
        fill=np.median(b2[reg&~msk],0); an=lights[-1]['angle']; fr=1. if an<.15 else .3; lights[-1]['color']=[c*fr for c in lights[-1]['color']]; b[msk]=b[msk]*(1-fr)+fill*fr; b2[msk]=fill
    lights.sort(key=lambda l:-(np.dot(l['color'],[.2126,.7152,.0722])*max(l['dir'][1],0)))
    # importance samples of everything over the horizon, for soft shadows on the tabletop
    enc=np.clip((np.log2(np.maximum(b,2**-10))+10)/16*255,0,255).round().astype(np.uint8)
    Image.fromarray(enc).save(f'app/img/{nm}-env.webp',lossless=True,quality=100,method=6)
    ex=json.load(open(f'scenes/out/{nm}.json'))
    out[nm]=dict(lights=[{k:([round(q,4) for q in v] if isinstance(v,list) else round(v,4)) for k,v in l.items()} for l in lights[:4]],exposure=ex['exposure'])
    print(nm,json.dumps(out[nm]))
open('app/js/scenes.gen.js','w').write('// Measured from the rendered settings: where the light comes from and how strong it is.\nexport const LIGHT = '+json.dumps(out,indent=1)+';\n')
