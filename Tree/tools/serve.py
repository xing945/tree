"""Serve the directory next to this script, on loopback only. No public network access."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import webbrowser,sys
root=Path(__file__).resolve().parents[1]/'dist'
handler=partial(SimpleHTTPRequestHandler,directory=str(root))
with ThreadingHTTPServer(('127.0.0.1',0),handler) as s:
    url='http://127.0.0.1:'+str(s.server_port)+'/'
    print('制作页  '+url+'\n样片页  '+url+'sky.html?film=1\n按 Ctrl+C 停止本地预览。',flush=True)
    if '--no-browser' not in sys.argv:webbrowser.open(url)
    try:s.serve_forever()
    except KeyboardInterrupt:pass

