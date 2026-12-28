from common import *
world(color=(.010,.007,.006),strength=1)
wal=wood('walnut',(.028,.013,.007),(.085,.042,.022),(.17,.092,.05),(.22,.42),coat=.12)
planks(wal,-1.0,1.0,-1.0,.60,.2)
# soft key: a shaded lamp up to the left, slightly in front; warm fill from the hearth
panel('key',(.55,.55),(-1.05,-.35,1.15),(0,0,.05),(1,.74,.50),30)
panel('rim',(.9,.5),(.9,1.5,1.0),(0,0,.1),(1,.52,.24),9)
panel('fill',(1.6,1.2),(.9,-1.7,1.2),(0,0,.1),(.80,.66,.56),1.1)
wl=M('wall'); wl.p(Base_Color=(.10,.055,.04,1),Roughness=.9); box('bw',(5,.1,3),(0,2.9,.4),wl,0)
# candles
candle((.205,.40,0),.036,.125,6); candle((.115,.475,0),.031,.082,6); candle((.300,.47,0),.028,.170,6)
# fir garland lying along the back of the table
nm,sm=pine_mats((.010,.034,.016),(.04,.10,.045)); N,T=Soup(),Soup()
for x in np.linspace(-.62,.62,30):
    y=.50+.035*math.sin(x*9)+R.normal(0,.02)
    if .02<x<.36: y+=.05
    pine((x,y,.015+R.uniform(0,.03)),(R.choice([-1,1])*R.uniform(.6,1),-R.uniform(.05,.75),R.uniform(.05,.5)),R.uniform(.14,.22),N,T,.3)
N.obj('needles',nm); T.obj('stems',sm)
# red berries
br=M('berry'); br.p(Base_Color=(.32,.008,.010,1),Roughness=.18,Coat_Weight=.5); s=[]
from bpy import ops
for i in range(44):
    c=np.array([R.uniform(-.55,.05),.45+R.normal(0,.03),.03+R.uniform(0,.03)])
    ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=R.uniform(.0055,.0078),location=c); o=bpy.context.object; o.data.materials.append(br.m); ops.object.shade_smooth()
# fairy lights threaded through the garland, and a tree far behind (bokeh)
ball_lights([(x,.455+.03*math.sin(x*13)+R.normal(0,.012),.035+R.uniform(0,.045)) for x in np.linspace(-.6,.6,26)],(1,.60,.25),55,.0032)
tr=[]; 
for i in range(150):
    h=R.uniform(0,1); a=R.uniform(0,6.28); r=.75*(1-h)*R.uniform(.7,1); tr.append((-.62+r*math.cos(a),2.0+r*math.sin(a)*.5,-.55+h*1.7))
ball_lights(tr,(1,.58,.24),70,.0055,'tree'); ball_lights([tuple(np.array(p)+R.normal(0,.05,3)) for p in tr[::7]],(1,.12,.07),40,.007,'treer')
N2,T2=Soup(),Soup()
for i in range(420):
    h=R.uniform(0,1); a=R.uniform(0,6.28); r=.72*(1-h); pine((-.62+r*.6*math.cos(a),2.0+r*.35*math.sin(a),-.6+h*1.7),(math.cos(a),math.sin(a)*.6,-.15),.22,N2,T2,.2,False,.034,120)
N2.obj('n2',nm); T2.obj('s2',sm)
# hearth glow, right, far back
hb=M('brick'); hb.p(Base_Color=(.16,.07,.045,1),Roughness=.9)
box('hearth',(1.1,.3,.7),(.78,2.72,.42),hb,.01); box('hl',(.18,.3,1.6),(.32,2.72,-.1),hb,.01); box('hr',(.18,.3,1.6),(1.24,2.72,-.1),hb,.01)
fm=emis('fire',(1,.32,.06),1); nz=fm.noise(fm.coord((5,5,2.2)),1,3); sx=fm.n('SeparateXYZ',{0:fm.n('TexCoord').outputs['Object']}); gr=fm.n('MapRange',{0:sx.outputs[2],1:-.5,2:.05,3:1.,4:0.},clamp=True); fm.p(Emission_Strength=fm.math('MULTIPLY',fm.math('POWER',gr.outputs[0],1.6),fm.math('MULTIPLY',fm.math('POWER',nz,4),34))); mesh('fire',[(.4,2.78,-.5),(1.16,2.78,-.5),(1.16,2.78,.08),(.4,2.78,.08)],[(0,1,2,3)],fm,False)
render('evening',1.6,.15)
