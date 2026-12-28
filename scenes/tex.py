import numpy as np; from PIL import Image
n=1024; rs=np.random.default_rng(4)
def noise(n,beta,seed,lo=1,hi=1e9):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1; a=k**-beta*((k>=lo)&(k<=hi)); a[0,0]=0
    z=np.fft.ifft2(a*np.exp(2j*np.pi*r.random((n,n)))).real; return z/z.std()
# paper surface: broad gentle handling dents + fine tooth
def ridged(seed,lo,hi): z=noise(n,1.6,seed,lo,hi); return -np.abs(z)
h=.9*noise(n,2.2,1,2,14)+.10*np.maximum(ridged(2,2,9)+.10,-.4)*2+.02*noise(n,.2,3,120,500)
def nrm(h,s): dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; v=np.stack([-dx,dy,np.ones_like(h)],-1); v/=np.linalg.norm(v,axis=-1,keepdims=True); return ((v*.5+.5)*255+.5).astype(np.uint8)
Image.fromarray(nrm(h,3.2)).save('app/img/paper-n.webp',quality=88)
# marbled paper (nonpareil comb): fine colour bands pulled into arches by combs
N=2048; y,x=np.mgrid[0:N,0:N]/N; T=2*np.pi
w1=.010*np.sin(T*(2*x+1*y)+.4)+.006*np.sin(T*(3*x-2*y)+2); w2=.012*np.sin(T*(1*x+2*y)+1)+.007*np.sin(T*(3*y-1*x))
X=x+w1; Y=y+w2
def comb(u,k,ph=0): d=np.abs((u*k+ph)%1-.5)*2; return 1-(1-d)**1.0 if False else np.exp(-(1-d)*2.6)       # cusp at each tine
Y=Y+.105*comb(X,18)                    # fine comb, one way
Y=Y-.060*comb(X+.012*np.sin(T*2*Y),6,.5)  # wide rake, back the other way
X2=X+.004*np.sin(T*18*Y)
v=Y*4+.10*np.sin(T*3*X)
pal=np.array([[22,44,74],[228,214,186],[142,40,34],[228,214,186],[28,74,86],[196,146,72],[18,34,58],[228,214,186],[196,104,60],[24,60,66]],float)
wd=np.array([.17,.05,.13,.035,.15,.07,.16,.045,.09,.10]); wd/=wd.sum(); ed=np.concatenate([[0],np.cumsum(wd)])
j=.012*noise(N//2,1.7,31,3,90).repeat(2,0).repeat(2,1); q=(v+j*.35)%1; k=np.clip(np.searchsorted(ed,q,side='right')-1,0,9); c=pal[k]
fl=noise(N//2,1.1,12,4,300).repeat(2,0).repeat(2,1); c=c*(1+.03*fl[...,None])
im=Image.fromarray(np.clip(c,0,255).astype(np.uint8)).resize((n,n),Image.LANCZOS); im.save('app/img/marble.webp',quality=80); im.save('shots/marble.png')
