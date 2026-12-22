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
def menu():
    s=Song('menu',126); lead=s.inst(11,98,58,60); piz=s.inst(45,92,74,50); uk=s.inst(24,74,38,40); bs=s.inst(32,104,64,15); br=s.inst(61,82,86,50); fl=s.inst(73,80,60,60); st=s.inst(48,58,64,70); mar=s.inst(12,84,90,45)
    A='E5:.5 G5:.5 r:.5 G5:.5 A5:.5 G5:.5 E5:1|C5:.5 E5:.5 r:.5 E5:.5 D5:.5 C5:.5 A4:1|A4:.5 C5:.5 r:.5 F5:.5 E5:.5 D5:.5 C5:1|D5:.5 D5:.5 r:.5 E5:.5 D5:1 G4:1|E5:.5 G5:.5 r:.5 G5:.5 A5:.5 G5:.5 E5:1|C5:.5 E5:.5 r:.5 A5:.5 G5:.5 E5:.5 D5:1|F5:.5 A5:.5 r:.5 G5:.5 F5:.5 E5:.5 D5:1|G5:.5 F5:.5 E5:.5 D5:.5 C5:1 r:1'
    B='A5:1.5 G5:.5 F5:1 A5:1|G5:1.5 F5:.5 D5:2|G5:1.5 F5:.5 E5:1 G5:1|E5:1.5 D5:.5 C5:2|A4:.5 C5:.5 F5:.5 A5:.5 G5:1 F5:1|B4:.5 D5:.5 G5:.5 B5:.5 A5:1 G5:1|C6:1.5 G5:.5 E5:1 G5:1|r:1 G5:.5 A5:.5 B5:.5 A5:.5 G5:1'
    cA='C Am F G C Am F G'.split(); cB='F G Em Am F G C G'.split(); t=0
    for sec in 'AaBa':
        cs=cB if sec=='B' else cA
        if sec=='A': s.mel(lead,t,A,100); s.mel(piz,t,A,88,.5)
        elif sec=='a': s.mel(fl,t,A,92); s.mel(lead,t,A,84,tr=12); s.mel(mar,t,A,92,.6)
        else: s.mel(br,t,B,92,.85); s.mel(lead,t,B,70,tr=12); s.mel(fl,t,B,76)
        for i,c in enumerate(cs):
            b=t+i*4; s.comp(uk,b,c,'X..xX.x.X..xX.xx',72,dur=.22); s.bass(bs,b,c,'x..x..x.x..xo.8.',98,dur=.45)
            s.drum(b,'X..x..x.X..x..x.',K,100); s.drum(b,'....X.......X...',S,88); s.drum(b,'....x.......x..x',CL,92); s.drum(b,'x-o-x-o-x-o-x-o-',H,60); s.drum(b,'o-x-o-x-o-x-o-x-',70,46)
            if sec!='A': s.pad(st,b,c,54); s.arp(mar,b,c,'0.2.3.2.4.3.2.1.',56)
            if sec=='a' and i%2: s.comp(br,b,c,'......X.X.......',88,dur=.2)
        s.drum(t+28,'............xxXX',S,96); s.drum(t,'X',CR,80); t+=32
    return s,t
def piedra():
    s=Song('piedra',112); fl=s.inst(75,104,58,75); mar=s.inst(12,104,44,40); kal=s.inst(108,92,88,45); bs=s.inst(32,106,64,20); ch=s.inst(52,70,64,85); xy=s.inst(13,82,96,40); oc=s.inst(79,84,70,70)
    A='A4:1.5 C5:.5 D5:1 E5:1|G5:.5 E5:.5 D5:.5 C5:.5 A4:2|G4:1.5 A4:.5 C5:1 D5:1|E5:.5 D5:.5 C5:.5 G4:.5 A4:2|A5:1.5 G5:.5 E5:1 D5:1|C5:.5 D5:.5 F5:.5 D5:.5 C5:2|D5:1 E5:.5 G5:.5 E5:.5 D5:.5 B4:1|A4:3 r:1'
    B='A4:.5 A4:.25 C5:.25 E5:.5 D5:.5 C5:.5 D5:.5 E5:1|r:2 A5:.5 G5:.5 E5:1|G4:.5 G4:.25 B4:.25 D5:.5 E5:.5 D5:.5 B4:.5 G4:1|r:2 G5:.5 E5:.5 D5:1|F4:.5 F4:.25 A4:.25 C5:.5 D5:.5 C5:.5 A4:.5 F4:1|r:1 C5:.5 D5:.5 F5:.5 G5:.5 A5:1|G5:.5 E5:.5 D5:.5 E5:.5 G5:.5 A5:.5 B5:1|A5:.5 r:.5 A5:.5 r:.5 A5:1 r:1'
    cA='Am Am G Am Am F G Am'.split(); cB='Am Am G G F F G Am'.split(); t=0
    for sec in 'AaBa':
        cs=cB if sec=='B' else cA
        if sec=='A': s.mel(fl,t,A,98)
        elif sec=='a': s.mel(fl,t,A,98); s.mel(oc,t,A,80,tr=0); s.mel(xy,t,A,66,.4,12)
        else: s.mel(mar,t,B,112,.6); s.mel(xy,t,B,86,.5,12)
        for i,c in enumerate(cs):
            b=t+i*4; s.arp(mar if sec!='B' else kal,b,c,'0.2.3.1.0.24.312',74 if sec!='B' else 60,4,dur=.3); s.arp(kal,b,c,'..3...4...3.5...',62); s.bass(bs,b,c,'x..x..x.x..x..o.',104,dur=.5)
            s.drum(b,'X..x..x.X..x....',41,118); s.drum(b,'....x..x....x.xx',45,98); s.drum(b,'X.......X.......',K,112); s.drum(b,'..x...x...x.x...',64,88); s.drum(b,'x...x..x..x.x...',63,76); s.drum(b,'x-o-x-o-x-o-x-o-',82,70); s.drum(b,'x..x..x...x.x...',75,62)
            if sec!='A': s.pad(ch,b,c,62)
            if i%4==3 or sec=='B' and i%2: s.comp(ch,b,c,'........X...X...',96,dur=.35)
        s.drum(t+28,'........xxxxXXXX',47,112); s.drum(t,'X',CR,64); t+=32
    return s,t
def castillos():
    s=Song('castillos',134); tp=s.inst(56,96,72,60); hn=s.inst(60,98,54,65); st=s.inst(48,88,46,60); sp=s.inst(45,84,82,45); lo=s.inst(43,100,64,40); tb=s.inst(57,84,80,50); hp=s.inst(46,82,34,60); pc=s.inst(72,66,84,50); tm=s.inst(47,100,64,50)
    A='D5:1 A4:.5 D5:.5 F5:1.5 E5:.5|E5:1 C5:1 G4:2|D5:1 Bb4:.5 D5:.5 F5:1.5 G5:.5|E5:1 C#5:1 A4:2|F5:1 E5:.5 D5:.5 A5:2|C6:1 A5:.5 F5:.5 C5:2|G5:1 E5:.5 C5:.5 E5:1 G5:1|F5:.5 E5:.5 D5:3'
    B='F5:3 G5:1|E5:2 C5:2|Bb4:1 D5:1 G5:2|F5:1.5 E5:.5 D5:2|D5:1 F5:1 Bb5:2|A5:1.5 G5:.5 F5:2|G5:1 Bb5:1 A5:1 G5:1|A5:2 C#5:.5 E5:.5 G5:.5 A5:.5'
    cA='Dm C Bb A Dm F C Dm'.split(); cB='F C Gm Dm Bb F Gm A'.split(); t=0
    for sec in 'AaBa':
        cs=cB if sec=='B' else cA
        if sec=='A': s.mel(hn,t,A,104)
        elif sec=='a': s.mel(tp,t,A,98); s.mel(hn,t,A,96,tr=-12); s.mel(pc,t,A,72,.7,12)
        else: s.mel(st,t,B,100,1); s.mel(hn,t,B,84,1,-12); s.mel(pc,t,B,64,tr=12)
        for i,c in enumerate(cs):
            b=t+i*4; s.arp(sp,b,c,'0.10.12.0.10.123' if sec!='B' else '0123210123421012',84,4,dur=.2); s.bass(lo,b,c,'x.xxx.x.x.xxx.o.',98,dur=.28); s.bass(tm,b,c,'x.......x...x.o.',88,dur=.5)
            s.drum(b,'X.xxX.x.X.xxX.xx',S,58); s.drum(b,'X.......X.....x.',K,110); s.drum(b,'....x.......x...',S,88); s.drum(b,'x...x...x...x...',54,56)
            if sec!='A': s.comp(tb,b,c,'X..x..x.........',86,3,dur=.35); s.pad(st,b,c,56,3)
            if sec=='B': s.arp(hp,b,c,'012345432345432.',74,4)
        s.drum(t+28,'....x.x.xxxxXXXX',S,92); s.drum(t,'X',CR,92); t+=32
    return s,t
def actualidad():
    s=Song('actualidad',140); gt=s.inst(30,82,28,25); g2=s.inst(29,80,100,25); bs=s.inst(34,108,64,8); br=s.inst(61,98,70,45); ld=s.inst(81,72,60,45,40); org=s.inst(18,60,50,40); sx=s.inst(66,84,78,45)
    A='E5:.5 r:.5 E5:.5 G5:.5 r:.5 A5:.5 G5:.5 E5:.5|B4:1 D5:.5 E5:1.5 r:1|G5:.5 r:.5 G5:.5 B5:.5 r:.5 A5:.5 G5:.5 D5:.5|E5:.5 C#5:.5 A4:1 r:2|C5:.5 r:.5 E5:.5 G5:.5 r:.5 E5:.5 G5:.5 A5:.5|F#5:.5 r:.5 A5:.5 D6:.5 r:.5 A5:.5 F#5:1|E5:.5 G5:.5 B5:1 A5:.5 G5:.5 A5:1|E5:1 r:.5 E5:.5 E5:1 r:1'
    B='G5:1.5 E5:.5 C5:1 E5:1|D5:1.5 B4:.5 G4:2|F#5:1.5 A5:.5 D5:1 F#5:1|G5:.5 F#5:.5 E5:3|E5:.5 G5:.5 C6:1.5 B5:.5 A5:1|B5:1.5 A5:.5 G5:2|A5:1 F#5:1 D5:1 A5:1|B5:2 D#5:.5 F#5:.5 A5:.5 B5:.5'
    cA='Em Em G A C D Em Em'.split(); cB='C G D Em C G D B'.split(); t=0
    for sec in 'AaBa':
        cs=cB if sec=='B' else cA
        if sec=='A': s.mel(sx,t,A,102,.7); s.mel(br,t,A,86,.6)
        elif sec=='a': s.mel(br,t,A,102,.7); s.mel(ld,t,A,88,.7); s.mel(sx,t,A,84,.7,-12)
        else: s.mel(ld,t,B,100); s.mel(sx,t,B,88)
        for i,c in enumerate(cs):
            p=re.sub('m','',c)+'5'; b=t+i*4; pat='X.xx..x.X.x.xx.x' if sec!='B' else 'X.x.x.x.X.x.x.x.'
            s.comp(gt,b,p,pat,90,2,dur=.2); s.comp(g2,b,p,pat,88,2,dur=.2); s.bass(bs,b,c,'x.xx..8.x.x.x8.o',108,1,dur=.26)
            s.drum(b,'X..x..x.X.x...x.' if sec!='B' else 'X...X...X...X...',K,112); s.drum(b,'....X..o....X..o',S,108); s.drum(b,'x.x.x.x.x.x.x.x.' if sec!='B' else '..x...x...x...x.',H if sec!='B' else OH,74); s.drum(b,'...-...-...-...-',H,60)
            if sec!='A': s.pad(org,b,c,58)
            if sec!='B' and i%4==3: s.comp(br,b,c,'........X..X..X.',100,dur=.2)
        s.drum(t+28,'........xxxxXXXX',S,104); s.drum(t+30,'x.x.x.x.',47,100); s.drum(t,'X',CR,98); t+=32
    return s,t
def futuro():
    s=Song('futuro',124); ld=s.inst(81,86,64,70,50); ar=s.inst(80,58,90,60,40); a2=s.inst(5,78,36,60,50); bs=s.inst(38,108,64,8,10); pd=s.inst(89,82,64,80,60); st=s.inst(50,72,50,70,50); bl=s.inst(98,78,84,80); sq=s.inst(87,70,60,50,30)
    A='A5:1.5 E5:.5 C5:1 E5:1|F5:1.5 C5:.5 A4:2|G5:1.5 E5:.5 C5:1 G5:1|D5:1 E5:.5 D5:.5 B4:2|A5:1.5 B5:.5 C6:1 A5:1|F5:1 G5:.5 A5:.5 C5:2|B5:1 G5:.5 D5:.5 G5:1 B5:1|E5:3 r:1'
    B='C6:2 A5:1 F5:1|B5:2 G5:1 D5:1|C6:1.5 B5:.5 A5:2|G5:1.5 E5:.5 C5:2|A5:1 C6:1 F5:1 A5:1|B5:1 D6:1 G5:1 B5:1|E6:2 C6:1 A5:1|G#5:2 B5:1 E5:1'
    cA='Am F C G Am F G Em'.split(); cB='F G Am C F G Am E'.split(); t=0
    for sec in 'AaBa':
        cs=cB if sec=='B' else cA
        if sec=='A': s.mel(bl,t,A,96); s.mel(a2,t,A,90)
        elif sec=='a': s.mel(ld,t,A,98,1); s.mel(bl,t,A,82); s.mel(sq,t,A,66,.9,-12)
        else: s.mel(ld,t,B,100,1); s.mel(st,t,B,82,1,-12)
        for i,c in enumerate(cs):
            b=t+i*4; s.bass(bs,b,c,'x.8.x.8.x.8.x.88',104,1,dur=.22); s.arp(ar,b,c,'0123454321234543' if i%2 else '0232425323242532',72,4,dur=.2); s.pad(pd,b,c,70)
            s.drum(b,'X...X...X...X...',K,118); s.drum(b,'....X.......X...',40,106); s.drum(b,'....x.......x...',CL,84); s.drum(b,'..x...x...x...x.',OH,66); s.drum(b,'x-xxx-xxx-xxx-xx',H,54)
            if sec!='A': s.pad(st,b,c,60,4); s.arp(a2,b,c,'3..3..3.4..4..5.',60)
        s.drum(t+28,'........x.x.xxxx',45,110); s.drum(t+30,'....xxXX',S,104); s.drum(t,'X',CR,88); t+=32
    return s,t
os.makedirs('mid',exist_ok=True)
for f in (menu,piedra,castillos,actualidad,futuro):
    s,b=f(); s.write(b,f'mid/{s.name}.mid'); print(s.name,b*60/s.bpm)
