"""Mix the original score and isolated VO. Write both caption formats."""
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf
import json
sr=48000
score,s=sf.read('assets/score.wav')
assert sr==s
def at(t):return int(round(t*sr))
def filtered(x,low,order=2):
    return signal.sosfilt(signal.butter(order,low,fs=sr,btype='lowpass',output='sos'),x,axis=0)
def bed(full):
    if not full:return score.copy()
    # Keep whole phrases. Cross on a downbeat, using the original decay at the end.
    result=np.zeros((sr*72,2))
    def section(a,b,target,level=1.,lp=0):
        overlap=at(.075) if target else 0
        start=at(target)-overlap
        x=score[at(a)-overlap:at(b)].copy()*level
        if lp:x=filtered(x,lp)
        if overlap:
            fade=np.linspace(0,1,overlap)[:,None]
            x[:overlap]*=fade
            result[start:start+overlap]*=1-fade
        result[start:start+len(x)]+=x
    section(0,14,0)
    section(6,18,14,.86,5300)
    section(10,24,26)
    section(20,32,40)
    section(26,34,52,.87,6600)
    section(26,32,60)
    section(32,38,66)
    return result
def stamp(n):
    ms=round(n*1000)
    return f'00:{ms//60000:02d}:{(ms//1000)%60:02d},{ms%1000:03d}'
for full,name,file,script in [(True,'Assert-Explainer','narration','explainer'),(False,'Assert-Launch','voice','script')]:
    lines=json.loads(Path(script+'.json').read_text())
    out=Path('output')/name
    voice,rate=sf.read('assets/'+file+'.wav')
    music=bed(full)
    assert rate==sr and len(voice)==len(music)
    voice=signal.sosfilt(signal.butter(2,86,fs=sr,btype='highpass',output='sos'),voice)
    vox=np.zeros_like(voice)
    duck=np.zeros_like(voice)
    captions=[]
    for i,line in enumerate(lines):
        t=line['start']
        assert i==0 or t>=lines[i-1]['end']
        end=line['end']
        prev=lines[i-1]['end'] if i else 0
        nxt=lines[i+1]['start'] if i+1<len(lines) else len(voice)/sr
        a=at(max((prev+t)/2,t-.18))
        b=at(min((end+nxt)/2,end+.21))
        x=voice[a:b].copy()
        x*=.143/max(np.sqrt(np.mean(x*x)),.001)
        x[:400]*=np.linspace(0,1,400)
        x[-400:]*=np.linspace(1,0,400)
        vox[a:b]=x
        l,r=max(0,at(t-.19)),min(len(voice),at(end+.36))
        duck[l:r]=np.maximum(duck[l:r],np.interp(np.arange(l,r),[l,at(t),at(end),r],[0,1,1,0]))
        # Break on clauses so captions stay under two lines even on phones.
        text=line['text']
        for phrase in ('It’s an identity','reads the signed','through the same','and what the issuer',
                       'before my passport','brings my cards','My words reopen'):
            text=text.replace(' '+phrase,'\n'+phrase)
        cues=[(t,end,text)]
        if text.startswith('First,'):
            assert text=='First, I write down my twenty-four recovery words and keep them somewhere safe.'
            cues=[(t,17.1,'First, I write down my\ntwenty-four recovery words'),
                  (17.1,end,'and keep them somewhere safe.')]
        for begin,finish,words in cues:
            assert max(map(len,words.splitlines()))<=42 and len(words.splitlines())<=2,words
            captions.append(f'{len(captions)+1}\n{stamp(begin)} --> {stamp(finish)}\n{words}\n')
    srt='\n'.join(captions)
    Path(str(out)+'.en.srt').write_text(srt)
    Path(str(out)+'.en.vtt').write_text('WEBVTT\n\n'+'\n'.join(l.replace(',','.') if '-->' in l else l for l in srt.splitlines())+'\n')
    mix=music*(1.06-.51*duck[:,None])+.87*np.tanh(vox[:,None]*1.37)
    fx,_=sf.read('assets/touch.wav')
    def cue(t,kind,vol):
        source=fx[at(6.15):at(7.86)] if kind else fx[:at(.22)]
        mix[at(t):at(t)+len(source)]+=source*(vol/np.max(np.abs(source)))
    offset=20 if full else 0
    if full:
        cue(22.5,1,.083)
        cue(24.5,0,.115)
        cue(56,0,.078)
        cue(64,0,.082)
    for t in (14,14.4,25.22,30,31.2,32.54):
        cue(t+offset,0,.177 if t==25.22 else .093)
    cue(15.15+offset,1,.072)
    cue(25.95+offset,1,.116)
    cue(67.87 if full else 35.87,1,.10)
    mix[:at(.01)]*=np.linspace(0,1,at(.01))[:,None]
    mix[-at(.36):]*=np.linspace(1,0,at(.36))[:,None]
    sf.write('work/'+name+'.wav',.9*np.tanh(mix*1.23),sr,subtype='PCM_24')
