import struct,random,os,re
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def nn(s):
    m=re.match(r'([A-G])([#b]?)(-?\d)',s); return N[m[1]]+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)
def chord(c):
    m=re.match(r'([A-G][#b]?)(m?)(5?)',c); r=nn(m[1]+'3')%12; return r,([0,7,12] if m[3] else [0,3,7] if m[2] else [0,4,7])
class Song:
    def __init__(s,name,bpm): s.name=name;s.bpm=bpm;s.ev=[];s.R=random.Random(5);s.ch=0;s.prog=[]
    def inst(s,prog,vol,pan=64,rev=45,cho=10):
        c=s.ch; s.ch+=1
        if s.ch==9: s.ch=10
        s.prog.append((c,prog,vol,pan,rev,cho)); return c
    def note(s,c,t,p,d,v): 
        h=s.R.uniform(-.008,.008); v=max(1,min(127,int(v+s.R.uniform(-6,6)))); s.ev.append((max(0,t+h),c,p,max(.05,d),v))
    def mel(s,c,t,txt,v=100,leg=.92,tr=0,dbl=None):
        for bar in txt.split('|'):
            t0=t
            for tok in bar.split():
                p,d=tok.split(':'); d=float(d)
                if p!='r':
                    acc=8 if (t-t0)%2==0 else 0
                    s.note(c,t,nn(p)+tr,d*leg,v+acc)
                    if dbl is not None: s.note(c,t,nn(p)+tr+dbl,d*leg,v-18)
                t+=d
            assert abs(t-t0-4)<1e-6,(s.name,bar,t-t0)
        return t
    def drum(s,t,pat,key,v,step=.25):
        for i,ch in enumerate(pat):
            if ch!='.': s.note(9,t+i*step,key,.1,v*{'x':1,'X':1.18,'o':.62,'-':.4}[ch])
    def comp(s,c,t,ch,pat,v,octv=4,step=.25,dur=.4,inv=0):
        r,iv=chord(ch); ps=sorted([r+i+12*(octv+1) for i in iv]); ps=[p-12 if p>12*(octv+1)+9 else p for p in ps]
        for i,x in enumerate(pat):
            if x!='.': 
                for p in ps: s.note(c,t+i*step,p,dur,v*{'x':1,'X':1.2,'o':.65}[x])
    def bass(s,c,t,ch,pat,v,octv=2,step=.25,dur=.4):
        r,iv=chord(ch); b=r+12*(octv+1)
        if b>12*(octv+1)+8: b-=12
        mp={'x':0,'o':7,'8':12,'3':iv[1] if len(iv)>1 else 4}
        for i,x in enumerate(pat):
            if x!='.': s.note(c,t+i*step,b+mp[x],dur,v)
    def arp(s,c,t,ch,seq,v,octv=4,step=.25,dur=.24):
        r,iv=chord(ch); 
        for i,x in enumerate(seq):
            if x!='.': q=int(x); s.note(c,t+i*step,r+12*(octv+1)+iv[q%3]+12*(q//3),dur,v)
    def pad(s,c,t,ch,v,octv=4,d=3.95):
        r,iv=chord(ch)
        for i in iv: 
            p=r+i+12*(octv+1); s.note(c,t,p-12 if p>12*(octv+1)+11 else p,d,v)
    def write(s,beats,path):
        T=480; tr=[]; ev=[]
        for c,p,vol,pan,rev,cho in s.prog:
            ev+=[(0,0,bytes([0xC0|c,p])),(0,0,bytes([0xB0|c,7,vol])),(0,0,bytes([0xB0|c,10,pan])),(0,0,bytes([0xB0|c,91,rev])),(0,0,bytes([0xB0|c,93,cho]))]
        ev+=[(0,0,bytes([0xB9,7,112])),(0,0,bytes([0xB9,91,28]))]
        for k in range(3):
            for t,c,p,d,v in s.ev:
                if k==2 and t>4: continue
                a=int((t+k*beats)*T); ev.append((a,2,bytes([0x90|c,p,v]))); ev.append((a+int(d*T),1,bytes([0x80|c,p,0])))
        ev.sort(key=lambda e:(e[0],e[1])); 
        def vl(n):
            o=[n&127]; n>>=7
            while n: o.append(128|(n&127)); n>>=7
            return bytes(o[::-1])
        d=vl(0)+b'\xff\x51\x03'+struct.pack('>I',int(6e7/s.bpm))[1:]; l=0
        for t,_,b in ev: d+=vl(t-l)+b; l=t
        d+=vl(960)+b'\xff\x2f\x00'
        open(path,'wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,T)+b'MTrk'+struct.pack('>I',len(d))+d)
K,S,H,OH,CL,CR,RD=36,38,42,46,39,49,51

def menu_piedra():
    """Ritmo de tribu: tambores de tronco, sonajas, canto grave y una flauta de cana suelta. Sin melodia alegre."""
    s=Song('menu_piedra',92); tk=s.inst(116,120,60,60); tm=s.inst(117,108,44,50); wb=s.inst(115,78,90,35); vo=s.inst(53,92,64,75); dr=s.inst(43,88,64,40); fl=s.inst(77,84,80,95); kb=s.inst(108,84,40,55)
    t=0
    for sec in range(6):
        for i in range(4):
            b=t+i*4
            # tambor grande y toms: patron de 2 compases que responde
            for k,x in enumerate('X..x..X.x..x....' if i%2==0 else 'X..x..X.x.x.xxx.'):
                if x!='.': s.note(tk,b+k*.25,38 if x=='X' else 43,.5,112 if x=='X' else 88)
            for k,x in enumerate('..a..b..a.b...a.' if i%2==0 else '..a..b..a.b.ab.b'):
                if x!='.': s.note(tm,b+k*.25,{'a':50,'b':45}[x],.3,84)
            s.drum(b,'x.-xx.-xx.-xx.-x',70,58); s.drum(b,'....x.......x...',64,78)
            if sec%3: 
                for k,x in enumerate('x..x..x...x.x...'):
                    if x!='.': s.note(wb,b+k*.25,62 if k%3 else 57,.2,66)
            s.note(dr,b,33,3.9,78); s.note(dr,b,40,3.9,56)
            # canto de la tribu: "hu, hu" en grave
            if sec in(1,2,4,5):
                for q,p in ((0,45),(1.5,45),(2,48 if i%2 else 43)):
                    for o in (0,7): s.note(vo,b+q,p+o,.42,92-o*3)
            if sec in(2,3,5):
                for k,x in enumerate('0..2..1...3.2...'):
                    if x!='.': s.note(kb,b+k*.25,[57,60,62,64][int(x)],.5,76)
        if sec in(1,3,4): s.mel(fl,t,'E5:3 D5:.5 E5:.5|A4:3 r:1|G5:1.5 E5:.5 D5:2|A4:3.5 r:.5' if sec!=3 else 'A5:2 G5:1 E5:1|D5:3 r:1|C5:1 D5:1 E5:2|A4:3.5 r:.5',84)
        s.drum(t+15,'xxXX',43,96); t+=16
    return s,t
os.makedirs('mid',exist_ok=True)
s,b=menu_piedra(); s.write(b,'mid/menu_piedra.mid'); print(b*60/s.bpm)
