"""Build the distributable, offline recipient from the same renderer as the authoring page."""
from pathlib import Path
import hashlib
import json
import re

site = Path(__file__).resolve().parents[1] / 'dist'
parts = site / 'night-v5'
modules = ('art', 'horizon', 'deer', 'meteor-field', 'cosmos', 'starlight', 'skyfire', 'photons', 'scene', 'music', 'vendor/pako-inflate', 'greetings', 'galaxy', 'receiver')
scripts = []
for name in modules:
    source = (parts / (name + '.js')).read_text()
    source = re.sub(r'</script', lambda _: r'<\/script', source, flags=re.I)
    scripts.append('<script>\n' + source.rstrip() + '\n</script>')
template = (parts / 'letter-shell.html').read_text()
assert template.count('/* EMBED_GALAXY_STYLE */') == 1
template = template.replace('/* EMBED_GALAXY_STYLE */', (parts / 'galaxy.css').read_text())
example = json.loads((parts / 'example-tree.json').read_text())
example_json = json.dumps(example, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
assert template.count('<!-- EMBED_EXAMPLE -->') == 1
template = template.replace('<!-- EMBED_EXAMPLE -->', example_json)
assert template.count('<!-- EMBED_RENDERER -->') == 1
(site / 'tree-letter.html').write_text(template.replace('<!-- EMBED_RENDERER -->', '\n'.join(scripts)))

# A local review shortcut. Keep the normal page and its in-progress tree separate.
sample = json.loads((parts / 'sky-example.json').read_text())
assert sample['p']=='' and not sample['n'][0] and not sample['n'][2]
payload = json.dumps(sample, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
tag = '<script type="application/json" id="sky-example">' + payload + '</script>'
author = (site / 'index.html').read_text()
version = re.search(r'name="application-version" content="([0-9.]+)"', author)[1]
def stamp(m):
    digest = hashlib.sha256((parts / m[2]).read_bytes()).hexdigest()[:8]
    return f'{m[1]}?v={version}-{digest}'
author = re.sub(r'(\./night-v5/([a-z0-9./-]+\.(?:js|css)))\?v=[.0-9a-f-]+', stamp, author)
(site / 'index.html').write_text(author)
(site / 'sky.html').write_text(author.replace('</body>', tag + '\n  </body>'))
