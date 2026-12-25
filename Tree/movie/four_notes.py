"""Insert just one copy of the two C chimes in the gap before the piano."""
from pathlib import Path
import json
import numpy as np
from scipy.io import wavfile
sr,src=wavfile.read("input.wav")
assert (sr,len(src),src.dtype)==(48000,960000,np.int32)
# An exact 50 frames. The edit is at -90 dB or less in the gap.
cut=96000
extension=50*sr//30
notes=src[cut-extension:cut].copy()
# The master stays sample-identical outside the join.
notes[:144]=np.round(notes[:144]*np.linspace(0.,1.,144)[:,None]).astype(np.int32)
out=np.concatenate((src[:cut],notes,src[cut:]))
assert np.array_equal(out[cut+extension:],src[cut:])
assert len(out)==650*sr//30
details=[]
for i,(name,t) in enumerate(zip(['月银','烟粉','杏桃','琥珀'],[.78,1.62,2.447,3.287])):
 a=int((t-.16)*sr); q=out[a:a+int(.28*sr)].astype(float)
 v=np.abs(q).max(axis=1)/2147483648
 onset=(np.flatnonzero(v>.025)[0]+a)/sr
 details.append(dict(color=name,onset=round(onset,6),frame=round(onset*30),diff_ms=round((round(onset*30)/30-onset)*1000,1)))
wavfile.write('four-notes.wav',sr,out)
Path('four-notes.json').write_text(json.dumps(details,ensure_ascii=False,indent=2))
print(details)
