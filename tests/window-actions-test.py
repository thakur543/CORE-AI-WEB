"""Contract tests exercise the same session gate, no native desktop injection."""
import sys, threading, unittest, os, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from window_actions import Session,Rejected,supported_path,check_text,CALC
class Fake:
    def __init__(self,app="Calculator"):
        self.app=app;self.hwnd=42;self.geometry=(0,0,500,500);self.state="0" if app=="Calculator" else None
        self.allow=True;self.calls=[];self.before_consent=None
    def foreground(self):return self.hwnd
    def inspect(self,h):
        key="num2Button" if self.app=="Calculator" else "classicEdit"
        return (h,51,self.app,self.geometry),{key:{"id":key,"label":"2" if self.app=="Calculator" else "Empty note editor","kind":"invoke" if self.app=="Calculator" else "write","runtime":(3,4),"bounds":(10,10,20,20),"wrapper":None,"state":self.state}}
    def consent(self,message):
        if self.before_consent:self.before_consent()
        return self.allow
    def run(self,target,text,cancel):
        if cancel.is_set():raise Rejected('Stopped')
        self.calls.append((target["id"],text));self.state="2"
class Tests(unittest.TestCase):
    def setUp(self):
        self.n=Fake();self.s=Session(self.n,delay=0);self.s.arm()
    def test_confirm_and_reobserve(self):
        p=self.s.prepare("num2Button");self.assertFalse(self.n.calls)
        r=self.s.confirm(p["proposal"]);self.assertEqual(r["display"],"2");self.assertEqual(r["history"],["2"])
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
    def test_unavailable_control(self):
        with self.assertRaises(Rejected):self.s.prepare("arbitraryShell")
    def test_native_decline(self):
        p=self.s.prepare("num2Button");self.n.allow=False
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_stale_display(self):
        p=self.s.prepare("num2Button");self.n.state="7"
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_changed_geometry(self):
        p=self.s.prepare("num2Button");self.n.geometry=(0,0,600,500)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_focus_changed(self):
        p=self.s.prepare("num2Button");self.n.before_consent=lambda:setattr(self.n,"hwnd",99)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_stop_before_confirm(self):
        p=self.s.prepare("num2Button");self.s.cancel.set()
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_stop_during_consent(self):
        p=self.s.prepare("num2Button");self.n.before_consent=self.s.cancel.set
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_expired(self):
        p=self.s.prepare("num2Button");self.s.pending=(*self.s.pending[:4],time.monotonic()-120)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.calls)
    def test_literal_only(self):
        n=Fake("Notepad");s=Session(n,delay=0);s.arm()
        for bad in ("password: 123", "x\t", "", "x"*501):
            with self.assertRaises(Rejected):s.prepare("classicEdit",bad)
        p=s.prepare("classicEdit","hello CORE Live");self.assertEqual(p["text"],"hello CORE Live")
        self.assertEqual(s.confirm(p["proposal"])["status"],"completed")
        self.assertEqual(n.calls,[("classicEdit","hello CORE Live")]);self.assertIsNone(s.identity)
    def test_model_never_executes(self):
        class Brain:
            def plan_window(self,task,state,flag):return "num2Button"
        p=self.s.plan(Brain(),"press 2",threading.Event())
        self.assertEqual(p["target"],"2");self.assertFalse(self.n.calls)
    def test_bounded_expression_queue(self):
        class Calculator(Fake):
            def inspect(self,h):
                ident,_=super().inspect(h)
                return ident,{k:{"id":k,"label":v,"kind":"invoke","runtime":(i,),"bounds":(10,10,20,20),"wrapper":None,"state":self.state} for i,(k,v) in enumerate(CALC.items())}
        n=Calculator();s=Session(n,delay=0);s.arm()
        p=s.expression("Calculate 2 + 3")
        self.assertFalse(n.calls)
        self.assertEqual(p["queued"],5)
        for key in ("clearButton","num2Button","plusButton","num3Button","equalButton"):
            self.assertEqual(s.queue[0],key)
            result=s.confirm(p["proposal"])
            self.assertEqual(n.calls[-1][0],key)
            if result["queued"]:p=s.expression()
        self.assertEqual(result["queued"],0)
        with self.assertRaises(Rejected):s.expression("2 + 3; run shell")
    def test_forged_app(self):
        self.assertIsNone(supported_path(r"C:\Users\Me\notepad.exe"))
        self.assertIsNone(supported_path(r"C:\Temp\calc.exe"))
        self.assertEqual(supported_path(os.environ.get("SystemRoot",r"C:\Windows")+r"\System32\notepad.exe"),"Notepad")
if __name__=="__main__":unittest.main(verbosity=2)
