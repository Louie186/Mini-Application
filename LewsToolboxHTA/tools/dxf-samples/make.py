# Makes the test files in tests/dxf (needs ezdxf): python make.py ../../tests/dxf . Own made-up units, no project data
import ezdxf,sys
from ezdxf.enums import TextEntityAlignment as TA
O=sys.argv[1]+'/'
def wall(ms,x1,y1,x2,y2,t,l):   # two faces, no caps
    if y1==y2: ms.add_line((x1,y1-t/2),(x2,y1-t/2),{'layer':l}); ms.add_line((x1,y1+t/2),(x2,y1+t/2),{'layer':l})
    else: ms.add_line((x1-t/2,y1),(x1-t/2,y2),{'layer':l}); ms.add_line((x1+t/2,y1),(x1+t/2,y2),{'layer':l})
def door(doc,name,w,k=1,lay='0'):
    b=doc.blocks.new(name,base_point=(5*k,0)); b.add_line((5*k,0),(5*k,w),{'layer':lay}); b.add_arc((5*k,0),w,0,90,{'layer':lay})
# 1: the way Revit writes it: mm, far from 0,0, rooms as polylines, tags as mtext, doors as blocks
d=ezdxf.new('R2013',units=4); m=d.modelspace(); X,Y=512345678.0,-2451000.0
A=lambda *p:[v+(X if i%2==0 else Y) for i,v in enumerate(p)]
def W(a,b,c,e,t=200): wall(m,*A(a,b,c,e),t,'A-WALL')
W(0,100,3000,100); W(4000,100,11000,100)            # corridor side with entrance 3000-4000
W(100,0,100,8000); W(10900,0,10900,8000)
W(5000,200,5000,3200,150); W(5000,4100,5000,8000,150)   # living | bedrooms
W(5075,3000,7200,3000,150); W(8100,3000,10800,3000,150)
W(8000,200,8000,2925,150)
for a,b in((200,4900),(5075,10800)):
    wall(m,*A(a,7950,b,7950),60,'A-GLAZ')
door(d,'Door-Single - 900',900); m.add_blockref('Door-Single - 900',A(3000,200),{'layer':'A-DOOR'}); m.add_blockref('Door-Single - 900',A(5000,3200),{'layer':'A-DOOR','rotation':0}); m.add_blockref('Door-Single - 900',A(8100,3075),{'layer':'A-DOOR','xscale':-1})
f=d.blocks.new('Sofa'); f.add_lwpolyline([(0,0),(2200,0),(2200,900),(0,900)],close=True); m.add_blockref('Sofa',A(1200,5500),{'layer':'I-FURN'})
def room(pts,n,no,a,x,y):
    m.add_lwpolyline([tuple(A(*p)) for p in pts],close=True,dxfattribs={'layer':'A-AREA'})
    m.add_mtext('{\\fArial|b0|i0;'+n+'}\\P'+no+'\\P'+a+' m\\U+00B2',{'layer':'A-AREA-IDEN','char_height':150,'insert':A(x,y)})
room([(200,200),(4925,200),(4925,7900),(200,7900)],'LIVING ROOM','801-1','36.4',1500,4500)
room([(5075,3075),(10800,3075),(10800,7900),(5075,7900)],'MASTER BEDROOM','801-2','27.6',7000,5500)
room([(5075,200),(7925,200),(7925,2925),(5075,2925)],'KITCHEN','801-3','7.8',6000,1500)
room([(8075,200),(10800,200),(10800,2925),(8075,2925)],'BATH','801-4','7.4',9000,1500)
m.add_linear_dim(base=A(0,-900),p1=A(0,0),p2=A(11000,0),dxfattribs={'layer':'A-ANNO-DIMS'}).render()
m.add_text('GENERAL NOTE',dxfattribs={'layer':'A-ANNO-NOTE','height':200}).set_placement(A(200,-3000))
m.add_line(A(-9000,0),A(30000,0),{'layer':'S-GRID'})
d.layers.add('A-WALL-OLD'); d.layers.get('A-WALL-OLD').off(); m.add_line(A(-9000,0),A(30000,9000),{'layer':'A-WALL-OLD'})
d.saveas(O+'Tower 1 - 1BRA.dxf')
# 2: a hand-made one: metres, no unit in the file, own layer names, windows on the left, old format, room names only
d=ezdxf.new('R12'); m=d.modelspace(); m.add_polyline2d([(0,0),(6,0),(6,9),(0,9)],close=True,dxfattribs={'layer':'MW-01'}); m.add_polyline2d([(.2,.2),(5.8,.2),(5.8,8.8),(.2,8.8)],close=True,dxfattribs={'layer':'MW-01'})
wall(m,.2,3,4,3,.1,'MW-01'); m.add_line((.05,3.5),(.05,8.5),{'layer':'WINDOW'}); m.add_line((.15,3.5),(.15,8.5),{'layer':'WINDOW'}); m.add_text('Studio',dxfattribs={'height':.2,'layer':'TXT'}).set_placement((3,6),align=TA.MIDDLE_CENTER); m.add_text('Shower',dxfattribs={'height':.2,'layer':'TXT'}).set_placement((2,1.5))
d.header['$INSUNITS']=0; d.saveas(O+'studio_a.dxf')
# 3: slanted wall and a curved one, big
d=ezdxf.new('R2018',units=4); m=d.modelspace()
import math
p=[(0,0),(14000,0),(18000,7000),(18000,12000),(0,12000)]
def off(p,t):
    from ezdxf.math import offset_vertices_2d,Vec2
    return [tuple(v) for v in offset_vertices_2d(p,t,closed=True)]
m.add_lwpolyline(p,close=True,dxfattribs={'layer':'A-WALL-EXTR'}); m.add_lwpolyline(off(p,250),close=True,dxfattribs={'layer':'A-WALL-EXTR'})
m.add_arc((6000,6000),2000,0,180,dxfattribs={'layer':'A-WALL'}); m.add_arc((6000,6000),2150,0,180,dxfattribs={'layer':'A-WALL'})
m.add_line((400,11800),(17000,11800),{'layer':'A-GLAZ-CWMG'}); m.add_lwpolyline([(300,300),(9000,300),(9000,5000),(5000,5000),(5000,11700),(300,11700)],close=True,dxfattribs={'layer':'A-AREA'}); m.add_text('LOUNGE',dxfattribs={'height':200,'layer':'A-AREA-IDEN'}).set_placement((800,800)); 
d.saveas(O+'SUPERIOR SUITE-A.dxf')
d=ezdxf.new('R2013',units=4); d.modelspace().add_line((0,0),(5000,0),{'layer':'A-ANNO'}); d.saveas(O+'T2 2BRA.dxf')
