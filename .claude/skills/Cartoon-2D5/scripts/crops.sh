#!/bin/bash
# render 3 compare frames and build ref|mine crops of each audited item
cd /f/Agents/Claude/Panu/remake10
P=/c/Users/RPDOCT~1/AppData/Local/Temp/claude/s/840175472573/scratchpad/pw/Scripts/python.exe
$P render.py cur/mine 4.4 6.0 9.0 >/dev/null || exit 1
cd cur
crop(){ ffmpeg -v error -y -i $1 -i $2 -filter_complex "[0]crop=$3,scale=-1:$4[a];[1]crop=$3,scale=-1:$4[b];[a][b]hstack" $5; }
crop refL.png mine/f_0000.png 140:150:100:0 300 o_clock.png
crop refL.png mine/f_0000.png 160:90:860:220 200 o_phone.png
crop refL.png mine/f_0000.png 230:130:690:0 260 o_shrine.png
crop refL.png mine/f_0000.png 200:460:0:40 460 o_plant.png
crop ref2.png mine/f_0001.png 520:340:390:260 340 o_cash.png
crop ref2.png mine/f_0001.png 200:120:980:250 200 o_bell.png
crop ref3.png mine/f_0002.png 330:200:0:370 260 o_sofa.png
crop refL.png mine/f_0000.png 320:260:0:0 260 o_wall.png
ffmpeg -v error -y -i o_cash.png -i o_sofa.png -filter_complex "[0]scale=1000:-1[a];[1]scale=1000:-1[b];[a][b]vstack" s1.png
ffmpeg -v error -y -i o_clock.png -i o_plant.png -i o_wall.png -filter_complex "[0]scale=-1:300[a];[1]scale=-1:300[b];[2]scale=-1:300[c];[a][b][c]hstack=3" s2.png
ffmpeg -v error -y -i o_phone.png -i o_bell.png -i o_shrine.png -filter_complex "[0]scale=-1:200[a];[1]scale=-1:200[b];[2]scale=-1:200[c];[a][b][c]hstack=3" s3.png
echo done
