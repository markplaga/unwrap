from common import *
world('sunrise',1.0,float(os.environ.get('ROT','2.0')))
old=wood('grey',(.10,.075,.055),(.24,.19,.145),(.38,.32,.26),(.6,.85),spec=.25)
planks(old,-1.0,1.0,-1.05,.50,.145,th=.04,gap=.006)
gm=M('grass'); gm.p(Base_Color=gm.ramp(gm.noise(gm.coord((1,1,1)),3,3),[(.3,(.030,.055,.016)),(.5,(.085,.115,.035)),(.72,(.24,.22,.085))]),Roughness=.5); tl=gm.n('BsdfTranslucent',{'Color':(.30,.34,.09,1)}); gm.set(gm.out.inputs[0],gm.n('MixShader',{0:.35,1:gm.b.outputs[0],2:tl.outputs[0]}))
so=M('soil'); so.p(Base_Color=(.05,.07,.02,1),Roughness=1); mesh('gr',[(-30,-6,-.62),(30,-6,-.62),(30,60,-.62),(-30,60,-.62)],[(0,1,2,3)],so,False)
def blades(n,x0,x1,y0,y1,h,w):
    p=np.stack([R.uniform(x0,x1,n),R.uniform(y0,y1,n),np.full(n,-.62)],1); a=R.uniform(0,6.28,n); L=h*R.uniform(.55,1.15,n); b=R.uniform(.15,.6,n)*L; d=np.stack([np.cos(a),np.sin(a),0*a],1); s=np.stack([-np.sin(a),np.cos(a),0*a],1)
    v=[]; 
    for t,ww in((0,1),(.4,.8),(.75,.5)): c=p+d*(b*t*t)[:,None]+np.array([0,0,1])*(L*t)[:,None]; v+=[c-s*w*ww,c+s*w*ww]
    v.append(p+d*b[:,None]+np.array([0,0,1])*(L*.96)[:,None]); v=np.stack(v,1).reshape(-1,3); f=[]
    for i in range(n): k=7*i; f+=[(k,k+1,k+3,k+2),(k+2,k+3,k+5,k+4),(k+4,k+5,k+6)]
    mesh('bl',v,f,gm)
blades(26000,-1.6,1.6,.62,3.2,.55,.0028); blades(26000,-5,5,3,10,.6,.006)
# wildflowers
def flowers(n,x0,x1,y0,y1,col,ctr,rad,h):
    P,C,ST=Soup(),Soup(),Soup(); pm=M('pet'); pm.p(Base_Color=(*col,1),Roughness=.6); t2=pm.n('BsdfTranslucent',{'Color':(*col,1)}); pm.set(pm.out.inputs[0],pm.n('MixShader',{0:.4,1:pm.b.outputs[0],2:t2.outputs[0]}))
    cm=M('ctr'); cm.p(Base_Color=(*ctr,1),Roughness=.8)
    for i in range(n):
        x,y=R.uniform(x0,x1),R.uniform(y0,y1); z=-.62+h*R.uniform(.8,1.25); lean=R.normal(0,.05,2); top=np.array([x+lean[0],y+lean[1],z]); ST.add(*tube([(x,y,-.62),(x+lean[0]*.4,y+lean[1]*.4,(z-.62)/2),top],.0014,5))
        d,a,b=basis((R.normal(0,.45),-.55+R.normal(0,.3),1)); m=13
        for j in range(m):
            q=j/m*6.28; u=a*math.cos(q)+b*math.sin(q); w=np.cross(d,u); hw=rad*.17
            P.add([top+u*rad*.15-w*hw*.5,top+u*rad*.15+w*hw*.5,top+u*rad*.7+w*hw+d*rad*.12,top+u*rad+d*rad*.02,top+u*rad*.7-w*hw+d*rad*.12],[(0,1,2,3,4)])
        k=10; ring=[top+(a*math.cos(q)+b*math.sin(q))*rad*.24+d*.001 for q in np.linspace(0,6.28,k,endpoint=False)]; C.add(ring+[top+d*rad*.16],[(i2,(i2+1)%k,k) for i2 in range(k)])
    P.obj('p',pm); C.obj('c',cm); ST.obj('s',gm)
flowers(16,-.6,.6,.58,.72,(.88,.87,.82),(.75,.42,.03),.019,.70); flowers(9,-.6,.6,.58,.74,(.45,.27,.66),(.2,.1,.2),.016,.74); flowers(120,-1.1,1.1,.75,2.2,(.86,.85,.80),(.75,.42,.03),.021,.66); flowers(90,-1.3,1.3,.7,2.6,(.42,.24,.62),(.2,.1,.2),.017,.72); flowers(50,-1.3,1.3,.8,2.6,(.80,.30,.16),(.1,.05,.02),.022,.70)
# trees far off: leaf clouds
lm=M('tl'); lm.p(Base_Color=lm.ramp(lm.noise(lm.coord((1,1,1)),.8,3),[(.3,(.03,.06,.015)),(.7,(.12,.16,.04))]),Roughness=.6); tt=lm.n('BsdfTranslucent',{'Color':(.35,.42,.07,1)}); lm.set(lm.out.inputs[0],lm.n('MixShader',{0:.45,1:lm.b.outputs[0],2:tt.outputs[0]}))
def cloud(c,rad,n,s=.09):
    p=R.normal(0,1,(n,3)); p/=np.linalg.norm(p,axis=1)[:,None]; p=p*R.uniform(.55,1,n)[:,None]*np.array(rad)+np.array(c); u=R.normal(size=(n,3)); w=np.cross(u,R.normal(size=(n,3))); u/=np.linalg.norm(u,axis=1)[:,None]; w/=np.linalg.norm(w,axis=1)[:,None]
    mesh('cl',np.stack([p-u*s,p+w*s*.5,p+u*s,p-w*s*.5],1).reshape(-1,3),[(4*i,4*i+1,4*i+2,4*i+3) for i in range(n)],lm)
for c,r in [((-4.5,15,2.2),(3,2,2.6)),((1.0,20,2.6),(3.4,2,3)),((6.5,16,2.4),(3.2,2,2.8)),((-9.5,18,3),(4,2,3.4)),((12,20,3),(4,2,4))]: cloud(c,r,7000,.12)
for c,r in [((-1.6,5.2,-.1),(1.3,.7,.75)),((1.5,6.0,-.1),(1.6,.8,.8)),((.1,8.5,0),(2.0,.8,.8)),((-3.6,7.5,0),(1.6,.8,1.1)),((3.9,8,0),(1.6,.8,1.1))]: cloud(c,r,9000,.045)
sun((-.80,.36,.46),(1,.72,.44),6.0,math.radians(1.6))
panel('sky',(3,3),(1.2,-1.8,2.8),(0,0,0),(.80,.90,1),.75)
render('garden',1.7,-.45)
