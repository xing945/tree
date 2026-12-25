"""Run from an extracted project after capture. Optional audio must be ready to use."""
import os,subprocess as sp,sys,shutil
from pathlib import Path
p=Path(__file__).resolve().parents[1]
ff=os.getenv('FFMPEG') or shutil.which('ffmpeg')
if not ff: sys.exit('需要 FFmpeg，或将 FFMPEG 环境变量设为它的路径。')
if any(not (p/'frames'/f'{n:04}.jpg').is_file() for n in range(650)):
    sys.exit('请先取景，缺少 0000.jpg 至 0649.jpg。')
target=p/'Christmas.mp4'
if target.exists():sys.exit('已有同名视频，请在新的副本中合成。')
audio=['-i',str(Path(sys.argv[1]).resolve()),'-map','0:v','-map','1:a','-af','apad','-shortest','-ar','48000','-ac','2','-c:a','aac','-b:a','256k'] if len(sys.argv)>1 else ['-an']
sp.run([sys.executable,'movie/source_reel.py'],cwd=p,check=True)
cmd=[ff,'-nostdin','-loglevel','error','-n','-f','rawvideo','-pixel_format','rgb24','-video_size','1920x1080','-framerate','30','-i','pipe:0']+audio+[
    '-vf','scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
    '-c:v','libx264','-threads','6','-crf','14.6','-preset','medium','-profile:v','high','-level','4.1','-maxrate','35M','-bufsize','48M','-g','60','-bf','3',
    '-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-color_range','tv','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart','-video_track_timescale','30000',str(target)]
with sp.Popen([sys.executable,'movie/scroll.py','film'],cwd=p,stdout=sp.PIPE) as proc:
    sp.run(cmd,stdin=proc.stdout,cwd=p,check=True)
    if proc.wait():sys.exit('取帧中断，输出未通过检查。')
print(target.name)

