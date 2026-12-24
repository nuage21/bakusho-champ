# エンディングの音楽（ending.mp3）を作る。曲はヘンデル「見よ、勇者は帰る」（表彰式の得賞歌。1746年の曲で、著作権は切れている）
# 演奏は、音をすべて計算で作ったもの（録音は使っていない）。旋律は1823年の楽譜（Joshua Gibbons）と A.J.Hughes の写譜で照合した
# 使い方：python make-ending.py 出力先.wav （このあと ffmpeg で mp3 にする）
import sys, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR, BPM = 44100, 104
Q = 60 / BPM; rng = np.random.default_rng(7)
N = {'C':0,'D':2,'E':4,'F':5,'^F':6,'G':7,'A':9,'B':11}
# 8分音符を1とする長さ。高さはハ長調で書き、全体を2つ下げて変ロ長調にする
def mel(s, up=5):
    out = []
    for w in s.split():
        n, d = w.split(':'); o = up + n.count("'") - n.count(','); out.append((12*(o+1) + N[n.strip("',")] - 2, float(d)))
    return out
A = mel("G:4 E:3 F:1 G:4 C:4 D:1 E:1 F:1 G:1 F:2 E:2 D:8 E:1 F:1 G:1 A:1 G:2 G:2 C':4 G:4 F:2 E:2 D:3 C:1 C:8")
B = mel("E:1 D:1 E:1 F:1 E:2 D:2 D:2 C:2 C:4 F:2 E:2 D:2 C:2 B,:8 C:1 B,:1 C:1 D:1 C:2 C:2 A:4 F:4 G:2 A:1 G:1 ^F:3 G:1 G:8")
CH = {'C':[0,4,7],'G':[7,11,14],'F':[5,9,12],'Dm':[2,5,9],'D':[2,6,9],'Am':[9,12,16]}
# 2拍（8分4つ）ごとの和音
HA = "C C C C G C G G C C C C F G C C".split(); HB = "C G G C F G G G C C F Dm C D G G".split()
SECT = [(A,HA,0),(A,HA,1),(B,HB,0),(A,HA,2)]
BAR = Q*4; INTRO = 2*BAR; LOOP = 32*BAR; TOTAL = INTRO + LOOP + 3
mix = {k: np.zeros((int(TOTAL*SR)+SR*4, 2)) for k in ('dry','wet')}
def put(x, t, pan, gain, wet):
    i = int(max(0,t)*SR); st = np.stack([x*np.cos((pan+1)*np.pi/4), x*np.sin((pan+1)*np.pi/4)], 1)*gain
    j = min(len(mix['dry']), i+len(st)); mix['dry'][i:j] += st[:j-i]; mix['wet'][i:j] += st[:j-i]*wet
# 金管：立ち上がりで倍音が増え、伸ばす間は少し落ち着く。奏者ごとに音程と出だしをわずかにずらす
def brass(m, dur, bright, formant, vib=0.0):
    f = 440*2**((m-69)/12); rel = .09; n = int((dur+rel)*SR); t = np.arange(n)/SR
    att = .028 + .02*rng.random()
    env = np.clip(t/att,0,1)**.8 * (.80+.20*np.exp(-t*5)) * np.clip((dur+rel-t)/rel,0,1)**1.5
    pit = f*2**((rng.normal(0,3) - 22*np.exp(-t*55) + vib*np.clip((t-.25)*3,0,1)*np.sin(2*np.pi*5.2*t+rng.random()*6))/1200)
    ph = 2*np.pi*np.cumsum(pit)/SR; x = np.zeros(n)
    br = bright*(.45+.55*env)
    for k in range(1, min(26, int(15000/f))+1):
        fk = k*f; a = (1/(1+(fk/formant)**2.0))**.5 * (.6+.9*np.exp(-((fk-formant)/(formant*.55))**2))
        x += a*np.exp(-fk/(br*3200))*np.sin(k*ph + k*k*.13)
    br_n = sosfilt(butter(2,[900,5000],'band',fs=SR,output='sos'), rng.normal(0,1,n))*.012*np.exp(-t*14)
    return (x/2.2+br_n)*env
def section(m, t, dur, players, bright, formant, pan, gain, wet, vib=6):
    for p in range(players):
        put(brass(m, dur, bright*(1+rng.normal(0,.05)), formant*(1+rng.normal(0,.04)), vib), t+abs(rng.normal(0,.006)), pan+(p-(players-1)/2)*.12, gain/players**.6, wet)
def timp(m, t, v):
    f = 440*2**((m-69)/12); s = np.arange(int(1.5*SR))/SR
    x = sum(a*np.sin(2*np.pi*f*r*s*(1+.012*np.exp(-s*20)))*np.exp(-s*d) for r,a,d in ((1,1,3),(1.5,.55,4.2),(1.99,.32,5.5),(2.44,.18,7)))
    x += sosfilt(butter(2,900,fs=SR,output='sos'), rng.normal(0,1,len(s)))*np.exp(-s*60)*.5
    put(x*np.clip(s/.002,0,1), t, .1, .26*v, .5)
def snare(t, v):
    s = np.arange(int(.22*SR))/SR
    x = sosfilt(butter(2,[1400,9000],'band',fs=SR,output='sos'), rng.normal(0,1,len(s)))*np.exp(-s*26) + .35*np.sin(2*np.pi*190*s)*np.exp(-s*34)
    put(x, t, -.12, .13*v, .35)
def crash(t, v):
    s = np.arange(int(2.8*SR))/SR
    x = sosfilt(butter(2,3200,'high',fs=SR,output='sos'), rng.normal(0,1,len(s)))*np.exp(-s*1.9)*np.clip(s/.004,0,1)
    put(x, t, .25, .085*v, .4)
def third(m, ch): # 第2トランペット：旋律のすぐ下の和音の音
    pcs = {(c-2)%12 for c in CH[ch]}; k = m-3
    while k%12 not in pcs: k -= 1
    return k
TB = lambda ch: [((c-2) % 12)+48+(12 if ((c-2)%12) < 5 else 0) for c in CH[ch]]
# ファンファーレ（2小節）
fan = [(72-2,0,.45),(72-2,.75,.2),(72-2,1,.45),(76-2,1.5,.45),(79-2,2,1.6),(79-2,4,.3),(79-2,4.5,.2),(79-2,4.75,.2),(79-2,5,.9),(79-2,6,1.8)]
for m,b,d in fan:
    ch = 'C' if b < 5 else 'G'
    section(m, b*Q, d*Q, 3, 1.15, 1250, -.15, .30, .32)
    section(third(m,ch), b*Q, d*Q, 2, 1.0, 1150, .2, .20, .32)
for b,ch,d in ((0,'C',.5),(1,'C',.5),(2,'C',1.8),(4,'C',.8),(5,'G',.9),(6,'G',1.8)):
    for m in TB(ch): section(m, b*Q, d*Q, 1, .8, 620, .3, .16, .32)
    section(TB(ch)[0]-12 if TB(ch)[0] > 48 else TB(ch)[0]-12, b*Q, d*Q, 1, .55, 330, .05, .30, .25, 0)
    timp(46 if ch == 'C' else 41, b*Q, .9)
for i in range(14): timp(41, (6+i/7)*Q, .25+.05*i); snare((6+i/7)*Q, .2+.04*i)
crash(2*Q, .8)
# 本編
for si,(M,H,lv) in enumerate(SECT):
    t0 = INTRO + si*8*BAR; b = 0; g = (1, 1.06, .9, 1.12)[si]
    crash(t0, 1 if lv != 0 or si == 0 else .5)
    for m,d in M:
        t = t0+b*Q/2; dur = d*Q/2; hold = dur*(.93 if d >= 2 else .84); ch = H[int(b//4)]
        section(m, t, hold, 3, 1.05+.08*lv, 1250, -.18, .30*g, .32)
        if si > 0: section(third(m,ch), t, hold, 2, .95, 1100, .22, .19*g, .32)
        if lv == 2 or (si == 1 and d >= 2): section(m-12, t, hold, 2, .8, 800, .35, .15*g, .32)
        b += d
    for i,ch in enumerate(H):
        t = t0+i*2*Q; nt = TB(ch); same = i+1 < 16 and H[i+1] == ch
        for m in nt: section(m, t, 2*Q*.94, 1, .62+.06*lv, 560, .32, .115*g, .34)
        r = nt[0]-12 if nt[0]-12 >= 34 else nt[0]
        section(r, t, Q*.85, 1, .55, 320, .05, .30*g, .22, 0)
        fifth = r+7 if r+7 <= 50 else r-5
        section(fifth if same or i%2 else r, t+Q, Q*.8, 1, .5, 320, .05, .24*g, .22, 0)
        if i%2 == 0 or ch == 'G': timp(41 if ch in ('G','Dm','D') else 46, t, .75 if i%2 == 0 else .5)
        for o,v in ((0,.55),(1,.7),(1.5,.35),(1.75,.35)): snare(t+o*Q, v*(.55 if si == 2 else .8))
    for i in range(12): timp(41, t0+8*BAR-(12-i)*Q/6, .15+.045*i); snare(t0+8*BAR-(12-i)*Q/6, .15+.05*i)
# 残響（ホール）
s = np.arange(int(2.0*SR))/SR
wet = np.zeros_like(mix['wet'])
for c in range(2):
    ir = sosfilt(butter(1,[180,5200],'band',fs=SR,output='sos'), rng.normal(0,1,len(s)))*np.exp(-s*3.4)*np.clip((s-.012)/.02,0,1); ir /= np.sqrt((ir**2).sum())
    wet[:,c] = fftconvolve(mix['wet'][:,c]*.8+mix['wet'][:,1-c]*.2, ir)[:len(wet)]
x = mix['dry']+wet*.75
e = int((INTRO+LOOP)*SR); i0 = int(INTRO*SR); w = int(.03*SR); x = x[:e+int(.2*SR)]
f = np.linspace(0,1,w)[:,None]; x[e-w:e] = x[e-w:e]*(1-f) + x[i0-w:i0]*f # くり返しのつなぎ目で「プチッ」と鳴らないように
x = np.tanh(x/np.percentile(np.abs(x),99.95)*.95)*.86
x[:200] *= np.linspace(0,1,200)[:,None]
wavfile.write(sys.argv[1], SR, (x*32767).astype('int16'))
print('くり返し', round(INTRO,4), '〜', round(INTRO+LOOP,4), '長さ', round(len(x)/SR,3), '最大', round(np.abs(x).max(),3), '平均の大きさdB', round(20*np.log10(np.sqrt((x**2).mean())),1))
