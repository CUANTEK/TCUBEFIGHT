import subprocess,numpy as np,sys,re,json
import os
SEC=float(os.getenv("SEC","8")); CUT=float(os.getenv("CUT",".6"))
key,f,start,maxlen=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]); LU=float(sys.argv[5]) if len(sys.argv)>5 else -15; sr=44100
x=np.frombuffer(subprocess.run(['ffmpeg','-v','quiet','-i',f,'-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
h=sr//2; e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]); med=np.median(e)
a=max(int(start*2),next(i for i,v in enumerate(e) if v>med*.35)); b=len(e)-next(i for i,v in enumerate(e[::-1]) if v>med*CUT)
x=x[a*h:b*h]; cf=int(1.5*sr)
# punto de regreso en el que el sonido se parece mas al inicio (mismo pulso)
def env(s): 
    k=441; n=len(s)//k; q=np.abs(s[:n*k].mean(1)).reshape(n,k).mean(1); return np.maximum(0,np.diff(q))
E=env(x); T=int(SEC*100); head=E[:T]-E[:T].mean(); hi=min(len(E)-T,int(maxlen*100)); lo=int(hi*.72); best=None
for i in range(lo,hi):
    s=E[i:i+T]; s=s-s.mean(); c=(s*head).sum()/(np.linalg.norm(s)*np.linalg.norm(head)+1e-9)
    if best is None or c>best[0]: best=(c,i)
L=best[1]*441
t=np.linspace(0,1,cf)[:,None]; y=x[:L].copy(); y[:cf]=x[:cf]*np.sqrt(t)+x[L:L+cf]*np.sqrt(1-t)
wav=np.concatenate([y[-int(.05*sr):],y,y[:int(.5*sr)]])
def lufs(w):
    r=subprocess.run(['ffmpeg','-hide_banner','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-af','ebur128','-f','null','-'],input=w.astype(np.float32).tobytes(),capture_output=True).stderr.decode(); return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1])
g=10**((LU-lufs(wav))/20); wav=wav*g; pk=np.abs(wav).max(); lim=.84
if pk>lim: wav=np.where(np.abs(wav)>.6,np.sign(wav)*(.6+(lim-.6)*np.tanh((np.abs(wav)-.6)/(lim-.6))),wav)
out=f'/home/user/TCUBEFIGHT/public/assets/music/{key}.mp3'
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-b:a','128k','-map_metadata','-1',out],input=wav.astype(np.float32).tobytes())
print(f"  {key}: [0.05, {0.05+L/sr:.5f}],  // parecido {best[0]:.2f} pico {pk:.2f} lufs {lufs(wav)}")
