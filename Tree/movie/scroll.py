"""D06. Upward-scrolling JS excerpts over the original 650 WebGL frames."""
import sys, re, json, os
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageChops
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from source_reel import P,REEL,compile_lines
QA=P/'movie'/'reel'
WIDTH,HEIGHT=1920,1080
BAND,ORIGIN=600,78
FPS,N=30,650
SS,LEAD,START=4,15,44
SIZE=11.5
FONT=os.environ.get('TREE_MONO','/System/Library/Fonts/Menlo.ttc')
OPACITY=.68
FADE_X=(385,582)
colors=dict(key='#79bbff',flow='#e9a0ee',name='#a3e2ff',number='#b5d996',
    op='#b9ccdd',func='#ffdf95',string='#ff9d7f',type='#61dabd',
    prop='#8dcafe',brace='#ffdb7d',guide='#5f7489',num='#7b90a8')
rx=re.compile(r"""'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|(?:0x[A-Fa-f\d]+|\d*\.\d+|\d+)|[a-zA-Z_$][\w$]*|=>|===|&&|\|\||==|>=|<=|!=|\*\*|\S""")
def tint(t,before,after,row):
    if t[0] in "'\"": return 'string'
    if t[0].isdigit() or (t[0]=='.' and len(t)>1):
        return 'number' if not (11<=row<=17 or 103<=row<=107) else 'string'
    if t in ('const','let','function','new','true','false','null','undefined','=>'): return 'key'
    if t in ('for','of','while','if','else','return','continue'): return 'flow'
    if t[0].isalpha() or t[0] in '_$':
        if t[0].isupper(): return 'type'
        if after.startswith('('): return 'func'
        if before.endswith('.') or after.startswith(':'):return 'prop'
        return 'name'
    if t in '{}[]': return 'brace'
    return 'op'
def smooth(a,b,x):
    q=np.clip((x-a)/(b-a),0.,1.)
    return q*q*(3.-2.*q)
def scroll_path():
    # Vertical registration measured on the left text of the reference (960x540).
    shifts=json.loads((QA/'reference.json').read_text())
    t=[0.]+[s['t'] for s in shifts]
    d=np.cumsum([0]+[s['dy'] for s in shifts])/7.25
    t+= [20.60,21.20,21.6667]
    displacement=np.r_[d,d[-1]+2.50,d[-1]+4.30,d[-1]+5.25]
    pos=PchipInterpolator(t,displacement)(np.arange(N)/FPS)
    v=gaussian_filter1d(np.diff(pos),8.6,mode='nearest')
    ramp=np.r_[0,v.cumsum()];ramp*=pos[-1]/ramp[-1]
    px=np.rint(ramp*LEAD*SS).astype(int)
    assert np.min(np.diff(px))>0 and max(np.diff(px))<=5*SS
    return px
def build(lines):
    h=START+LEAD*len(lines)+100
    sheet=Image.new('RGBA',(BAND*SS,h*SS))
    draw=ImageDraw.Draw(sheet)
    f=ImageFont.truetype(FONT,round(SIZE*SS))
    index=ImageFont.truetype(FONT,round((SIZE-1.25)*SS))
    cw=f.getlength('M')
    for j,row in enumerate(lines):
        y=(START+LEAD*j)*SS
        draw.text(((ORIGIN-19)*SS,y),str(j+1),fill=colors['num']+'bc',font=index,anchor='rs')
        indent=len(row)-len(row.lstrip())
        for k in range(0,indent,2):
            x=ORIGIN*SS+k*cw
            draw.line((x,y-LEAD*SS+3*SS,x,y+3*SS),fill=colors['guide']+'78',width=2)
        for m in rx.finditer(row):
            k=tint(m[0],row[:m.start()].rstrip(),row[m.end():].lstrip(),j+1)
            x=round(ORIGIN*SS+m.start()*cw)
            draw.text((x,y),m[0],font=f,anchor='ls',fill=colors[k])
    # Four spatial phases let the letters move by a fraction of a pixel.
    atlas=[]
    for phase in range(SS):
        scaled=sheet.resize((BAND,h-1),Image.Resampling.LANCZOS,
                box=(0,phase,BAND*SS,(h-1)*SS+phase))
        atlas.append((scaled.convert('RGB'),scaled.getchannel('A')))
    return atlas
def mask(arr):
    return Image.fromarray(np.clip(np.rint(255*arr),0,255).astype('uint8'))
def gradients():
    x,y=np.arange(BAND)[None,:],np.arange(HEIGHT)[:,None]
    opacity=OPACITY*smooth(0,75,y)*(1-smooth(908,1050,y))*(1-smooth(*FADE_X,x))
    vignette=.20*(1-smooth(4,590,x)) * np.ones_like(y)
    return mask(opacity),mask(vignette)
class Layer:
    def __init__(self):
        self.lines,report=compile_lines()
        assert (REEL/'source.js').read_text().splitlines()==self.lines
        assert json.loads((REEL/'来源.json').read_text())==report
        self.atlas=build(self.lines)
        self.scroll=scroll_path()
        self.opacity,self.vignette=gradients()
        self.ink=Image.new('RGB',(BAND,HEIGHT),(4,11,23))
        xx=np.arange(256)
        self.floor=np.rint(255*(1-smooth(32,180,xx))).astype(int).tolist()
        self.passlight=np.rint(255*(1-smooth(46,188,xx))).astype(int).tolist()
    def frame(self,i):
        frame=Image.open(P/'frames'/f'{i:04}.jpg').convert('RGB')
        assert frame.size==(WIDTH,HEIGHT)
        crop=frame.crop((0,0,BAND,HEIGHT))
        y,p=divmod(int(self.scroll[i]),SS)
        rgb,alpha=self.atlas[p]
        box=(0,y,BAND,y+HEIGHT)
        text=rgb.crop(box)
        # Give traces of light and sparks priority over individual characters.
        brightness=crop.convert('L')
        lift=ImageChops.multiply(self.vignette,brightness.point(self.floor))
        crop.paste(self.ink,(0,0),lift)
        opacity=ImageChops.multiply(alpha.crop(box),self.opacity)
        opacity=ImageChops.multiply(opacity,brightness.point(self.passlight))
        crop.paste(text,(0,0),opacity)
        frame.paste(crop,(0,0))
        return frame
    def save_info(self,path):
        rows=[dict(frame=i,seconds=round(i/FPS,4),scrollPx=x/SS,lines=round(x/SS/LEAD,3)) for i,x in enumerate(self.scroll.tolist())]
        path.write_text(json.dumps(rows,indent=1))
if __name__=='__main__':
    layer=Layer()
    if sys.argv[1]=='sample':
        folder=P/sys.argv[2]
        folder.mkdir(exist_ok=False)
        shots=[0,12,60,99,158,206,230,309,369,401,455,490,515,561,585,639]
        choice=[0,60,99,158,230,309,401,455,490,515,561,639]
        grid=Image.new('RGB',(440*3,248*4))
        for i in shots:
            img=layer.frame(i)
            img.save(folder/f'{i:03}.jpg',quality=96,subsampling=0)
            if i in choice:
                k=choice.index(i)
                grid.paste(img.resize((440,247),Image.Resampling.LANCZOS),(k%3*440,k//3*248))
        grid.save(folder/'画面.jpg',quality=95,subsampling=0)
        layer.save_info(folder/'scroll.json')
        print('Phase step',np.percentile(np.diff(layer.scroll)/SS,[0,50,100]),layer.scroll[-1]/SS)
    elif sys.argv[1]=='film':
        layer.save_info(P/'frames'/'offsets.json')
        for i in range(N):
            sys.stdout.buffer.write(layer.frame(i).tobytes())
            if i%100==99 or i==N-1: print(i+1,file=sys.stderr,flush=True)
    else: raise ValueError(sys.argv[1])
