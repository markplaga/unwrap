from common import *
world('sunset',1.1,float(os.environ.get('ROT','0')))
sd=M('sand'); co=sd.coord((1,1,1)); g1=sd.noise(co,1400,2,.7); g2=sd.noise(co,420,3,.6); sp=sd.n('TexVoronoi',{'Vector':co,'Scale':900})
cr=sd.ramp(sd.math('ADD',sd.math('MULTIPLY',g1,.6),sd.math('MULTIPLY',g2,.4)),[(.32,(.19,.135,.08)),(.5,(.46,.365,.24)),(.68,(.68,.57,.41))])
sd.p(Base_Color=cr,Roughness=.85,Specular_IOR_Level=.25,Normal=sd.bump(sd.math('ADD',g1,sd.math('MULTIPLY',g2,1.2)),.8,.0022))
n=700; X,Y=np.meshgrid(np.linspace(-1.3,1.3,n),np.linspace(-1.1,1.9,int(n*1.15))); Z=np.zeros_like(X)
for i in range(30):
    k=R.normal(0,1,2)*R.choice([3,6,12,26]); Z+=np.sin(k[0]*X+k[1]*Y+R.uniform(0,6.28))/(np.linalg.norm(k)+2)
Z=Z/np.abs(Z).max()*.011; w=Y+.10*X+.02*np.sin(X*7)+.012*np.sin(X*17+Y*5); rip=np.sin(w*150)+.3*np.sin(w*300+1); Z+=rip*.0021*(.55+.45*np.sin(X*3+Y*4))
d2=np.maximum(np.abs(X*math.cos(YAW)+Y*math.sin(YAW))-.128,np.abs(-X*math.sin(YAW)+Y*math.cos(YAW))-.093); near=np.clip(d2/.07,0,1); near=near*near*(3-2*near); Z=Z*near+.005*np.exp(-((d2-.013)/.013)**2)*(d2>-.03)
Z-=np.clip(Y-.55,0,9)**1.5*.10
ny,nx=X.shape; idx=np.arange(nx*ny).reshape(ny,nx); f=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4); mesh('sand',np.stack([X,Y,Z],-1).reshape(-1,3),f,sd)
mesh('beach',[(-9,1.7,-.12),(9,1.7,-.12),(14,5.2,-.5),(-14,5.2,-.5)],[(0,1,2,3)],sd,False)
wa=M('sea'); wc=wa.coord((1,3.2,1)); wa.p(Base_Color=(.012,.045,.06,1),Roughness=.08,IOR=1.33,Normal=wa.bump(wa.math('ADD',wa.noise(wc,1.6,5,.6),wa.math('MULTIPLY',wa.noise(wc,.4,3),2)),.8,.25)); mesh('sea',[(-400,4.6,-.46),(400,4.6,-.46),(400,900,-.46),(-400,900,-.46)],[(0,1,2,3)],wa,False)
fo=M('foam'); fo.p(Base_Color=(.85,.85,.82,1),Roughness=.7); al=fo.ramp(fo.noise(fo.coord((1.2,5,1)),2.2,6,.65),[(.47,(0,0,0)),(.56,(1,1,1))]); fo.p(Alpha=al)
for y,ww in((4.75,.35),(6.6,.25),(9.5,.3)): mesh('fm',[(-14,y,-.445),(14,y+.6,-.445),(14,y+.6+ww,-.445),(-14,y+ww,-.445)],[(0,1,2,3)],fo,False)
# dune grass
gm=M('mar'); gm.p(Base_Color=gm.ramp(gm.noise(gm.coord((1,1,1)),6,2),[(.35,(.16,.17,.06)),(.65,(.42,.35,.17))]),Roughness=.5); tl=gm.n('BsdfTranslucent',{'Color':(.5,.45,.16,1)}); gm.set(gm.out.inputs[0],gm.n('MixShader',{0:.35,1:gm.b.outputs[0],2:tl.outputs[0]}))
G=Soup()
def tuft(cx,cy,cz,k,h):
    for i in range(k):
        a=R.uniform(0,6.28); L=h*R.uniform(.5,1.1); b=L*R.uniform(.15,.7); p=np.array([cx+R.normal(0,.03),cy+R.normal(0,.03),cz]); d=np.array([math.cos(a)+.45,math.sin(a),0]); s=np.array([-math.sin(a),math.cos(a),0])*.0019; t=np.linspace(0,1,9); c=p+np.outer(b*t**2.2,d)+np.outer(L*(t-.28*t**3),[0,0,1]); wd=(1-t**1.5)[:,None]
        G.add(np.concatenate([c-s*wd,c+s*wd]),[(j,j+1,j+10,j+9) for j in range(8)])
for c in [(.24,.52,-.01,70,.42),(.36,.62,-.01,80,.46),(.13,.72,-.02,50,.36),(-.44,.70,-.02,80,.42),(.55,.55,-.01,80,.45),(-.62,.62,-.02,70,.40)]: tuft(*c)
G.obj('grass',gm)
# driftwood, shells and pebbles
dw=wood('drift',(.16,.13,.10),(.34,.29,.24),(.52,.46,.39),(.7,.9)); t=np.linspace(0,1,40); pts=np.stack([-.36+.40*t,.40+.05*np.sin(t*3),.012+.016*np.sin(t*5)],1); rv,rf=tube(pts,.017*(1-.55*t)+.0025*np.sin(t*23),14); mesh('dw',rv,rf,dw)
pb=[]
for i in range(26):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1,location=(R.uniform(-.55,.55),R.uniform(.12,.55),.001)); o=bpy.context.object; s=R.uniform(.004,.012); o.scale=(s,s*R.uniform(.6,1),s*.5); o.rotation_euler=(0,0,R.uniform(0,3)); m=M('pb'); c=R.uniform(.10,.5); m.p(Base_Color=(c,c*.93,c*.86,1),Roughness=.5); o.data.materials.append(m.m); bpy.ops.object.shade_smooth()
sun((-.78,.50,.36),(1,.68,.38),6.0,math.radians(2.0))
render('shore',2.0,-.25)
