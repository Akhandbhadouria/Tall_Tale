"""Compile timed scene blocks into voice lines, camera beats and scene performance cues."""
import json
import re
from pathlib import Path

FIELDS = ('Purpose','Narration','Dialogue','Environment','Actions','Expressions','Camera','Lighting','SFX/VFX','Transition')
HEADER = re.compile(r'^SCENE\s+(\d+)\s*[—–-]\s*(.+?)\s*\(([\d:.]+)\s*[–—-]\s*([\d:.]+)\)\s*$', re.M|re.I)
LABEL = re.compile(r'^('+'|'.join(FIELDS)+r'):\s*', re.M|re.I)
PURPOSES = 'Hook Setup Conflict Escalation Reveal Climax Payoff'.lower().split()
NONE = {'', 'none', '—', '-', 'none.'}
TEMPLATE = Path(__file__).parent/'templates/directed-film'


def seconds(value):
    parts = value.split(':')
    if len(parts)>3 or any(float(p)>=60 for p in parts[1:]):
        raise ValueError(f'Invalid time {value}')
    return sum(float(p)*60**i for i,p in enumerate(reversed(parts)))


def spoken(s):
    return s.strip().strip('“”"')


def positive(text, pattern):
    # Disregard negated clauses, e.g. "no collision, just footsteps".
    clauses=re.split(r'[,.;\n]|\bbut\b',text.lower())
    return any(re.search(pattern,c) and not re.search(r"\b(no|not|never|without|avoid|avoids)\b",c) for c in clauses)


def parse(text):
    matches=list(HEADER.finditer(text))
    if not matches or text[:matches[0].start()].strip():
        raise ValueError('Expected SCENE 1 — Title (START–END)')
    scenes=[]
    for i,m in enumerate(matches):
        number,title,start,end=m.groups()
        start,end=seconds(start),seconds(end)
        if int(number)!=i+1 or abs(start-(scenes[-1]['end'] if scenes else 0))>1e-6 or end<=start:
            raise ValueError(f'Scene {number}: expected consecutive numbering and contiguous positive time spans')
        body=text[m.end():matches[i+1].start() if i+1<len(matches) else None].strip()
        labels=list(LABEL.finditer(body))
        names=[l[1].lower() for l in labels]
        if sorted(names)!=sorted(k.lower() for k in FIELDS):
            raise ValueError(f'Scene {number}: provide each field once: {", ".join(FIELDS)}')
        row={name:body[l.end():labels[j+1].start() if j+1<len(labels) else None].strip() for j,(name,l) in enumerate(zip(names,labels))}
        if row['purpose'].lower() not in PURPOSES:
            raise ValueError(f'Scene {number}: unknown purpose {row["purpose"]}')
        dialogue=[]
        for line in row['dialogue'].splitlines():
            if line.strip().lower() in NONE: continue
            who,sep,words=line.partition(':')
            if not sep or not who.strip() or not spoken(words): raise ValueError(f'Scene {number}: expected Name: “dialogue”')
            dialogue.append((who.strip(),spoken(words)))
        row.update(title=title,number=i+1,start=start,end=end,voices=dialogue)
        scenes.append(row)
    return scenes


def compile_project(project):
    scenes=parse((project/'SCENES.txt').read_text())
    script_file=project/'script.json'
    script=json.loads(script_file.read_text())
    lines=[]; actors=[]; cues=[]
    for s in scenes:
        for who,_ in s['voices']:
            if who not in actors: actors.append(who)
    # Action-only cast members must also be available as camera targets.
    for scene in scenes:
        for match in re.finditer(r'(?:^|[.;]\s*)([A-Z][\w-]*(?: [A-Z][\w-]*)*)\s+(?:walks|runs|stands|points|looks|sits|turns|raises|crosses|crouches|stops|steps)\b',scene['actions']):
            if match[1] not in actors:
                actors.append(match[1])
    if not actors:
        actors=['Lead']
    for s in scenes:
        speech=[] if s['narration'].lower() in NONE else [('narrator',spoken(s['narration']))]
        speech+=s['voices']
        for who,phrase in speech:
            if who!='narrator':
                script['cast'].setdefault(who,dict(script['cast']['narrator'],label=who))
            lines.append(dict(speaker=who,text=phrase,scene=s['number']))
        s['subject']=next((n for n in actors if re.search(r'\b'+re.escape(n)+r'\b',s['camera'],re.I)),actors[0])
        s['impact']=positive(s['actions']+';'+s['sfx/vfx'],r'\b(collid\w*|collision|crash(?:es)?|slams?|impact)\b')
        effects={'chirp':r'\b(chirp\w*|birdsong)\b','ding':r'\b(ding|chime)\b','wind':r'\bwind\b','sparkle':r'\bsparkle\w*\b','whoosh':r'\bwhoosh\b','tock':r'\bfootsteps?\b','alarm':r'\balarm\b'}
        for kind,pattern in effects.items():
            if positive(s['sfx/vfx'],pattern): cues.append({'type':kind,'t':s['start']+min(.2,(s['end']-s['start'])/3)})
        if s['impact']: cues.append({'type':'thud','t':(s['start']+s['end'])/2})
    plan={'duration':scenes[-1]['end'],'actors':actors,'scenes':scenes,'cues':cues}
    folder=project/'src/films/main'
    for file,data in [(folder/'directions.json',plan),(folder/'timing.json',{'duration':plan['duration']}),(script_file,dict(script,lines=lines))]:
        file.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    return plan


def align_audio(project):
    """Place synthesized speech and its recognized word times into script scene windows."""
    import numpy as np
    import soundfile as sf
    data=project/'data'
    meta=json.loads((data/'lines.json').read_text())
    words=json.loads((data/'words.json').read_text())
    script=json.loads((project/'script.json').read_text())
    plan=json.loads((project/'src/films/main/directions.json').read_text())
    wave,rate=sf.read(data/'narration.wav',always_2d=True)
    out=np.zeros((round(plan['duration']*rate),wave.shape[1]),dtype='float32')
    cursors={}; shifts={}
    for line in meta['lines']:
        idx=line['i']; scene=plan['scenes'][script['lines'][idx]['scene']-1]
        source=wave[round(line['start']*rate):round(line['end']*rate)]
        at=cursors.get(scene['number'],round(scene['start']*rate))
        if at+len(source)>round(scene['end']*rate):
            raise ValueError(f'Scene {scene["number"]}: speech exceeds the allotted time; lengthen the scene or shorten the line.')
        out[at:at+len(source)]=source
        shifts[idx]=at/rate-line['start']
        line.update(start=at/rate,end=(at+len(source))/rate)
        cursors[scene['number']]=at+len(source)+round(.10*rate)
    for word in words:
        for k in ('s','e'): word[k]=round(word[k]+shifts[word['line']],4)
    sf.write(data/'narration.wav',out,rate)
    meta['duration']=plan['duration']
    (data/'lines.json').write_text(json.dumps(meta))
    (data/'words.json').write_text(json.dumps(words))


def install_template(project):
    """Install the editable source modules and link shared pinned camera dependencies."""
    import shutil
    import os
    import subprocess
    engine=TEMPLATE/'src/engine/cinematic'
    if not (engine/'node_modules/camera-controls/package.json').exists() or not (engine/'node_modules/gsap/package.json').exists():
        subprocess.run(['npm','ci','--legacy-peer-deps','--ignore-scripts','--no-audit','--no-fund'],cwd=engine,check=True)
    shutil.copytree(TEMPLATE/'src',project/'src',dirs_exist_ok=True,ignore=shutil.ignore_patterns('node_modules'))
    link=project/'src/engine/cinematic/node_modules'
    if not link.exists():
        link.symlink_to(os.path.relpath(engine/'node_modules',link.parent),target_is_directory=True)
