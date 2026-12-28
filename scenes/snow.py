from common import *
world('night',.0,0); 
t=W.node_tree; bg=next(n for n in t.nodes if n.type=='BACKGROUND')
g=t.nodes.new('ShaderNodeTexGradient'); c=t.nodes.new('ShaderNodeTexCoord'); m=t.nodes.new('ShaderNodeSeparateXYZ'); r=t.nodes.new('ShaderNodeValToRGB'); mm=t.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY_ADD'; mm.inputs[1].default_value=.5; mm.inputs[2].default_value=.5
for l in list(bg.inputs[0].links): t.links.remove(l)
t.links.new(c.outputs['Generated'],m.inputs[0]); t.links.new(m.outputs[2],mm.inputs[0]); t.links.new(mm.outputs[0],r.inputs[0]); e=r.color_ramp.elements
e[0].position=.46; e[0].color=(.10,.13,.20,1); e[1].position=.53; e[1].color=(.42,.36,.40,1); x=e.new(.62); x.color=(.20,.29,.48,1); x=e.new(.9); x.color=(.10,.18,.38,1)
t.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.62
sn=M('snow'); co=sn.coord((1,1,1)); fl=sn.noise(co,520,3,.7); lump=sn.noise(co,46,4,.6)
sp=sn.n('TexVoronoi',{'Vector':co,'Scale':1500}); 
sn.p(Base_Color=(.86,.89,.94,1),Roughness=.55,Subsurface_Weight=.55,Subsurface_Radius=(.010,.013,.018),Subsurface_Scale=.6,Specular_IOR_Level=.35,Normal=sn.bump(sn.math('ADD',sn.math('MULTIPLY',fl,.5),lump),.55,.0035))
# plank bench with a pillow of snow on it
old=wood('oldwood',(.05,.042,.036),(.12,.10,.088),(.21,.185,.165),(.6,.85))
planks(old,-1.2,1.2,-1.05,.46,.15,top=-.012)
def snowfield(x0,x1,y0,y1,z,n,amp,edge,name):
    X,Y=np.meshgrid(np.linspace(x0,x1,n),np.linspace(y0,y1,int(n*(y1-y0)/(x1-x0)))); Z=np.zeros_like(X)
    for i in range(26):
        k=R.normal(0,1,2)*R.choice([4,9,20,40]); Z+=np.sin(k[0]*X+k[1]*Y+R.uniform(0,6.28))/(np.linalg.norm(k)+3)
    Z=Z/np.abs(Z).max()*amp
    d2=np.maximum(np.abs(X*math.cos(YAW)+Y*math.sin(YAW))-.128,np.abs(-X*math.sin(YAW)+Y*math.cos(YAW))-.093); near=np.clip(d2/.05,0,1); near=near*near*(3-2*near)
    Z=Z*near                                 # settle flat under the parcel
    Z+= .006*np.exp(-((d2-.012)/.012)**2)*(d2>-.03)   # a soft lip where it was pressed in
    if edge: q=np.clip((y1-Y+.012*np.sin(X*17)+.008*np.sin(X*41))/.05,0,1); Z=Z+z-(1-np.sqrt(1-(1-q)**2))*.045
    else: Z=Z+z
    ny,nx=X.shape; idx=np.arange(nx*ny).reshape(ny,nx); f=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4)
    return mesh(name,np.stack([X,Y,Z],-1).reshape(-1,3),f,sn)
snowfield(-.95,.95,-1.05,.47,0,620,.006,True,'bench')
snowfield(-14,14,.8,26,-.62,160,.25,False,'ground')
# lantern
bl=M('iron'); bl.p(Base_Color=(.012,.012,.013,1),Roughness=.45,Metallic=.6); LX,LY=.215,.33
for a in(-1,1):
    for b in(-1,1): box('p',(.006,.006,.15),(LX+a*.042,LY+b*.042,.09),bl,.001)
box('b',(.098,.098,.012),(LX,LY,.010),bl,.002); box('t',(.098,.098,.008),(LX,LY,.168),bl,.002); lathe('roof',[(.066,.172),(.03,.200),(.017,.205),(.017,.222),(.0,.226)],bl,(LX,LY,0),4).rotation_euler=(0,0,math.pi/4)
rv,rf=tube([(LX-.02*math.cos(q)*1.2,LY,.226+.026*math.sin(q)) for q in np.linspace(0,math.pi,20)],.0018); mesh('ring',rv,rf,bl); lathe('cap',[(.064,.174),(.05,.193),(.03,.206),(.012,.212),(0,.213)],sn,(LX,LY,.002),40)
candle((LX,LY,.016),.024,.07,60)
panel('glow',(.05,.07),(LX-.03,LY-.052,.09),(-.1,-.3,.0),(1,.50,.18),0)
# firs with snow
nm,sm=pine_mats((.008,.022,.018),(.02,.05,.035)); 
def fir(x,y,h,seed):
    N,T,Q=Soup(),Soup(),Soup()
    for i in range(int(230*h/2)):
        k=R.uniform(.04,1); a=R.uniform(0,6.28); ln=.42*h*(1-k)*.8+.05; p=(x,y,-.6+k*h); d=(math.cos(a),math.sin(a),-.28); pine(p,d,ln,N,T,.18,False,.05,70)
        n=6; v,f=tube([(p[0]+d[0]*ln*s,p[1]+d[1]*ln*s,p[2]+d[2]*ln*s-.18*s*s*ln+.012) for s in np.linspace(.25,1,n)],np.array([.01,.028,.034,.03,.02,.006])*h/2.2,6); Q.add(v,f)
    N.obj('fn',nm); T.obj('ft',sm); Q.obj('fs',sn)
for a in [(-1.75,5.2,3.4),(-.95,8.6,3.6),(1.35,5.6,3.2),(2.5,4.6,3.0),(-3.1,6.4,3.8),(2.2,9.6,4),(-2.6,9,4)]: fir(*a,1)
# cabin windows a long way off
ck=M('cabin'); ck.p(Base_Color=(.05,.03,.02,1),Roughness=.9); box('cab',(3.2,2,1.5),(.25,8.9,.1),ck,0); box('roof',(3.7,2.6,.25),(.25,8.8,.98),sn,.05)
wn=emis('win',(1,.50,.17),7)
for x in(-.72,-.12,.72): box('win',(.30,.02,.42),(x,7.88,.02),wn,0)
ball_lights([(x,7.6,.50-.05*math.cos(x*6)) for x in np.linspace(-1.5,1.9,26)],(1,.6,.25),60,.014)
panel('moon',(1.6,1.6),(-1.6,-1.3,2.6),(0,0,0),(.66,.78,1),1.7)
panel('porch',(.5,.5),(-1.25,-.75,.95),(0,0,.05),(1,.58,.28),5.5)
render('snow',1.7,.30)
