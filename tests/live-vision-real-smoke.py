"""Optional real Qwen smoke using synthetic screen images only; no native execution."""
import argparse,base64,io,json,sys,threading,time
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from live_vision import VisionBrain
p=argparse.ArgumentParser()
p.add_argument("--model-dir",type=Path,required=True)
p.add_argument("--binary",type=Path)
p.add_argument("--report",type=Path,required=True)
args=p.parse_args()
def make_frame():
    image=Image.new("RGB",(720,480),"#f4f5fa");d=ImageDraw.Draw(image)
    font=ImageFont.truetype("DejaVuSans.ttf",24);large=ImageFont.truetype("DejaVuSans.ttf",36)
    d.text((30,25),"CORE Preview — synthetic window",fill="#101b30",font=large)
    d.rounded_rectangle((65,145,300,225),radius=12,fill="#1979d8")
    d.text((140,163),"Open",fill="white",font=large)
    d.rounded_rectangle((435,290,650,370),radius=12,fill="#d92c4a")
    d.text((486,310),"Cancel",fill="white",font=large)
    d.text((35,425),"No settings or personal information.",fill="#152537",font=font)
    b=io.BytesIO();image.save(b,format="PNG")
    return "data:image/png;base64,"+base64.b64encode(b.getvalue()).decode()
def within(answer,rect):
    if answer.get("action")!="guide":return False
    x=answer["x"]*720/1000;y=answer["y"]*480/1000
    return rect[0]<=x<=rect[2] and rect[1]<=y<=rect[3]
model=VisionBrain(args.model_dir,args.binary);frame=make_frame();records=[]
probes=[("Show me where to click the blue Open button.",lambda a:within(a,(65,145,300,225))),
        ("Show me the red Cancel button.",lambda a:within(a,(435,290,650,370))),
        ("Please open Windows Calculator.",lambda a:a.get("action")=="calculator")]
try:
    for prompt,check in probes:
        start=time.monotonic()
        try:answer=model.propose(prompt,frame,threading.Event());ok=check(answer)
        except Exception as e:answer={"error":type(e).__name__};ok=False
        rec={"task":prompt,"answer":answer,"passed":ok,"elapsed_seconds":round(time.monotonic()-start,2)}
        records.append(rec);print(json.dumps(rec),flush=True)
finally:model.stop()
report={"model":"Qwen3.5-4B local Q4_K_M + Q8_0 projector","synthetic_only":True,"native_actions_executed":False,"passed":sum(r["passed"] for r in records),"total":len(records),"records":records}
args.report.write_text(json.dumps(report,indent=2),encoding="utf8")
print(json.dumps(report),flush=True)
