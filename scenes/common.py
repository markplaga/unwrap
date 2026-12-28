import bpy, math, numpy as np, sys, os, json
from mathutils import Vector, Matrix, Euler
R=np.random.default_rng(7)
HD=os.path.join(bpy.utils.resource_path('LOCAL'),'datafiles/studiolights/world/')
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True
def link(o): S.collection.objects.link(o); return o
class M:
    """tiny node builder"""
    def __init__(s,name='m'):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED'); s.out=next(n for n in s.t.nodes if n.type=='OUTPUT_MATERIAL')
    def n(s,typ,inp=None,**kw):
        x=s.t.nodes.new('ShaderNode'+typ)
        for k,v in kw.items(): setattr(x,k,v)
        for k,v in (inp or {}).items(): s.set(x.inputs[k],v)
        return x
    def set(s,sock,v):
        if hasattr(v,'links') and hasattr(v,'node'): s.t.links.new(v,sock)
        elif hasattr(v,'outputs'): s.t.links.new(v.outputs[0],sock)
        else: sock.default_value=v
    def p(s,**kw):
        for k,v in kw.items(): s.set(s.b.inputs[k.replace('_',' ')],v)
        return s
    def coord(s,scale=(1,1,1),loc=(0,0,0),kind='Object',rand=False):
        c=s.n('TexCoord'); v=c.outputs[kind]
        if rand:
            oi=s.n('ObjectInfo'); mm=s.n('Math',{0:oi.outputs['Random'],1:37.0},operation='MULTIPLY'); cx=s.n('CombineXYZ',{0:mm,1:mm,2:mm}); v=s.n('VectorMath',{0:v,1:cx},operation='ADD').outputs[0]
        return s.n('Mapping',{'Vector':v,'Scale':scale,'Location':loc}).outputs[0]
    def noise(s,v,scale=5,detail=6,rough=.55,dist=0): return s.n('TexNoise',{'Vector':v,'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist}).outputs[0]
    def ramp(s,f,stops):
        r=s.n('ValToRGB',{'Fac':f}); e=r.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*c,1) if len(c)==3 else c
        return r.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        s.set(x.inputs[0],f); s.set(x.inputs[6],a if not isinstance(a,tuple) else (*a[:3],1)); s.set(x.inputs[7],b if not isinstance(b,tuple) else (*b[:3],1)); return x.outputs[2]
    def math(s,op,a,b=0,c=0): return s.n('Math',{0:a,1:b,2:c},operation=op).outputs[0]
    def bump(s,h,strength=.3,dist=.002,normal=None):
        b=s.n('Bump',{'Height':h,'Strength':strength,'Distance':dist})
        if normal is not None: s.set(b.inputs['Normal'],normal)
        return b.outputs[0]
def mesh(name,v,f,mat=None,smooth=True,uv=None):
    me=bpy.data.meshes.new(name); v=np.asarray(v,dtype=np.float32); me.from_pydata(v.tolist(),[],[list(map(int,q)) for q in f]); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    o=bpy.data.objects.new(name,me)
    if mat: me.materials.append(mat.m if isinstance(mat,M) else mat)
    return link(o)
def box(name,size,loc,mat,bevel=.002,rot=(0,0,0),seg=3):
    x,y,z=[q/2 for q in size]
    v=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o=mesh(name,v,f,mat,False); o.location=loc; o.rotation_euler=rot
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='NONE'
    return o
def lathe(name,prof,mat,loc=(0,0,0),n=64,closed=False):
    prof=np.array(prof); k=len(prof); a=np.linspace(0,2*np.pi,n,endpoint=False)
    v=np.concatenate([np.stack([prof[:,0]*np.cos(t),prof[:,0]*np.sin(t),prof[:,1]],1) for t in a])
    f=[(i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j+1,i*k+j+1) for i in range(n) for j in range(k-1)]
    o=mesh(name,v,f,mat); o.location=loc; return o
def emis(name,color,strength):
    m=M(name); m.p(Base_Color=(0,0,0,1),Emission_Color=(*color,1),Emission_Strength=strength); return m
def panel(name,size,loc,target,color,strength,cam=False):
    m=emis(name,color,strength); x,y=size[0]/2,size[1]/2
    o=mesh(name,[(-x,-y,0),(x,-y,0),(x,y,0),(-x,y,0)],[(0,3,2,1)],m,False)   # faces -z
    o.location=loc; d=Vector(target)-Vector(loc); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam
    if strength and name!='glow':
        q=Vector(loc)-Vector((0,0,.06)); r=q.length; om=size[0]*size[1]/r**2; q/=r; LIGHTS.append(dict(dir=[q.x,q.z,-q.y],color=[c*strength*om for c in color],angle=math.sqrt(om)*1.13))
    return o
def world(hdr=None,strength=1,rotz=0,color=(0,0,0),tint=None):
    t=W.node_tree; bg=next(n for n in t.nodes if n.type=='BACKGROUND'); bg.inputs[1].default_value=strength
    if hdr:
        e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(HD+hdr+'.exr'); c=t.nodes.new('ShaderNodeTexCoord'); m=t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value=(0,0,rotz)
        t.links.new(c.outputs['Generated'],m.inputs[0]); t.links.new(m.outputs[0],e.inputs[0]); out=e.outputs[0]
        if tint:
            x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*tint,1); t.links.new(out,x.inputs[6]); out=x.outputs[2]
        t.links.new(out,bg.inputs[0])
    else: bg.inputs[0].default_value=(*color,1)
LIGHTS=[]
def sun(direction,color,strength,angle):
    """direction = towards the light"""
    l=bpy.data.lights.new('sun','SUN'); l.energy=strength; l.color=color; l.angle=angle; o=link(bpy.data.objects.new('sun',l)); d=Vector(direction).normalized()
    o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); LIGHTS.append(dict(dir=[d.x,d.z,-d.y],color=[c*strength for c in color],angle=angle))
def wood(name,dark,mid,light,rough=(.32,.5),axis=0,scale=1.,coat=0.,spec=.4):
    m=M(name); sc=[1.2,14,14] if axis==0 else [14,1.2,14]
    base=m.coord(tuple(q*scale for q in ([.30,6,6] if axis==0 else [6,.30,6])),rand=True)
    warp=m.noise(base,1.6,3,.5)
    c2=m.n('VectorMath',{0:base,1:m.n('CombineXYZ',{0:0.,1:m.math('MULTIPLY',warp,1.6),2:0.})},operation='ADD').outputs[0]
    rings=m.n('TexWave',{'Vector':c2,'Scale':1.5,'Distortion':1.1,'Detail':4,'Detail Scale':.8,'Detail Roughness':.55},wave_type='BANDS',bands_direction='Y' if axis==0 else 'X',wave_profile='SAW').outputs[1]
    fine=m.noise(m.coord(tuple(q*scale for q in ([3,150,150] if axis==0 else [150,3,150])),rand=True),1,6,.65)
    pores=m.noise(m.coord(tuple(q*scale for q in ([9,420,420] if axis==0 else [420,9,420])),rand=True),1,2,.5)
    pr=m.ramp(pores,[(.30,(0,0,0)),(.42,(1,1,1))])
    f=m.math('ADD',m.math('MULTIPLY',rings,.42),m.math('MULTIPLY',fine,.62))
    col=m.ramp(f,[(.18,dark),(.5,mid),(.82,light)])
    oi=m.n('ObjectInfo'); hs=m.n('HueSaturation',{'Color':col,'Value':m.math('ADD',.86,m.math('MULTIPLY',oi.outputs['Random'],.26))}).outputs[0]
    col=m.mix(m.math('SUBTRACT',1,pr),hs,tuple(q*.55 for q in dark))
    big=m.noise(m.coord((3,3,3)),1.5,4,.6)
    rg=m.math('ADD',rough[0],m.math('MULTIPLY',m.math('ADD',m.math('MULTIPLY',fine,.5),m.math('MULTIPLY',big,.5)),(rough[1]-rough[0])*1.6))
    m.p(Base_Color=col,Roughness=rg,Specular_IOR_Level=spec,Coat_Weight=coat,Coat_Roughness=.25)
    h=m.math('ADD',m.math('MULTIPLY',pr,.6),m.math('MULTIPLY',fine,.5))
    m.p(Normal=m.bump(h,.22,.0012)); return m
def planks(mat,x0,x1,y0,y1,w,axis=0,th=.035,gap=.0012,top=0):
    """boards running along axis; top at z=top"""
    a0,a1=(y0,y1) if axis==0 else (x0,x1); n=max(1,round((a1-a0)/w)); w=(a1-a0)/n
    for i in range(n):
        c=a0+w*(i+.5)
        if axis==0: box(f'pl{i}',(x1-x0,w-gap,th),((x0+x1)/2,c,top-th/2),mat,.0016)
        else: box(f'pl{i}',(w-gap,y1-y0,th),(c,(y0+y1)/2,top-th/2),mat,.0016)
def tube(pts,rad,n=6):
    pts=np.asarray(pts,float); rad=np.broadcast_to(rad,(len(pts),)); t=np.gradient(pts,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
    ref=np.array([.13,.31,.94]); u=np.cross(t,ref); u/=np.linalg.norm(u,axis=1)[:,None]+1e-9; w=np.cross(t,u); a=np.linspace(0,2*np.pi,n,endpoint=False)
    v=(pts[:,None]+rad[:,None,None]*(np.cos(a)[None,:,None]*u[:,None]+np.sin(a)[None,:,None]*w[:,None])).reshape(-1,3)
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(pts)-1) for j in range(n)]; return v,f
class Soup:
    def __init__(s): s.v=[];s.f=[];s.k=0
    def add(s,v,f): v=np.asarray(v); s.v.append(v); s.f+= [tuple(i+s.k for i in q) for q in f]; s.k+=len(v)
    def obj(s,name,mat,smooth=True): return mesh(name,np.concatenate(s.v),s.f,mat,smooth)
def basis(d):
    d=np.asarray(d,float); d/=np.linalg.norm(d); r=np.array([0,0,1.]) if abs(d[2])<.95 else np.array([1.,0,0]); a=np.cross(d,r); a/=np.linalg.norm(a); return d,a,np.cross(a,d)
def pine(base,dirn,length,needles,stems,droop=.25,sub=True,nl=.028,dens=520):
    """fir sprig: a stem with flat-ish needles"""
    d,a,b=basis(dirn); n=14; t=np.linspace(0,1,n); wob=R.normal(0,.006,3)
    pts=np.array(base)+np.outer(t*length,d)+np.outer(-(t**2)*droop*length,[0,0,1])+np.outer(np.sin(t*5)*1,wob)
    stems.add(*tube(pts,np.linspace(.0019,.0007,n),5))
    k=int(dens*length/.2)
    tt=R.uniform(.04,1,k); P=np.stack([np.interp(tt,t,pts[:,i]) for i in range(3)],1); th=R.uniform(0,2*np.pi,k)
    side=np.outer(np.cos(th),a)+np.outer(np.sin(th)*.55+.22,b); side/=np.linalg.norm(side,axis=1)[:,None]
    nd=side*.86+d*R.uniform(.35,.75,k)[:,None]; nd/=np.linalg.norm(nd,axis=1)[:,None]
    L=nl*(1-.55*tt**3)*R.uniform(.75,1.1,k); wv=np.cross(nd,R.normal(size=(k,3))); wv/=np.linalg.norm(wv,axis=1)[:,None]
    r=.00075
    q=np.stack([P-wv*r,P+wv*r,P+nd*L[:,None]*.6+wv*r*.9,P+nd*L[:,None],P+nd*L[:,None]*.6-wv*r*.9],1).reshape(-1,3)
    needles.add(q,[(5*i,5*i+1,5*i+2,5*i+3,5*i+4) for i in range(k)])
    if sub and length>.09:
        for s in np.linspace(.18,.8,int(length/.032)):
            for sg in (-1,1):
                p=[np.interp(s,t,pts[:,i]) for i in range(3)]; pine(p,d*.75+a*sg*.75+b*R.uniform(-.1,.2),length*.42*(1.1-s),needles,stems,droop,False,nl*.9,dens)
def pine_mats(dark=(.012,.045,.02),light=(.05,.13,.05)):
    m=M('needle'); m.p(Base_Color=m.ramp(m.noise(m.coord((1,1,1)),30,2),[(.35,dark),(.65,light)]),Roughness=.42,Specular_IOR_Level=.5)
    s=M('stem'); s.p(Base_Color=(.09,.05,.025,1),Roughness=.8); return m,s
def candle(loc,r,h,strength=26,lit=True,glass=False):
    wax=M('wax'); wax.p(Base_Color=(.82,.74,.6,1),Roughness=.42,Subsurface_Weight=.8,Subsurface_Radius=(.03,.014,.006),Subsurface_Scale=.6)
    prof=[(0,0),(r*.98,0),(r,.002),(r,h-.004),(r*.985,h),(r*.93,h+.0006),(r*.86,h-.003),(r*.7,h-.007),(r*.35,h-.009),(0,h-.009)]
    c=lathe('candle',prof,wax,loc); x,y,z=loc
    wk=M('wick'); wk.p(Base_Color=(.01,.008,.006,1)); wv,wf=tube([(x,y,z+h-.01),(x+.0006,y,z+h),(x+.0018,y,z+h+.006)],.0008); mesh('wick',wv,wf,wk)
    if lit:
        t=np.linspace(0,1,24); fr=.0052*np.sin(np.pi*t**.62)**.9*(1-t*.25); fl=lathe('flame',np.stack([np.maximum(fr,1e-5),t*.03],1),emis('flame',(1,.50,.16),strength*30),(x+.0012,y,z+h+.0015),20)
    if glass:
        g=M('glass'); g.p(Base_Color=(1,1,1,1),Roughness=.02,Transmission_Weight=1,IOR=1.45); R0=r+.012; H=h+.05
        lathe('glass',[(0,.001),(R0-.002,.001),(R0,.004),(R0,H),(R0-.0011,H+.0008),(R0-.0022,H),(R0-.0022,.008),(R0-.006,.0065),(0,.0065)],g,loc)
def ball_lights(pts,color,strength,rad=.004,name='bulbs'):
    s=Soup()
    ico=[(0,0,1),(.89,0,.45),(.28,.85,.45),(-.72,.53,.45),(-.72,-.53,.45),(.28,-.85,.45),(.72,.53,-.45),(-.28,.85,-.45),(-.89,0,-.45),(-.28,-.85,-.45),(.72,-.53,-.45),(0,0,-1)]
    fc=[(0,1,2),(0,2,3),(0,3,4),(0,4,5),(0,5,1),(1,6,2),(2,7,3),(3,8,4),(4,9,5),(5,10,1),(2,6,7),(3,7,8),(4,8,9),(5,9,10),(1,10,6),(11,7,6),(11,8,7),(11,9,8),(11,10,9),(11,6,10)]
    for p in pts: s.add(np.array(ico)*rad+np.array(p),fc)
    return s.obj(name,emis(name,color,strength))
GIFT=(.24,.17,.11); YAW=math.radians(24)
def proxy():
    m=M('proxy'); m.p(Base_Color=(.5,.5,.5,1),Roughness=.5); o=box('PROXY',GIFT,(0,0,GIFT[2]/2),m,.003,(0,0,YAW)); return o
DIST=1.35; ELEV=math.radians(18); AIM=Vector((0,0,.115)); HF=math.radians(32.2)
def camera(fstop=2.0,focus=1.27):
    c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); o.location=AIM+DIST*Vector((0,-math.cos(ELEV),math.sin(ELEV))); o.rotation_euler=(AIM-o.location).to_track_quat('-Z','Y').to_euler()
    c.lens_unit='FOV'; c.angle=HF; c.clip_start=.02; c.dof.use_dof=True; c.dof.focus_distance=focus; c.dof.aperture_fstop=fstop; c.dof.aperture_blades=0; return o
def render(name,fstop=2.0,expo=0.,look='AgX - Medium High Contrast'):
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    mode=a[0] if a else 'test'; res=int(a[1]) if len(a)>1 else 512; spp=int(a[2]) if len(a)>2 else 48
    cam=camera(fstop); S.camera=cam; S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.samples=spp; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'
    cy.max_bounces=8; cy.diffuse_bounces=4; cy.glossy_bounces=4; cy.transmission_bounces=8; cy.transparent_max_bounces=12; cy.sample_clamp_indirect=6; cy.caustics_reflective=False; cy.caustics_refractive=False
    S.view_settings.view_transform='AgX'; S.view_settings.look=look; S.view_settings.exposure=expo
    S.render.resolution_x=S.render.resolution_y=res; S.render.resolution_percentage=100; S.render.use_persistent_data=False
    out=os.environ.get('OUT','out/'); os.makedirs(out,exist_ok=True); im=S.render.image_settings
    if mode=='test': proxy()
    if mode in('test','plate'):
        im.file_format='PNG'; im.color_depth='16' if mode=='plate' else '8'; S.render.filepath=out+f'{name}_{mode}.png'; bpy.ops.render.render(write_still=True)
    if mode=='env':
        cam.data.type='PANO'
        try: cam.data.panorama_type='EQUIRECTANGULAR'
        except Exception: cam.data.cycles.panorama_type='EQUIRECTANGULAR'
        cam.location=(0,0,.10); cam.rotation_euler=(math.pi/2,0,0); cam.data.dof.use_dof=False
        S.render.resolution_x=512; S.render.resolution_y=256; im.file_format='OPEN_EXR'; im.color_depth='32'; S.render.filepath=out+f'{name}_env.exr'; bpy.ops.render.render(write_still=True)
    json.dump(dict(lights=LIGHTS,exposure=expo,look=look),open(out+name+'.json','w'))
