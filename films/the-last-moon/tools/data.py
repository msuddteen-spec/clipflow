"""Shaped glyph outlines (HarfBuzz + Kanit) and the hourly Moon ephemeris (Swiss Ephemeris, checked against JPL Horizons).
usage: data.py <kanit files dir> <DejaVuSans.ttf> <out.json>"""
import sys, json, io, math, uharfbuzz as hb, swisseph as swe
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
D,DJ,OUT=sys.argv[1:4]; cache={}
def font(sub,w):
    if (sub,w) not in cache:
        f=TTFont(f'{D}/kanit-{sub}-{w}-normal.woff2'); f.flavor=None; b=io.BytesIO(); f.save(b); cache[sub,w]=(f,hb.Font(hb.Face(b.getvalue())))
    return cache[sub,w]
def draw(gs,name,ox,oy,out):
    pen=DecomposingRecordingPen(gs); gs[name].draw(pen)
    for op,a in pen.value:
        if op=='moveTo': out.append(['M',a[0][0]+ox,a[0][1]+oy])
        elif op=='lineTo': out.append(['L',a[0][0]+ox,a[0][1]+oy])
        elif op=='qCurveTo':
            for c,e in decomposeQuadraticSegment(a): out.append(['Q',c[0]+ox,c[1]+oy,e[0]+ox,e[1]+oy])
        elif op=='curveTo': out.append(['C',*[v for q in a for v in (q[0]+ox,q[1]+oy)]])
        elif op in('closePath','endPath'): out.append(['Z'])
def shape(text,sub,w,track=0):
    f,h=font(sub,w); buf=hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(h,buf)
    x=0; out=[]; gs=f.getGlyphSet(); order=f.getGlyphOrder()
    for i,p in zip(buf.glyph_infos,buf.glyph_positions):
        assert i.codepoint!=0,(text,'missing glyph')
        draw(gs,order[i.codepoint],x+p.x_offset,p.y_offset,out); x+=p.x_advance+(track if p.x_advance else 0)
    return {'adv':x-track,'cmd':[[c[0]]+[round(v,1) for v in c[1:]] for c in out]}
g={k:shape(k,'thai',700,14) for k in ['ความกลัว','ความผิดหวัง','ความเสียใจ','สิ่งที่ควบคุมไม่ได้']}
for k,w,t in [('THE LAST',500,150),('MOON',700,40),('2026',700,10),('2027',700,10)]: g[k]=shape(k,'latin',w,t)
dj=TTFont(DJ); gs=dj.getGlyphSet(); cm=dj.getBestCmap(); z=[]
for i in range(12):
    o=[]; draw(gs,cm[0x2648+i],0,0,o); z.append(o)
F=swe.FLG_MOSEPH; AU=149597870.7; full=swe.julday(2026,12,24,1+28/60)
eph=[]
for k in range(-664,1,2):
    m=swe.calc_ut(full+k/24,swe.MOON,F)[0]; s=swe.calc_ut(full+k/24,swe.SUN,F)[0]; eph.append([k,round(m[2]*AU,1),round(m[0],3),round(s[0],3)])
json.dump({'glyph':g,'zodiac':z,'zupm':dj['head'].unitsPerEm,'eph':eph},open(OUT,'w'),ensure_ascii=False,separators=(',',':')); print(eph[0],eph[-1])
