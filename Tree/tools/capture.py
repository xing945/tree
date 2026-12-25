"""Run only in a dedicated Ego Lite tab with this project's dist/sky.html loaded."""
from pathlib import Path
import json,subprocess,sys
P=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2 or not sys.argv[1].isdigit():
    sys.exit('请提供已打开本地 sky.html 的独立 Ego Lite 工作区编号。')
if (P/'frames').exists() and any((P/'frames').iterdir()):
    sys.exit('已有序列，请在新副本中取景。')
script="const base="+json.dumps(str(P))+", TASK_ID="+str(int(sys.argv[1]))+";\n"
script+=(P/'movie/capture.mjs').read_text()
subprocess.run(['ego-browser','nodejs'],input=script,text=True,check=True)

