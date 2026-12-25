"""Rebuild Christmas.html from the same shaders, particle system and camera track."""
from pathlib import Path
import re,json
P=Path(__file__).resolve().parents[1]
D=P/'dist'/'night-v5'
M=P/'movie'
shell=(M/'player.html.in').read_text()
parts=[]
def script(s):
    return '<script>\n'+re.sub('</script',lambda _:r'<\/script',s,flags=re.I)+'\n</script>'
for name in ('art','horizon','deer','meteor-field','cosmos','starlight','skyfire','photons','scene'):
    parts.append(script((D/(name+'.js')).read_text()))
film=(M/'film.js').read_text()
old="return out.toDataURL('image/jpeg',preview?.957:.988).split(',')[1];"
assert old in film
# The original recorder exports JPEGs. Keep each frame on its canvas for local playback.
film=film.replace(old,'return out;')
parts.append(script(film))
rows=(M/'reel'/'source.js').read_text().splitlines()
motion=json.loads((M/'reel'/'offsets.json').read_text())
assert len(motion)==650
parts.append(script('const treeScroll='+json.dumps(dict(rows=rows,px=motion),ensure_ascii=False,separators=(',',':'))+';\n'+(M/'player.js').read_text()))
(P/'Christmas.html').write_text(shell.replace('<!--STAGE-->','\n'.join(parts)))
print('Christmas.html',len(rows),'rows,',len(motion),'frames')

