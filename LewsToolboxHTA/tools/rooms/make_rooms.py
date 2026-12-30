# Lew's Toolbox - the four sample rooms of the Building tab (2026.12.120). Needs Blender's python module (bpy); not part of the zip.
#   python make_rooms.py -- <living|kitchen|bedroom|bath> <out.png> <width> <samples> <day|night|clay>
# Own design, own furniture. Camera: straight, 92 degrees wide; yard/building.html looks around inside the picture.
import bpy,sys,math,random
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];ROOM,OUT,W,SPP,TM=A[0],A[1],int(A[2]),int(A[3]),A[4];CLAY=TM=='clay';NT=TM=='night';R=random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def nodes(m):
    m.use_nodes=True;N=m.node_tree.nodes;return N,m.node_tree.links,next(x for x in N if x.type=='BSDF_PRINCIPLED')
def mat(n,c,ro=.6,me=0,em=0,bump=0,bs=60,sheen=0):
    m=bpy.data.materials.new(n);N,L,b=nodes(m);b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=ro;b.inputs['Metallic'].default_value=me
    if em:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    if bump:
        t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=bs;t.inputs['Detail'].default_value=4;k=N.new('ShaderNodeBump');k.inputs['Strength'].default_value=bump;k.inputs['Distance'].default_value=.02;q=N.new('ShaderNodeTexCoord');L.new(q.outputs['Object'],t.inputs['Vector']);L.new(t.outputs[0],k.inputs['Height']);L.new(k.outputs[0],b.inputs['Normal'])
    return m
def wood(n,a,c,ro=.4,sx=1.2,sy=14,planks=None,sz=1.2):
    m=bpy.data.materials.new(n);N,L,b=nodes(m);q=N.new('ShaderNodeTexCoord');g=N.new('ShaderNodeMapping');g.inputs['Scale'].default_value=(sx,sy,sz);L.new(q.outputs['Object'],g.inputs[0]);t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=2.2;t.inputs['Detail'].default_value=8;t.inputs['Distortion'].default_value=.6;L.new(g.outputs[0],t.inputs['Vector']);r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=(*a,1);r.color_ramp.elements[1].color=(*c,1);L.new(t.outputs[0],r.inputs[0]);out=r.outputs[0]
    if planks:
        k=N.new('ShaderNodeTexBrick');k.inputs['Scale'].default_value=1;k.inputs['Brick Width'].default_value=planks[0];k.inputs['Row Height'].default_value=planks[1];k.inputs['Mortar Size'].default_value=.0022;k.inputs['Color1'].default_value=(.82,.82,.82,1);k.inputs['Color2'].default_value=(1.05,1.02,1,1);k.inputs['Mortar'].default_value=(.3,.26,.22,1);L.new(q.outputs['Object'],k.inputs['Vector']);x=N.new('ShaderNodeMixRGB');x.blend_type='MULTIPLY';x.inputs[0].default_value=1;L.new(out,x.inputs[1]);L.new(k.outputs[0],x.inputs[2]);out=x.outputs[0]
    L.new(out,b.inputs['Base Color']);b.inputs['Roughness'].default_value=ro;return m
def glass(n,t,sp=.06):
    m=bpy.data.materials.new(n);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;o=next(x for x in N if x.type=='OUTPUT_MATERIAL');a=N.new('ShaderNodeBsdfTransparent');a.inputs[0].default_value=(*t,1);g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.01;x=N.new('ShaderNodeMixShader');x.inputs[0].default_value=sp;L.new(a.outputs[0],x.inputs[1]);L.new(g.outputs[0],x.inputs[2]);L.new(x.outputs[0],o.inputs[0]);return m
LK=1.5 if NT else .8
M=dict(wall=mat('wall',(.74,.68,.6),.85,bump=.06,bs=90),ceil=mat('ceil',(.82,.79,.74),.9),floor=wood('floor',(.2,.115,.06),(.4,.255,.145),.33,1.1,13,(1.9,.19)),oak=wood('oak',(.3,.17,.085),(.5,.31,.175),.42,14,14,None,1),wal=wood('wal',(.075,.035,.018),(.17,.085,.042),.4,14,14,None,1),walh=wood('walh',(.075,.035,.018),(.17,.085,.042),.35,1.2,14),
 linen=mat('linen',(.63,.56,.46),.95,bump=.35,bs=260,sheen=.3),sand=mat('sand',(.45,.37,.28),.95,bump=.35,bs=260,sheen=.3),cream=mat('cream',(.8,.75,.66),.95,bump=.25,bs=200,sheen=.2),white=mat('white',(.86,.85,.82),.9,bump=.1,bs=60),rust=mat('rust',(.42,.13,.05),.95,bump=.3,bs=240,sheen=.3),coal=mat('coal',(.055,.05,.045),.95,bump=.3,bs=240,sheen=.2),throw=mat('throw',(.2,.13,.09),.97,bump=.4,bs=160,sheen=.4),
 rug=mat('rug',(.62,.56,.47),1,bump=.8,bs=110,sheen=.3),stone=mat('stone',(.6,.55,.48),.22,bump=.03,bs=8),dstone=mat('dstone',(.08,.075,.07),.25),tile=mat('tile',(.36,.3,.23),.3,bump=.05,bs=5),cer=mat('cer',(.87,.85,.81),.12),clay=mat('clay',(.47,.2,.1),.75),black=mat('black',(.02,.019,.018),.4),steel=mat('steel',(.5,.48,.45),.3,1),brass=mat('brass',(.72,.46,.17),.25,1),mirror=mat('mirror',(.93,.93,.93),.015,1),
 leaf=mat('leaf',(.07,.17,.045),.5),leaf2=mat('leaf2',(.12,.24,.07),.5),soil=mat('soil',(.05,.03,.02),1),water=mat('water',(.02,.03,.03),.03),frame=mat('frame',(.05,.045,.04),.35,.6),sheer=mat('sheer',(.8,.77,.7),.95),curt=mat('curt',(.5,.43,.34),.95,bump=.2,bs=200),deck=wood('deck',(.23,.14,.08),(.4,.27,.17),.6,1.1,13,(2.4,.14)),
 lamp=mat('lamp',(1,.8,.55),.5,0,7*LK),strip=mat('strip',(1,.74,.44),.5,0,11*LK),spot=mat('spot',(1,.82,.6),.5,0,26*LK),art=mat('art',(.5,.22,.12),.9,bump=.2,bs=40),art2=mat('art2',(.7,.6,.45),.9),book1=mat('b1',(.5,.4,.28),.8),book2=mat('b2',(.12,.15,.17),.8),book3=mat('b3',(.42,.16,.09),.8),book4=mat('b4',(.75,.71,.63),.8),lime=mat('lime',(.25,.4,.05),.4),
 glass=glass('gl',(.97,.98,.97),.05),rail=glass('ra',(.9,.95,.95),.08),pglass=glass('pg',(.75,.75,.7),.15))
def add(me,m,x,y,z,rx=0,ry=0,rz=0,bev=0,smooth=True):
    o=bpy.data.objects.new('o',me);sc.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=(rx,ry,rz);me.materials.append(M[m]);me.update()
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE';b.harden_normals=True
    return o
def bx(x,y,z,w,d,h,m,bev=.006,rz=0,rx=0,ry=0):   # x, y = middle, z = underside
    me=bpy.data.meshes.new('b');P=[(a*w/2,b*d/2,c*h/2) for c in(-1,1) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))];me.from_pydata(P,[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);return add(me,m,x,y,z+h/2,rx,ry,rz,min(bev,w*.45,d*.45,h*.45),bev>0)
def pw(v,e):return math.copysign(abs(v)**e,v)
def soft(x,y,z,w,d,h,m,rx=0,ry=0,rz=0,e=.32,f=.42,n=40):   # cushions: soft boxes
    V=[];F=[]
    for i in range(n//2+1):
        a=-math.pi/2+math.pi*i/(n//2)
        for j in range(n):
            t=2*math.pi*j/n;V.append((w/2*pw(math.cos(a),f)*pw(math.cos(t),e),d/2*pw(math.cos(a),f)*pw(math.sin(t),e),h/2*pw(math.sin(a),f*1.7)))
    for i in range(n//2):
        for j in range(n):F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    me=bpy.data.meshes.new('s');me.from_pydata(V,[],F);return add(me,m,x,y,z,rx,ry,rz)
def lathe(x,y,z,P,m,sx=1,sy=1,n=64,rz=0,rx=0,ry=0):   # P = [(radius, height)]
    V=[(r*sx*math.cos(2*math.pi*j/n),r*sy*math.sin(2*math.pi*j/n),h) for r,h in P for j in range(n)];F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(P)-1) for j in range(n)];me=bpy.data.meshes.new('l');me.from_pydata(V,[],F);return add(me,m,x,y,z,rx,ry,rz)
def cyl(x,y,z,r,h,m,**k):b=min(.01,r*.3,h*.3);return lathe(x,y,z,[(0,0),(r-b,0),(r,b),(r,h-b),(r-b,h),(0,h)],m,**k)
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b);d=b-a;o=lathe(0,0,0,[(0,0),(r,0),(r,d.length),(0,d.length)],m,n=12);o.location=a;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');return o
def tube(P,r,m):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=4;s=c.splines.new('POLY');s.points.add(len(P)-1);[setattr(s.points[i],'co',(*p,1)) for i,p in enumerate(P)];o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);c.materials.append(M[m]);return o
def plant(x,y,z,h,sp,n,m='leaf',sz=.2):
    for i in range(n):
        a=R.uniform(0,6.283);t=R.uniform(.35,1);p=(x+math.cos(a)*sp*t*.75,y+math.sin(a)*sp*t*.75,z+h*(1.15-t*.62)*R.uniform(.75,1.05));tube([(x,y,z),((x*2+p[0])/3,(y*2+p[1])/3,z+(p[2]-z)*.6),p],.004,m)
        V=[];F=[];k=9
        for j in range(k):
            q=j/(k-1);w=math.sin(q*math.pi)**.75*sz*.36;b=-q*q*sz*.55;V+=[(q*sz,-w,b+w*.25),(q*sz,0,b),(q*sz,w,b+w*.25)]
        for j in range(k-1):F+=[(3*j,3*j+3,3*j+4,3*j+1),(3*j+1,3*j+4,3*j+5,3*j+2)]
        me=bpy.data.meshes.new('f');me.from_pydata(V,[],F);add(me,m if R.random()<.7 else 'leaf2',*p,R.uniform(-.4,.4),R.uniform(-.35,.2),a)
def curtain(x0,y0,x1,y1,z0,z1,m,amp=.045,wave=.13):
    L=math.dist((x0,y0),(x1,y1));n=int(L/wave*10);ux,uy=(x1-x0)/L,(y1-y0)/L;V=[];F=[]
    for i in range(n+1):
        s=i/n*L;a=amp*math.sin(s/wave*6.283)*(1+.25*math.sin(s*7));V+=[(x0+ux*s-uy*a,y0+uy*s+ux*a,z0),(x0+ux*s-uy*a*.8,y0+uy*s+ux*a*.8,z1)]
    for i in range(n):F.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new('u');me.from_pydata(V,[],F);add(me,m,0,0,0)
def light(x,y,z,p,sz=.12,c=(1,.76,.5),shape=None,aim=None):
    d=bpy.data.lights.new('l','SPOT' if aim else 'AREA' if shape else 'POINT');d.energy=p*(1.35 if NT else .62);d.color=c
    if aim:d.spot_size=aim;d.spot_blend=.8;d.shadow_soft_size=.05
    elif shape:d.shape='RECTANGLE';d.size,d.size_y=shape
    else:d.shadow_soft_size=sz
    o=bpy.data.objects.new('l',d);sc.collection.objects.link(o);o.location=(x,y,z);o.visible_camera=False;return o
def spots(L,H,p=16):
    for x,y in L:cyl(x,y,H-.012,.045,.01,'spot',n=24);light(x,y,H-.03,p,aim=1.75)
def shell(X,Y,H,glazed,holes=()):   # room x -X..X, y -Y..Y; glazed sides: 'L' left, 'F' far, 'R' right
    bx(0,0,-.2,2*X+.6,2*Y+.6,.2,'floor' if ROOM!='bath' else 'tile',0);bx(0,0,H+.16,2*X+.6,2*Y+.6,.2,'ceil',0)
    for s,(x,y,w,d) in dict(L=(-X-.1,0,.2,2*Y+.4),R=(X+.1,0,.2,2*Y+.4),F=(0,Y+.1,2*X+.4,.2),B=(0,-Y-.1,2*X+.4,.2)).items():
        if s in glazed:
            ln=(w if s in'FB' else d)-.4;n=max(2,round(ln/1.45));along=lambda q:(q,y) if s in'FB' else (x,q)
            for i in range(n+1):px,py=along(-ln/2+ln*i/n);bx(px,py,0,.06,.06,H,'frame',.004)
            for z in(0,H-.09):bx(x,y,z,ln if s in'FB' else .07,.07 if s in'FB' else ln,.09,'frame',.004)
            bx(x,y,.05,ln if s in'FB' else .012,.012 if s in'FB' else ln,H-.1,'glass',0)
        else:bx(x,y,0,w,d,H+.2,'wall',0)
        if s not in glazed:
            if s in'FB':bx(0,y+(-.108 if s=='F' else .108),0,2*X,.016,.09,'ceil' if ROOM!='bath' else 'tile',.003)
            else:bx(x+(-.108 if s=='R' else .108),0,0,.016,2*Y,.09,'ceil' if ROOM!='bath' else 'tile',.003)
    # dropped ceiling with a hidden light strip
    g=.62;h=.13
    for x,y,w,d in((-X+g/2,0,g,2*Y),(X-g/2,0,g,2*Y),(0,Y-g/2,2*X-2*g,g),(0,-Y+g/2,2*X-2*g,g)):bx(x,y,H-h+.12,w,d,.05,'ceil',.004)
    for x,y,w,d in((-X+g-.06,0,.03,2*Y-2*g),(X-g+.06,0,.03,2*Y-2*g),(0,Y-g+.06,2*X-2*g,.03),(0,-Y+g-.06,2*X-2*g,.03)):bx(x,y,H+.05,w,d,.02,'strip',0)
def outside():
    z0=-48;M['far']=mat('far',(.42,.38,.33),.9);M['far2']=mat('far2',(.55,.47,.4),.9);M['roof']=mat('roof',(.3,.14,.09),.9);M['tree']=mat('tree',(.07,.11,.05),1);M['sea']=mat('sea',(.05,.09,.11),.12,bump=.4,bs=.6);M['win']=mat('win',(1,.72,.4),.5,0,3.2 if NT else .0)
    bx(0,900,z0-1.5,4000,1400,1,'sea',0);bx(-1300,0,z0-1.5,1900,4000,1,'sea',0);bx(0,0,z0-1,700,420,1,'tree',0)
    for i in range(420):
        x,y=R.uniform(-330,330),R.uniform(-200,205)
        if abs(x)<34 and abs(y)<34:continue
        h=R.uniform(9,34);w,d=R.uniform(10,19),R.uniform(10,19);bx(x,y,z0,w,d,h,R.choice(['far','far2']),0);bx(x,y,z0+h,w+.6,d+.6,.8,R.choice(['far2','roof','far']),0)
        if math.hypot(x,y)<240:
            for f in range(int(h//3.4)):
                for e in(-1,1):
                    for q in(-.28,0,.28):
                        if NT and R.random()<.38:bx(x+q*w,y+e*(d/2+.03),z0+f*3.4+1,1.5,.05,1.4,'win',0);bx(x+e*(w/2+.03),y+q*d,z0+f*3.4+1,.05,1.5,1.4,'win',0)
                        elif not NT and R.random()<.5:bx(x+q*w,y+e*(d/2+.03),z0+f*3.4+1,1.5,.05,1.4,'frame',0)
def balcony(x,y,w,d,side):
    bx(x,y,-.2,w,d,.19,'deck',0);bx(x,y,2.95,w,d,.2,'ceil',0)
    if side=='F':bx(x,y+d/2-.04,0,w,.014,1.08,'rail',0);bx(x,y+d/2-.04,1.08,w,.05,.04,'frame')
    else:bx(x-w/2+.04,y,0,.014,d,1.08,'rail',0);bx(x-w/2+.04,y,1.08,.05,d,.04,'frame')
def sofa(x,y,L,rz,m='linen'):   # faces +y before turning
    c,s=math.cos(rz),math.sin(rz);P=lambda a,b:(x+a*c-b*s,y+a*s+b*c)
    def B(a,b,z,w,d,h,bev=.05):q=P(a,b);bx(*q,z,w,d,h,m,bev,rz)
    B(0,0,.1,L,.98,.2);B(0,-.4,.12,L,.2,.62,.07)
    for e in(-1,1):B(e*(L/2-.11),0,.12,.22,.98,.48,.07)
    n=2 if L<2.6 else 3;w=(L-.48)/n
    for i in range(n):
        a=-L/2+.24+w*(i+.5);soft(*P(a,.07),.4,w*1.0,.8,.24,m,rz=rz,e=.16,f=.3);soft(*P(a,-.24),.7,w*.98,.24,.52,m,rx=-.17 if abs(c)>.5 else 0,ry=0 if abs(c)>.5 else -.17*s,rz=rz,e=.2,f=.35)
    for e in(-1,1):
        for f in(-.36,.36):q=P(e*(L/2-.15),f);bx(*q,0,.05,.05,.1,'black')
    return P
def chair(x,y,rz,m='coal'):
    c,s=math.cos(rz),math.sin(rz);P=lambda a,b,z:(x+a*c-b*s,y+a*s+b*c,z)
    for e in(-.31,.31):
        rod(P(e,.3,0),P(e,.28,.56),.016,'wal');rod(P(e,-.33,0),P(e,-.4,.8),.016,'wal');rod(P(e,.31,.56),P(e,-.38,.52),.018,'wal')
    for z,b in((.34,.28),(.3,-.33),(.76,-.4)):rod(P(-.31,b,z),P(.31,b,z),.013,'wal')
    soft(*P(0,0,.4),.58,.62,.13,m,rz=rz,rx=.05*c,ry=.05*s,e=.18,f=.3);soft(*P(0,-.33,.66),.58,.13,.46,m,rz=rz,rx=-.2*c,ry=-.2*s,e=.18,f=.3)
def picture(x,y,z,w,h,side,m='art'):
    if side=='R':bx(x,y,z,.03,w,h,'oak',.004);bx(x-.017,y,z+.03,.01,w-.06,h-.06,'cream',0);bx(x-.024,y,z+h*.16,.01,w*.68,h*.68,m,0)
    else:bx(x,y,z,w,.03,h,'oak',.004);bx(x,y-.017,z+.03,w-.06,.01,h-.06,'cream',0);bx(x,y-.024,z+h*.16,w*.68,.01,h*.68,m,0)
def door(x,y,side,m='oak'):
    if side=='R':bx(x-.02,y,0,.05,1.06,2.36,'wal',.004);bx(x-.04,y,0,.05,.92,2.28,m,.004);rod((x-.1,y+.36,1.05),(x-.1,y+.36,1.3),.011,'black')
    else:bx(x,y-.02,0,1.06,.05,2.36,'wal',.004);bx(x,y-.04,0,.92,.05,2.28,m,.004);rod((x+.36,y-.1,1.05),(x+.36,y-.1,1.3),.011,'black')
def slats(x0,x1,y,H,m='wal',p=.075):
    bx((x0+x1)/2,y+.01,0,x1-x0,.02,H,'black',0);n=int((x1-x0)/p)
    for i in range(n):bx(x0+p*(i+.5),y-.02,0,p*.62,.045,H,m,.004)
def tlamp(x,y,z,p=9):lathe(x,y,z,[(0,0),(.07,0),(.1,.05),(.105,.12),(.07,.2),(.02,.23),(.015,.27)],'clay',n=48);lathe(x,y,z+.25,[(.15,0),(.115,.22)],'lamp',n=48);light(x,y,z+.38,p,.06)
H=2.9
if ROOM=='living':
    X,Y=3.3,3.7;shell(X,Y,H,'LF');balcony(-X-1.4,0,2.4,2*Y+3,'L');balcony(-.7,Y+1.0,2*X+3.8,1.6,'F');CAM=(.35,-3.35,1.42);AIM=(-.25,2.6,1.12)
    bx(-.1,.75,0,4.3,3.9,.022,'rug',.01);sofa(-1.05,-1.05,2.7,0,'sand');P=sofa(2.55,1.05,2.9,math.pi/2,'linen')
    for x,y,m,a in((-1.95,-1.0,'linen',.2),(-1.5,-.98,'coal',-.1),(-.2,-1.0,'linen',-.2)):soft(x,y,.78,.52,.2,.48,m,rx=-.3,rz=a,e=.4,f=.6)
    for x,y,m,a in((2.52,-.02,'rust',1.4),(2.45,.42,'coal',1.7),(2.55,2.05,'rust',1.75),(2.46,1.66,'cream',1.45)):soft(x,y,.78,.5,.19,.46,m,ry=-.28,rz=a,e=.4,f=.6)
    chair(-.95,2.55,math.pi+.22);chair(.35,2.65,math.pi-.2)
    for x,y,r,h in((-.25,.95,.52,.36),(.38,.45,.36,.27)):cyl(x,y,h,r,.045,'walh');lathe(x,y,.02,[(0,0),(r*.52,0),(r*.4,h*.5),(r*.45,h)],'walh')
    lathe(-.35,1.0,.405,[(0,0),(.05,0),(.085,.07),(.07,.15),(.03,.19),(.04,.22)],'cer',n=48);lathe(.38,.45,.315,[(0,0),(.05,0),(.15,.06),(.14,.06),(.04,.012)],'clay',n=48);bx(-.02,.78,.405,.3,.22,.03,'book4',rz=.4);bx(-.02,.78,.435,.26,.19,.025,'book3',rz=.6)
    # round paper lamp
    lathe(.05,.85,2.12,[(.42*math.cos(a)+.012*(i%2),.24*math.sin(a)) for i,a in enumerate([-1.5+3*k/44 for k in range(45)])],'lamp',n=72);rod((.05,.85,2.35),(.05,.85,H),.006,'black');light(.05,.85,1.78,34,.3)
    rod((2.75,2.95,0),(2.75,2.95,1.5),.013,'black');cyl(2.75,2.95,0,.15,.02,'black');lathe(2.75,2.95,1.42,[(.23,0),(.17,.28)],'lamp',n=48);light(2.75,2.95,1.55,14,.08)
    for x,y,h,s in((2.55,3.35,1.5,.55),(-2.85,3.3,.75,.42)):
        q=.24 if h>1 else .19;lathe(x,y,0,[(0,0),(q*.72,0),(q,q*1.7),(q*1.06,q*1.7),(q*1.06,q*1.55),(0,q*1.5)],'clay',n=48);cyl(x,y,q*1.5,q*.95,.02,'soil');plant(x,y,q*1.55,h,s,46 if h>1 else 26,sz=.3 if h>1 else .24)
    for y in(-2.5,-1.55):   # book shelves on the right
        for z in range(7):bx(3.1,y,z*.44+.02,.36,.92,.035,'wal',.003)
        for e in(-.47,.47):bx(3.1,y+e,0,.36,.035,2.72,'wal',.003)
        for z in range(6):
            q=y-.42
            while q<y+.25:
                w=R.uniform(.022,.05);h=R.uniform(.2,.34);bx(3.12,q+w/2,z*.44+.056,R.uniform(.18,.25),w*.94,h,R.choice(['book1','book2','book3','book4']),.002);q+=w+(.0 if R.random()<.93 else .16)
    curtain(-X+.12,-3.5,-X+.12,-2.75,.02,H-.1,'curt');curtain(-X+.12,-.4,-X+.12,.5,.02,H-.1,'sheer');curtain(1.7,Y-.12,3.2,Y-.12,.02,H-.1,'curt');curtain(-3.2,Y-.13,-2.75,Y-.13,.02,H-.1,'curt')
    for y in(-1.5,1.2):bx(-4.55,y,.24,.68,1.5,.09,'wal',.01);soft(-4.55,y-.1,.39,.66,1.45,.13,'cream',e=.12,f=.25);soft(-4.55,y+.72,.62,.66,.6,.12,'cream',rx=.95,e=.15,f=.3)
    spots([(-1.8,-2.4),(0,-2.4),(1.8,-2.4),(2.4,0),(2.4,2)],H-.01)
elif ROOM=='kitchen':
    X,Y=3.6,3.6;shell(X,Y,H,'R');balcony(X+1.3,0,2.2,2*Y+3,'L');CAM=(-.9,-3.3,1.5);AIM=(.35,2.2,1.12)
    # wall of cupboards with a lit niche
    for i,(x,w) in enumerate(((-.62,.76),(2.42,.9),(3.18,.6))):bx(x,3.27,.08,w-.008,.62,2.66,'oak' if i!=1 else 'wal',.005);rod((x+(w*.36 if i==0 else -w*.38),2.93,.9),(x+(w*.36 if i==0 else -w*.38),2.93,1.5),.009,'black')
    bx(.86,3.27,.08,2.2,.62,.82,'oak',.005);bx(.86,3.25,.9,2.2,.66,.04,'stone',.004);bx(.86,3.555,.94,2.2,.03,.62,'stone',0);bx(.86,3.38,1.56,2.2,.4,1.18,'oak',.005);bx(.86,3.3,1.548,2.1,.03,.012,'strip',0);light(.86,3.3,1.52,16,shape=(2,.1));bx(1.2,3.52,3.0,5,.62,.01,'ceil',0)
    for k in(-.24,.49,1.22):bx(k,2.957,.09,.003,.01,.8,'black',0);bx(k,3.177,1.57,.003,.01,1.16,'black',0)
    for x,r,h,m in((.2,.06,.2,'cer'),(.36,.045,.28,'clay'),(1.62,.07,.16,'stone')):lathe(x,3.35,.94,[(0,0),(r,0),(r*1.1,h*.5),(r*.5,h*.85),(r*.6,h)],m,n=40)
    # island
    bx(.95,1.35,.06,2.5,.86,.84,'wal',.004);n=40
    for i in range(n):bx(-.3+2.5*(i+.5)/n,.912,.08,.036,.022,.8,'wal',.006)
    bx(.95,1.3,.9,2.7,1.06,.05,'stone',.006);bx(.45,1.42,.951,.62,.48,.006,'dstone',.002);tube([(1.7,1.6,.95),(1.7,1.6,1.24),(1.7,1.56,1.3),(1.7,1.46,1.32),(1.7,1.38,1.29)],.013,'brass');lathe(1.3,1.1,.95,[(0,0),(.06,0),(.19,.07),(.18,.07),(.05,.012)],'dstone',n=48)
    for x in(.2,.95,1.7):
        soft(x,.6,.68,.42,.4,.1,'rust',e=.35,f=.35);tube([(x-.19,.5,.72),(x-.2,.42,.86),(x,.37,.9),(x+.2,.42,.86),(x+.19,.5,.72)],.016,'wal')
        for a,b in((-.16,-.14),(.16,-.14),(-.16,.14),(.16,.14)):rod((x+a*.9,.6+b*.9,.64),(x+a*1.25,.6+b*1.25,0),.012,'black')
        for e in(-.14,.14):rod((x-.18,.6+e*1.2,.26),(x+.18,.6+e*1.2,.26),.008,'black')
    # table
    lathe(-.75,-1.1,.72,[(0,0),(.98,0),(1,.012),(1,.034),(.98,.045),(0,.045)],'walh',sx=1.35,sy=.72,n=96)
    for e in(-.62,.62):lathe(-.75+e,-1.1,0,[(0,0),(.26,0),(.2,.3),(.24,.72)],'walh',n=48)
    for x,y,a in((-1.55,-.2,math.pi),(-.75,-.15,math.pi),(.05,-.2,math.pi),(.85,-1.05,math.pi/2),(-2.35,-1.1,-math.pi/2)):
        c,s=math.cos(a),math.sin(a);P=lambda u,v,z:(x+u*c-v*s,y+u*s+v*c,z);soft(*P(0,0,.45),.46,.44,.06,'cream',rz=a,e=.4,f=.3);tube([P(.25*math.cos(t),-.05-.24*math.sin(t),.7+.03*math.sin(t)) for t in[math.pi*k/14 for k in range(15)]],.014,'oak')
        for u,v in((-.2,.2),(.2,.2),(-.2,-.18),(.2,-.18)):rod(P(u,v,.44),P(u*1.12,v*1.12,0),.015,'oak')
        for u in(-.2,.2):rod(P(u,.12,.44),P(u*1.2,-.03,.7),.012,'oak')
        rod(P(0,-.18,.44),P(-.09,-.28,.72),.011,'oak');rod(P(0,-.18,.44),P(.09,-.28,.72),.011,'oak')
    lathe(-1.2,-1.05,.765,[(0,0),(.09,0),(.15,.1),(.14,.21),(.08,.26),(.095,.29)],'cer',n=56);plant(-1.2,-1.05,1.02,.34,.24,20,sz=.17);lathe(-.35,-1.2,.765,[(0,0),(.07,0),(.2,.075),(.19,.075),(.06,.014)],'walh',n=56)
    for a in range(5):soft(-.35+.07*math.cos(a*1.3),-1.2+.07*math.sin(a*1.3),.83,.075,.075,.07,'lime',e=1,f=1)
    bx(-.75,-1.1,1.78,2.1,.07,.06,'black',.01);bx(-.75,-1.1,1.772,2.04,.045,.01,'strip',0);light(-.75,-1.1,1.74,30,shape=(2,.05));[rod((-.75+e,-1.1,1.84),(-.75+e,-1.1,H),.004,'black') for e in(-.9,.9)]
    bx(.95,1.3,1.86,1.9,.05,.045,'black',.008);bx(.95,1.3,1.853,1.84,.032,.009,'strip',0);light(.95,1.3,1.82,24,shape=(1.8,.05));[rod((.95+e,1.3,1.9),(.95+e,1.3,H),.004,'black') for e in(-.8,.8)]
    door(-2.1,Y,'F','wal');bx(-3.35,.8,0,.42,2.3,.75,'walh');lathe(-3.35,.3,.75,[(0,0),(.09,0),(.13,.12),(.06,.3),(.08,.34)],'clay',n=48);picture(-3.48,1.2,1.2,1.0,1.0,'R');curtain(X-.13,-3.4,X-.13,-2.3,.02,H-.1,'curt');curtain(X-.13,1.9,X-.13,2.85,.02,H-.1,'sheer')
    spots([(-2.4,2.4),(-.9,2.5),(.6,2.3),(2.1,2.3),(-2.4,.4),(2.6,0)],H-.01)
elif ROOM=='bedroom':
    X,Y=2.9,3.1;shell(X,Y,H,'L');balcony(-X-1.2,0,2,2*Y+3,'L');CAM=(-1.85,-2.75,1.45);AIM=(.35,2.0,.86)
    slats(-X,X-.0,Y-.0,H,'wal');bx(-.35,2.94,.3,3.5,.12,.78,'sand',.03)
    for i in range(5):soft(-.35-1.36+.68*i,2.86,.76,.68,.16,.62,'sand',e=.18,f=.35)
    bx(-.35,1.72,.12,2.14,2.2,.2,'wal',.02);soft(-.35,1.72,.43,2.08,2.16,.3,'white',e=.09,f=.2);soft(-.35,1.35,.555,2.2,1.5,.17,'cream',e=.1,f=.25)
    bx(-.35,1.12,.625,2.24,.78,.035,'throw',.017);[bx(-.35+e*1.115,1.12,.2,.035,.78,.44,'throw',.016) for e in(-1,1)];[bx(-.35+e*1.095,1.35,.24,.05,1.44,.34,'cream',.024) for e in(-1,1)];bx(-.35,.6,.22,2.16,.05,.36,'cream',.024)
    for e in(-.52,.52):soft(-.35+e,2.6,.86,.8,.24,.52,'white',rx=-.38,e=.35,f=.55);soft(-.35+e,2.4,.81,.72,.22,.46,'cream',rx=-.5,e=.38,f=.58)
    for x,y,m,a in((-.72,2.17,'coal',.1),(.02,2.17,'coal',-.12),(-.35,2.02,'rust',.03)):soft(x,y,.77,.5,.19,.38,m,rx=-.6,rz=a,e=.42,f=.6)
    soft(-.35,.12,.42,1.7,.52,.16,'linen',e=.13,f=.3);bx(-.35,.12,.28,1.66,.48,.09,'walh',.01)
    for e in(-.74,.74):
        for f in(-.18,.18):bx(-.35+e,.12+f,0,.05,.05,.29,'walh')
    for x in(-1.92,1.22):bx(x,2.72,.16,.62,.44,.4,'walh',.01);bx(x,2.495,.355,.56,.01,.006,'black',0);tlamp(x-.02,2.74,.56,11)
    bx(1.33,2.6,.56,.18,.13,.03,'book3',rz=.2);door(X,1.72,'R');picture(X-.016,.05,1.05,1.25,1.15,'R','art')
    bx(-.3,.75,0,3.9,3.1,.02,'rug',.01);chair(2.1,-1.1,1.9,'linen');cyl(2.35,-.35,.42,.24,.03,'walh');rod((2.35,-.35,0),(2.35,-.35,.43),.02,'black')
    curtain(-X+.12,-3,-X+.12,-1.9,.02,H-.1,'curt');curtain(-X+.12,2.1,-X+.12,2.95,.02,H-.1,'curt');curtain(-X+.17,.9,-X+.17,2.1,.02,H-.1,'sheer');spots([(-1.9,2.2),(1.2,2.2),(2.1,.5),(2.1,-1.2)],H-.01,12)
else:
    X,Y=2.1,2.3;shell(X,Y,H,'');CAM=(-.55,-2.0,1.52);AIM=(.0,1.55,.78)
    # window: the far wall gets a hole
    for o in list(sc.objects):
        if o.name.startswith('o') and abs(o.location.y-(Y+.1))<.01 and o.dimensions.x>3:bpy.data.objects.remove(o)
    wx,ww,wz,wh=-.95,1.15,1.12,1.4;bx((-X-.2+wx-ww/2)/2,Y+.1,0,wx-ww/2+X+.2,.2,H+.2,'wall',0);bx((X+.2+wx+ww/2)/2,Y+.1,0,X+.2-wx-ww/2,.2,H+.2,'wall',0);bx(wx,Y+.1,0,ww,.2,wz,'wall',0);bx(wx,Y+.1,wz+wh,ww,.2,H+.2-wz-wh,'wall',0);bx(wx,Y+.13,wz,ww,.012,wh,'glass',0)
    for e in(-1,1):bx(wx+e*(ww/2-.02),Y+.12,wz,.04,.06,wh,'frame');bx(wx,Y+.12,wz+(0 if e<0 else wh-.04),ww,.06,.04,'frame')
    # tub
    out=[(0,0),(.27,0),(.31,.03),(.36,.25),(.42,.5),(.455,.585),(.45,.6),(.435,.6),(.42,.585),(.39,.48),(.33,.2),(.28,.11),(0,.1)];lathe(-.72,1.25,.0,out,'cer',sx=2.0,sy=1.0,n=96,rz=.16);lathe(-.72,1.25,.45,[(0,0),(.378,0)],'water',sx=2.0,sy=1.0,n=96,rz=.16)
    tube([(.42,.95,0),(.42,.95,1.0),(.42,.97,1.05),(.38,1.02,1.07),(.2,1.08,1.05)],.015,'brass');cyl(.42,.95,0,.05,.012,'brass');rod((.42,.95,.86),(.42,.87,.9),.008,'brass')
    # basins on a floating top, mirror with light
    bx(1.8,.35,.5,.58,2.9,.3,'walh',.006);bx(1.8,.35,.8,.62,2.96,.05,'stone',.005);bx(1.8,.35,.47,.4,2.7,.012,'strip',0);bx(X-.012,.35,1.12,.02,2.9,1.35,'mirror',0);bx(X-.02,.35,1.085,.03,2.9,.022,'strip',0);light(1.95,.35,1.1,15,shape=(.05,2.8))
    for y in(-.35,1.05):lathe(1.78,y,.85,[(0,0),(.12,0),(.21,.08),(.235,.15),(.225,.15),(.2,.09),(.1,.02),(0,.018)],'cer',n=64,sx=.85,sy=1.05);tube([(2.02,y,.85),(2.02,y,1.16),(1.99,y,1.21),(1.9,y,1.2)],.012,'brass')
    lathe(1.75,.36,.85,[(0,0),(.04,0),(.045,.13),(.02,.15),(.02,.18)],'clay',n=40);soft(1.75,1.62,.9,.26,.36,.09,'white',e=.2,f=.4);soft(1.75,1.62,.98,.25,.35,.08,'sand',e=.2,f=.4)
    cyl(-1.65,.35,0,.17,.42,'oak');soft(-1.65,.35,.46,.28,.24,.07,'white',e=.2,f=.4);lathe(1.5,2.0,0,[(0,0),(.13,0),(.18,.3),(.19,.3),(.19,.27),(0,.26)],'clay',n=48);plant(1.5,2.0,.28,.95,.38,30,sz=.26);bx(-.6,.35,0,1.2,.62,.02,'white',.009)
    for y in(-1,.1,1.2):bx(0,y,-.0008,2*X,.004,.002,'black',0)
    for x in(-1.4,-.2,1.0):bx(x,0,-.0008,.004,2*Y,.002,'black',0)
    spots([(-1.1,1.3),(.2,1.5),(1.3,1.2),(-1.1,-.6),(.6,-.3)],H-.01,15)
outside()
if CLAY:
    g=mat('grey',(.36,.36,.37),.75);sky=0
    for o in sc.objects:
        if o.type in('MESH','CURVE'):
            if o.data.materials and o.data.materials[0].name[:2] in('gl','ra','pg'):o.hide_render=True;continue
            if o.type=='MESH' or 1:o.data.materials.clear();o.data.materials.append(g)
        elif o.type=='LIGHT':o.hide_render=True
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N,L=w.node_tree.nodes,w.node_tree.links;bg=next(x for x in N if x.type=='BACKGROUND')
if CLAY:bg.inputs[0].default_value=(.5,.52,.55,1);bg.inputs[1].default_value=.4;light(CAM[0],CAM[1]+.6,2.6,150,c=(1,1,1),shape=(2.4,2.4));light(-1 if ROOM!='kitchen' else 1,1.6,2.75,95,c=(1,1,1),shape=(2,2))
else:
    q=N.new('ShaderNodeTexCoord');s=N.new('ShaderNodeSeparateXYZ');r=N.new('ShaderNodeValToRGB');L.new(q.outputs['Generated'],s.inputs[0]);L.new(s.outputs[2],r.inputs[0]);E=r.color_ramp.elements;E[0].position=0;E[1].position=.5
    E[0].color=(.018,.022,.05,1) if NT else (.95,.78,.6,1);E[1].color=(.004,.006,.018,1) if NT else (.32,.5,.72,1);k=E.new(.1);k.color=(.03,.035,.085,1) if NT else (.75,.76,.78,1);L.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.0 if NT else 2.6
    if not NT:
        d=bpy.data.lights.new('sun','SUN');d.energy=15;d.angle=.012;d.color=(1,.77,.5);o=bpy.data.objects.new('sun',d);sc.collection.objects.link(o);dr={'living':(.8,-.62,-.36),'kitchen':(-.86,.42,-.4),'bedroom':(.8,.5,-.36),'bath':(.42,-.8,-.4)}[ROOM];o.rotation_euler=Vector(dr).to_track_quat('-Z','Y').to_euler()

c=bpy.data.cameras.new('c');c.lens_unit='FOV';c.angle=math.radians(92);c.clip_end=5000;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=CAM;o.rotation_euler=(Vector(AIM)-Vector(CAM)).to_track_quat('-Z','Y').to_euler();sc.camera=o
sc.render.engine='CYCLES';sc.cycles.samples=SPP;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.03;sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.max_bounces=7;sc.cycles.diffuse_bounces=5;sc.cycles.transparent_max_bounces=10;sc.cycles.sample_clamp_indirect=6;sc.cycles.caustics_reflective=False;sc.cycles.caustics_refractive=False
sc.render.resolution_x=W;sc.render.resolution_y=W*9//16;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.2 if CLAY else {'living':-.1,'kitchen':.55,'bedroom':.5,'bath':.75}[ROOM]+((-.35 if ROOM=='bath' else .05) if NT else 0)
sc.render.image_settings.file_format='PNG';sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
# where the picture was taken, for yard/building.html: position, target
print('SHOT',ROOM,CAM,AIM,X,Y,H)
