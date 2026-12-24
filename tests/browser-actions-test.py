import unittest, threading, pathlib, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from browser_actions import BrowserSession, Rejected, browser_path, selected, verified
class Fake:
    def __init__(self):
        self.ident=(77,2,("path","created","Chrome"),(1,2),(0,0,800,600))
        self.ids=[(1,),(2,)];self.active=(1,);self.hwnd=77;self.yes=True;self.executed=[];self.stop_on_consent=None
    def foreground(self):return self.hwnd
    def consent(self,msg):
        if self.stop_on_consent:self.stop_on_consent.set()
        return self.yes
    def inspect(self,_):return self.ident,selected(self.ids,self.active)
    def act(self,ident,before,action,cancel,ext):
        if cancel.is_set() or ext.is_set():raise Rejected("Stopped")
        self.executed.append(action)
        if action=="new":self.ids.append((3,));self.active=(3,)
        elif action in ("next","previous"):self.active=self.ids[(self.ids.index(self.active)+(1 if action=="next" else -1))%len(self.ids)]
        elif action=="close":self.ids.remove(self.active);self.active=self.ids[0]
        return selected(self.ids,self.active)
class Contract(unittest.TestCase):
    def setUp(self):
        self.n=Fake();self.s=BrowserSession(self.n,0);self.s.arm()
    def test_path(self):
        self.assertIsNotNone(browser_path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"))
        self.assertIsNone(browser_path(r"C:\Users\someone\chrome.exe"))
    def test_real_grammar_contract(self):
        for task in ("open new tab","next tab","previous tab","close tab"):
            self.assertEqual(self.s.run_task(task)["status"],"completed")
        self.assertEqual(self.n.executed,["new","next","previous","close"])
    def test_unknown(self):
        for t in ("click anything","type password","open google","Ctrl+A","send email","close all tabs"):
            with self.assertRaises(Rejected):self.s.prepare(t)
        self.assertFalse(self.n.executed)
    def test_decline(self):
        p=self.s.prepare("close tab");self.n.yes=False
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.executed)
    def test_stale_tabs(self):
        p=self.s.prepare("next tab");self.n.active=(2,)
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.executed)
    def test_mismatch(self):
        p=self.s.prepare("next tab");self.n.hwnd=99
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.executed)
    def test_identity(self):
        p=self.s.prepare("next tab");self.n.ident=(99,*self.n.ident[1:])
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.executed)
    def test_replay(self):
        p=self.s.prepare("new tab");self.s.confirm(p["proposal"])
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertEqual(len(self.n.executed),1)
    def test_cancellation(self):
        p=self.s.prepare("next tab");flag=threading.Event();self.n.stop_on_consent=flag
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"],flag)
        self.assertFalse(self.n.executed)
    def test_stop(self):
        p=self.s.prepare("next tab");self.s.reset()
        with self.assertRaises(Rejected):self.s.confirm(p["proposal"])
        self.assertFalse(self.n.executed)
    def test_last_tab(self):
        self.n.ids=[(1,)]
        with self.assertRaises(Rejected):self.s.prepare("close tab")
    def test_false_completion(self):
        before=selected([(1,),(2,)],(1,))
        self.assertFalse(verified(before,before,"new"))
        self.assertFalse(verified(before,before,"next"))
        self.assertFalse(verified(before,before,"close"))
if __name__=="__main__":unittest.main()
