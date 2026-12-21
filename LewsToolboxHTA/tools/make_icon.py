import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S=1024
def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(len(a)))
def tile(c1,c2):
    g=Image.new('RGBA',(S,S))
    d=ImageDraw.Draw(g)
    for y in range(S):
        d.line([(0,y),(S,y)],fill=lerp(c1,c2,y/S)+(255,))
    m=Image.new('L',(S,S),0); ImageDraw.Draw(m).rounded_rectangle([40,40,S-40,S-40],radius=210,fill=255)
    out=Image.new('RGBA',(S,S),(0,0,0,0)); out.paste(g,(0,0),m)
    # soft top highlight
    h=Image.new('RGBA',(S,S),(0,0,0,0)); hd=ImageDraw.Draw(h)
    hd.ellipse([-200,-700,S+200,430],fill=(255,255,255,30))
    h2=Image.new('RGBA',(S,S),(0,0,0,0)); h2.paste(h,(0,0),m)
    out=Image.alpha_composite(out,h2)
    # thin inner border
    ImageDraw.Draw(out).rounded_rectangle([44,44,S-44,S-44],radius=206,outline=(255,255,255,40),width=6)
    return out
def cube(img,cx,cy,r,cols,line=None):
    d=ImageDraw.Draw(img)
    a=math.radians(30)
    top=(cx,cy-r); rt=(cx+r*math.cos(a),cy-r*math.sin(a)); rb=(cx+r*math.cos(a),cy+r*math.sin(a))
    bot=(cx,cy+r); lb=(cx-r*math.cos(a),cy+r*math.sin(a)); lt=(cx-r*math.cos(a),cy-r*math.sin(a)); c=(cx,cy)
    d.polygon([top,rt,c,lt],fill=cols[0]); d.polygon([lt,c,bot,lb],fill=cols[1]); d.polygon([c,rt,rb,bot],fill=cols[2])
    if line:
        w=line[1]
        for p,q in [(top,rt),(rt,rb),(rb,bot),(bot,lb),(lb,lt),(lt,top),(c,top),(c,lb),(c,rb)]:
            pass
    return (top,rt,rb,bot,lb,lt,c)
NAVY=(14,32,64); TEAL=(14,116,144)
def optA():   # BIM cube
    im=tile((22,52,96),(10,26,52))
    pts=cube(im,512,520,300,[(255,255,255,255),(170,214,236,255),(56,189,248,255)])
    d=ImageDraw.Draw(im)
    top,rt,rb,bot,lb,lt,c=pts
    # grid lines on top face (model feel)
    for t in (1/3,2/3):
        p=lerp(lt,top,t); q=lerp(c,rt,t); d.line([p,q],fill=(14,32,64,70),width=10)
        p=lerp(lt,c,t); q=lerp(top,rt,t); d.line([p,q],fill=(14,32,64,70),width=10)
    return im
def optB():   # LT monogram + small cube
    im=tile((20,60,110),(8,24,48))
    d=ImageDraw.Draw(im)
    f=ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf',520)
    d.text((512,540),'LT',font=f,fill=(255,255,255,255),anchor='mm')
    d.rounded_rectangle([250,790,774,830],radius=20,fill=(56,189,248,255))
    return im
def optC():   # cube with check tick (tracker + BIM)
    im=tile((16,88,110),(8,36,58))
    cube(im,470,530,270,[(255,255,255,255),(190,226,236,255),(94,234,212,255)])
    d=ImageDraw.Draw(im)
    d.ellipse([600,600,880,880],fill=(245,158,11,255),outline=(8,36,58,255),width=24)
    d.line([(668,742),(724,798),(818,690)],fill=(255,255,255,255),width=40,joint='curve')
    return im
opts={'A':optA(),'B':optB(),'C':optC()}
sizes=[256,64,48,32,24,16]
sheet=Image.new('RGB',(3*560,420),(240,242,245)); sd=ImageDraw.Draw(sheet)
dark=Image.new('RGB',(3*560,120),(32,32,36))
lf=ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf',30)
names={'A':'A  BIM cube','B':'B  LT letters','C':'C  Cube + tick'}
for i,k in enumerate('ABC'):
    im=opts[k]; im.save(f'/tmp/claude-0/s/227316330127/scratchpad/icon/{k}.png')
    x=i*560+20; sd.text((x,15),names[k],font=lf,fill=(20,20,20))
    sheet.paste(im.resize((256,256),Image.LANCZOS),(x,60),im.resize((256,256),Image.LANCZOS))
    xx=x+270
    for s in sizes[1:]:
        r=im.resize((s,s),Image.LANCZOS); sheet.paste(r,(xx,316-s),r); dark.paste(r,(xx,100-s),r); xx+=s+12
full=Image.new('RGB',(3*560,540)); full.paste(sheet,(0,0)); full.paste(dark,(0,420))
full.save('/tmp/claude-0/s/227316330127/scratchpad/icon/options.png')

# ---- final: A, grid only on bigger frames ----
def finalA(grid):
    im=tile((22,52,96),(10,26,52))
    pts=cube(im,512,520,300,[(255,255,255,255),(170,214,236,255),(56,189,248,255)])
    if grid:
        d=ImageDraw.Draw(im); top,rt,rb,bot,lb,lt,c=pts
        for t in (1/3,2/3):
            d.line([lerp(lt,top,t),lerp(c,rt,t)],fill=(14,32,64,70),width=10)
            d.line([lerp(lt,c,t),lerp(top,rt,t)],fill=(14,32,64,70),width=10)
    return im
big=finalA(True); small=finalA(False)
frames=[(big if s>=48 else small).resize((s,s),Image.LANCZOS) for s in (256,64,48,32,24,16)]
import io,struct
pngs=[]
for f in frames:
    b=io.BytesIO(); f.save(b,'PNG',optimize=True); pngs.append(b.getvalue())
hdr=struct.pack('<HHH',0,1,len(pngs)); off=6+16*len(pngs); ent=b''
for f,p in zip(frames,pngs):
    w=f.size[0]; ent+=struct.pack('<BBBBHHII',w%256,w%256,0,0,1,32,len(p),off); off+=len(p)
open(sys.argv[1] if len(sys.argv)>1 else 'out.ico','wb').write(hdr+ent+b''.join(pngs))
big.resize((256,256),Image.LANCZOS).save('final256.png')
