from common import *
world('forest',4.2,float(os.environ.get('ROT','0.6')))
oak=wood('oak',(.23,.125,.062),(.42,.265,.15),(.56,.39,.24),(.34,.55))
planks(oak,-1.1,1.1,-1.05,.62,.17)
wall=M('wall'); wall.p(Base_Color=(.80,.77,.72,1),Roughness=.9)
# room shell with big window in back wall (left of centre) and in left wall
def wallwin(axis,pos,a0,a1,win,z0,z1,H=2.6,base=-.75):
    wa,wb=win
    def b(u0,u1,v0,v1):
        if axis=='y': box('w',(u1-u0,.12,v1-v0),((u0+u1)/2,pos,(v0+v1)/2),wall,0)
        else: box('w',(.12,u1-u0,v1-v0),(pos,(u0+u1)/2,(v0+v1)/2),wall,0)
    b(a0,wa,base,H); b(wb,a1,base,H); b(wa,wb,base,z0); b(wa,wb,z1,H)
wallwin('y',2.3,-2,3,(-1.05,.62),-.22,1.6)
wallwin('x',-1.9,-3,2.4,(-1.3,1.6),-.2,1.7)
box('wr',(.1,6,3.4),(3,-.4,.9),wall,0); box('wf',(5.2,.1,3.4),(.5,-3.2,.9),wall,0); box('ceil',(5.4,6,.1),(.5,-.4,2.6),wall,0)
fl=wood('floor',(.18,.1,.05),(.3,.18,.1),(.4,.26,.16)); box('floor',(5.4,6,.05),(.5,-.4,-.78),fl,0)
fr=M('frame'); fr.p(Base_Color=(.86,.84,.80,1),Roughness=.4)
for x in (-1.05,-.215,.62): box('f',(.045,.06,1.86),(x,2.27,.69),fr,.006)
for z in (-.22,.38,1.0,1.6): box('f',(1.7,.05,.04),(-.215,2.27,z),fr,.006)
box('sill',(1.9,.22,.035),(-.215,2.2,-.24),fr,.006)
for y in (-1.3,-.33,.63,1.6): box('f',(.06,.045,1.9),(-1.88,y,.75),fr,.006)
# sheer linen curtains
cur=M('linen'); cur.p(Base_Color=(.9,.87,.80,1),Roughness=.9)
tr=cur.n('BsdfTranslucent',{'Color':(.95,.91,.83,1)}); ms=cur.n('MixShader',{0:.6,1:cur.b.outputs[0],2:tr.outputs[0]}); cur.set(cur.out.inputs[0],ms)
def curtain(x0,x1,y,folds,seed):
    n,k=260,16; u=np.linspace(0,1,n); z=np.linspace(-.72,1.9,k); r=np.random.default_rng(seed); ph=r.uniform(0,6,4)
    g=np.sin(u*folds*6.28+ph[0])*.05+np.sin(u*folds*2.3*6.28+ph[1])*.014
    v=[(x0+(x1-x0)*a+.01*math.sin(zz*2+a*9),y+gg*(1+.12*zz),zz) for zz in z for a,gg in zip(u,g)]
    mesh('cur',v,[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(k-1) for i in range(n-1)],cur)
curtain(-1.45,-.86,2.12,7,1); curtain(.40,1.05,2.12,7,2)
# stoneware vase with olive branches
st=M('stone'); sp=st.noise(st.coord((1,1,1)),260,2,.5); st.p(Base_Color=st.mix(st.ramp(sp,[(.60,(0,0,0)),(.68,(1,1,1))]),(.74,.70,.63),(.30,.24,.19)),Roughness=.55,Normal=st.bump(st.noise(st.coord((3,3,60)),6,3),.12,.002))
V=(.185,.43,0)
lathe('vase',[(0,0),(.052,0),(.058,.004),(.078,.04),(.086,.08),(.078,.125),(.05,.165),(.030,.19),(.028,.215),(.035,.232),(.032,.233),(.024,.215),(.024,.19),(.045,.16),(.07,.12),(.0,.02)],st,V,96)
lf=M('leaf'); lf.p(Base_Color=lf.ramp(lf.noise(lf.coord((1,1,1)),14,2),[(.35,(.055,.085,.04)),(.65,(.16,.20,.11))]),Roughness=.5); t2=lf.n('BsdfTranslucent',{'Color':(.22,.3,.09,1)}); lf.set(lf.out.inputs[0],lf.n('MixShader',{0:.35,1:lf.b.outputs[0],2:t2.outputs[0]}))
bk=M('bark'); bk.p(Base_Color=(.14,.10,.065,1),Roughness=.85)
L,B=Soup(),Soup()
def leaf(p,d,l,w):
    d,a,b=basis(d); th=R.uniform(0,6.28); a,b=a*math.cos(th)+b*math.sin(th),b*math.cos(th)-a*math.sin(th); t=np.linspace(0,1,9); hw=w*np.sin(np.pi*t**.8)**.85
    c=np.array(p)+np.outer(t*l,d)+np.outer(-.18*l*t*t,b); v=np.concatenate([c-np.outer(hw,a)+np.outer(hw*.35,b),c,c+np.outer(hw,a)+np.outer(hw*.35,b)])
    L.add(v,[(k*9+i,k*9+i+1,(k+1)*9+i+1,(k+1)*9+i) for k in (0,1) for i in range(8)])
def branch(p,d,l,depth=0):
    n=16;t=np.linspace(0,1,n); d=np.array(d,float); d/=np.linalg.norm(d); w=R.normal(0,.05,3)
    pts=np.array(p)+np.outer(t*l,d)+np.outer(np.sin(t*4)*l*.5,w)+np.outer(-t**2*l*.22,[0,0,1]); B.add(*tube(pts,np.linspace(.0026,.0009,n)*(1 if depth==0 else .7),6))
    for s in np.linspace(.22,1,int(l/.016)):
        q=np.array([np.interp(s,t,pts[:,i]) for i in range(3)])
        for sg in(-1,1):
            _,a,b=basis(d); an=R.uniform(0,6.28); leaf(q,d*.8+(a*math.cos(an)+b*math.sin(an))*sg,R.uniform(.035,.056),R.uniform(.0055,.0085))
    if depth==0:
        for s in (.35,.55,.72): 
            q=[np.interp(s,t,pts[:,i]) for i in range(3)]; branch(q,d+R.normal(0,.55,3),l*.45,1)
for d,l in [((-.5,-.1,1),.40),((.35,.2,1),.42),((-.12,.3,1),.46),((.6,-.2,.75),.36),((-.8,.2,.62),.34)]: branch((V[0],V[1],.2),d,l)
L.obj('leaves',lf); B.obj('twigs',bk)
# books, left back
def book(x,y,z,w,d,h,col,rot):
    c=M('cover'); c.p(Base_Color=(*col,1),Roughness=.65,Normal=c.bump(c.noise(c.coord((1,1,1)),900,2),.15,.0006)); pg=M('pages'); pg.p(Base_Color=pg.ramp(pg.noise(pg.coord((2,2,900)),1,1),[(.3,(.62,.55,.43)),(.7,(.82,.76,.64))]),Roughness=.9)
    e=bpy.data.objects.new('e',None); link(e); e.location=(x,y,z); e.rotation_euler=(0,0,rot)
    for o in (box('c',(w,d,.003),(0,0,h-.0015),c,.001),box('c',(w,d,.003),(0,0,.0015),c,.001),box('c',(.004,d,h),(-w/2,0,h/2),c,.0015),box('p',(w-.008,d-.010,h-.006),(-.001,0,h/2),pg,.0005)): o.parent=e
book(-.24,.42,0,.25,.18,.030,(.20,.25,.24),1.85); book(-.235,.425,.030,.22,.155,.024,(.55,.42,.30),1.70)
cup=M('cup'); cup.p(Base_Color=(.80,.77,.71,1),Roughness=.3); lathe('cup',[(0,0),(.025,0),(.028,.003),(.037,.03),(.040,.07),(.0405,.072),(.038,.072),(.035,.03),(.0,.012)],cup,(-.225,.42,.054))
cf=M('tea'); cf.p(Base_Color=(.10,.035,.012,1),Roughness=.05); lathe('tea',[(0,0),(.0385,0)],cf,(-.225,.42,.054+.058))
sun((-1.0,-.12,.60),(1,.86,.68),5.0,math.radians(2.2))
render('morning',1.7,-.55)
