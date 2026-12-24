"""Real local Qwen with synthetic allowlisted Calculator UIA state."""
import sys,threading
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from live_vision import VisionBrain,default_dir
from window_actions import CALC
brain=VisionBrain(default_dir())
try:
    state={"app":"Calculator","controls":[{"id":k,"label":v,"kind":"invoke"} for k,v in CALC.items()],"display":"0","history":[],"remaining":24}
    answer=brain.plan_window("Press the digit 2",state,threading.Event())
    print("Real Qwen safe control plan:",answer,flush=True)
    assert answer=="num2Button",answer
finally:brain.stop()
