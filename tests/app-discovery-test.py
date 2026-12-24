"""Discovery guard contracts with simulated native backend only."""
import sys,threading,unittest,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from app_discovery import Discovery,Rejected,safe_label
class Fake:
    def __init__(self):
        self.h=41;self.rect=(0,0,400,400);self.open=0;self.calls=[];self.consent_yes=True;self.hook=None;self.label="Color options"
    def foreground(self):return self.h
    def consent(self,msg):
        if self.hook:self.hook()
        return self.consent_yes
    def inspect(self,hwnd,salt):
        a={"id":"abc","label":self.label,"type":"ComboBox","verb":"expand" if self.open==0 else "collapse","state":self.open,"runtime":(5,6),"bounds":(10,10,100,40),"hwnd":123,"class":"ComboBox","wrapper":None}
        b={"id":"def","label":"Ordinary button","type":"Button","verb":None,"state":None,"runtime":(7,8),"bounds":(110,10,180,40),"hwnd":0,"class":"","wrapper":None}
        return (hwnd,25,("app.exe","start","app.exe"),(1,2),self.rect),{"abc":a,"def":b}
    def execute(self,identity,target,verb,cancel):
        if cancel.is_set():raise Rejected("Stopped")
        self.calls.append((target["id"],verb));self.open=1-self.open
class Tests(unittest.TestCase):
    def setUp(self):
        self.n=Fake();self.s=Discovery(self.n,delay=0);self.s.arm(threading.Event())
    def test_expand_collapse(self):
        p=self.s.prepare("abc","expand");self.assertFalse(self.n.calls)
        r=self.s.confirm(p["proposal"]);self.assertEqual(r["controls"][0]["verb"],"collapse")
        p=self.s.prepare("abc","collapse");self.s.confirm(p["proposal"])
        self.assertEqual(self.n.calls,[("abc","expand"),("abc","collapse")])
    def test_unknown_button(self):
        for key,verb in (("def","expand"),("abc","click"),("abc","type"),("abc","select")):
            with self.assertRaises(Rejected):self.s.prepare(key,verb)
    def test_stale_state(self):
        p=self.s.prepare("abc","expand");self.n.open=1
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_stale_geometry(self):
        p=self.s.prepare("abc","expand");self.n.rect=(0,0,500,500)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_changed_label(self):
        p=self.s.prepare("abc","expand");self.n.label="Other"
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_decline(self):
        p=self.s.prepare("abc","expand");self.n.consent_yes=False
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_focus_switch(self):
        p=self.s.prepare("abc","expand");self.n.hook=lambda:setattr(self.n,"h",99)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_stop(self):
        p=self.s.prepare("abc","expand");self.n.hook=self.s.cancel.set
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_replay(self):
        p=self.s.prepare("abc","expand");self.s.confirm(p["proposal"])
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
    def test_expired(self):
        p=self.s.prepare("abc","expand");self.s.pending=(*self.s.pending[:4],time.monotonic()-90)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
    def test_guide_read_only(self):
        class Brain:
            def guide_app(self,task,state,flag):return {"target":"abc","summary":"Color options expands the choices."}
        p=self.s.guide(Brain(),"Show color options",threading.Event())
        self.assertEqual(p["guidance"]["target"],"abc");self.assertIsNone(self.s.pending);self.assertFalse(self.n.calls)
    def test_sensitive_labels(self):
        for text in ("Password","Send message","Delete","payment","https://private.example","name@example.org","12345678",""):
            self.assertIsNone(safe_label(text),text)
        self.assertEqual(safe_label("Color options"),"Color options")
if __name__=="__main__":unittest.main(verbosity=2)
