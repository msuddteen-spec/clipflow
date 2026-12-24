"""camera and actors for the cover picture.  usage: cover_plate.py out.bin; film data out.bin 0 1 1080 1920 14 > plate.rgb"""
import sys; OUT = sys.argv[1]; sys.argv = ['x', 'data']
import shots as S, numpy as np
A=S.A; o=b''
for e,p,az,el,r in ((A(-24,18,18),A(13,-28,21.5),140,8.4,112),):
    b=e+r*S.dirv(az,el); d=S.dirv(az-90-4,6)
    S.s8santa=lambda t,ahead=0.,b=b,d=d: b+d*((t-56)*12+ahead)
    c=lambda t,u,e=e,p=p: dict(e=e, p=p, fov=55, focus=60, lens=.03, a=(1.2,1,1,-.3), at=26, again=2.3, moon=(20,26,.4), haze=.0013, lamps=3.2, expo=1.14, snow=.3, santa=1)
    S.s8=c; S.SHOTS[:]=[(0,60,c)]; q=S.record(56.); q[52]=len(o)%97; o+=q.tobytes()
open(OUT, 'wb').write(o)
