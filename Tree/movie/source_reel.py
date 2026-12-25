"""Compose a display reel directly from the JS used by this recording.
Only indentation, wrapping, empty lines, and comments may change.
The collected snippets have dependencies in their original scopes.
"""
import textwrap, re, json, hashlib
from pathlib import Path
P = Path(__file__).resolve().parents[1]
DIR = P/'movie'
REEL = P/'movie'/'reel'
PARTS = [
    ('film',4,7), ('film',14,16), ('film',33,38), ('film',40,48),
    ('film',49,52), ('starlight',144,152), ('film',180,185),
    ('photons',3,37), ('skyfire',127,138), ('film',206,213),
    ('cosmos',69,75), ('cosmos',76,88),
    ('film',215,219), ('film',220,238)
]
def digest(b):
    return hashlib.sha256(b).hexdigest()
def get_source():
    files = {'film': (DIR/'film.js').read_bytes()}
    for name,_,_ in PARTS:
        if name not in files:
            files[name]=(P/'dist'/'night-v5'/(name+'.js')).read_bytes()
    return files
def wrap(row, width=72):
    pad = len(row)-len(row.lstrip())+2
    while len(row)>width:
        # Split at token boundaries, leaving all statements intact.
        choices = [m.end() for m in re.finditer(r'[,;]|(?<![+])\+(?![+=])|\s[*/-]\s|&&|\|\||(?<![={])\{',row[:width]) if m.end()>width*.49]
        if not choices: break
        cut=next((j for j in reversed(choices) if row[:j].endswith('],')),choices[-1]) if row.lstrip().startswith('[') else choices[-1]
        yield row[:cut].rstrip()
        row=' '*pad + row[cut:].lstrip()
    yield row.rstrip()
def compile_lines():
    files=get_source()
    lines=[]
    parts=[]
    for name, a, b in PARTS:
        src=files[name].decode().splitlines()[a-1:b]
        trimmed=[s.split('//')[0].rstrip() for s in src if s.strip() and not s.strip().startswith('//')]
        code=textwrap.dedent('\n'.join(trimmed))
        rows=[s for row in code.splitlines() for s in wrap(row)]
        assert re.sub(r'\s+','',''.join(rows)) == re.sub(r'\s+','',code)
        if lines: lines.append('')
        parts.append(dict(file=name+'.js',source=[a,b],shown=[len(lines)+1,len(lines)+len(rows)]))
        lines.extend(rows)
    joined='\n'.join(lines)+'\n'
    assert not re.search(r'(?i)(password|secret|cookie|token|api.?key|authorization|https?:|/Users/|/Volumes/|localStorage|clipboard|sessionStorage|credentials|bearer|private.?key|redirect|callback)',joined)
    report=dict(excerpts=parts,sources={k+'.js':digest(v) for k,v in files.items()},display=digest(joined.encode()),count=len(lines))
    return lines,report
if __name__=='__main__':
    lines,report=compile_lines()
    REEL.mkdir(exist_ok=True)
    (REEL/'source.js').write_text('\n'.join(lines)+'\n')
    (REEL/'来源.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(len(lines),max(map(len,lines)),[x['shown'] for x in report['excerpts']])
