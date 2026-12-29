"""Change tracking with injected local frames and deterministic cancellation."""
import sys,threading
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from native_live_follow import follow,changed,StopKeys
from native_live_capture import NativeCapture,Monitor

class Control(threading.Event):
    loops=0
    def wait(self,delay):
        self.loops+=1
        if self.loops>14:self.set()
        return self.is_set()
class Capture:
    pixel=0
    def secure_ok(self):return True
    def monitors(self):return [1]
    def sample(self,m,r):return bytes([self.pixel]*120)
    def capture(self,m):return self.sample(m,None),20,2
class Model:
    def __init__(self):self.calls=[]
    def propose(self,question,frame,flag,context=None):
        self.calls.append(context)
        if len(self.calls)==1:cap.pixel=192
        return dict(action="guide",summary="Point here",x=123,y=456)
cap=Capture();model=Model();events=[]
def emit(name,data):
    events.append(name)
    if name=="guidance" and events.count("guidance")==1:cap.pixel=74
follow(cap,1,"Where?",model,Control(),emit,lambda:None,lambda:"Fast",99,lambda:1)
assert events==["reading","moving","reading","guidance","reading","guidance"],events
assert model.calls==[None,None,{"task":"Where?","answer":"Point here"}]
flag=Control();flag.set()
follow(cap,1,"Where?",model,flag,emit,lambda:None,lambda:"Fast",99,lambda:1)
assert len(model.calls)==3
m=Monitor("fixture",0,0,1920,1080,True)
cap=object.__new__(NativeCapture)
pixels=bytearray(192*108*3)
cap._pixels=lambda m,probe:(pixels.copy(),192,108)
sample=lambda:cap.sample(m,(0,0,400,120))
before=sample();pixels[0:80]=b'\xff'*80
assert not changed(before,sample())
pixels[-80:]=b'\xff'*80
assert changed(before,sample())
k=StopKeys()
assert not k.check(lambda x:x==27,1) and not k.check(lambda x:x==27,1.1)
assert not k.check(lambda x:False,1.2) and k.check(lambda x:x==27,1.4)
assert k.check(lambda x:x in (17,16,123),2)
print("PASS stale model output dropped, unchanged frames skipped, context, overlay exclusion, cancellation, double Escape and emergency chord")

from native_live_follow import follow_turn
from live_vision import history_messages
for text in ('Actually, please stop','रुक जाओ','stop watching','hey core, please stop','ఆపండి'):
    assert follow_turn(text)[0]=='stop',text
for text in ('Actually, compare these', 'Wait, is it wider now?', 'क्या बदला', 'ఏం మారింది', 'and now?'):
    assert follow_turn(text)[0]=='read',text
for text in ('Actually, open Notepad', 'click that', 'instead send a message','write the text'):
    assert follow_turn(text)[0]=='review',text
for text in ('hold on', 'ఆగు', 'pause', 'ruko zara'):
    assert follow_turn(text)[0]=='pause',text

class Sequence:
    def __init__(self): self.history=[]
    def propose(self,question,frame,flag,context=None):
        self.history.append(context)
        return dict(action="none",x=None,y=None,summary="View "+str(len(self.history)))
model=Sequence()
cap=Capture()
stop=Control()
def advance(name,data):
    if name=='guidance':cap.pixel=255-cap.pixel
follow(cap,1,"What changed?",model,stop,advance,lambda:None,lambda:'Fast',99,lambda:1)
assert len(model.history)==7
assert [h['answer'] for h in model.history[-1]]==['View 3','View 4','View 5','View 6']
assert model.history[2][0]['answer']=='View 1'
assert len(history_messages(model.history[-1],visual=True))==8
print('PASS direct read-only revisions, review boundaries, multilingual stop and last four stable turns')
