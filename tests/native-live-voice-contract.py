"""Offline SAPI selection contract and installed recognizer discovery; no mic starts."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from native_live_voice import microsoft_desktop,microphone_tokens
class Token:
    def __init__(self,id,vendor,label=""):self.Id=id;self.vendor=vendor;self.label=label
    def GetAttribute(self,name):return self.vendor
    def GetDescription(self):return self.label
class Collection:
    def __init__(self,tokens):self.tokens=tokens;self.Count=len(tokens)
    def Item(self,i):return self.tokens[i]
assert microsoft_desktop(Token(r"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Recognizers\Tokens\MS-1033-DESK","Microsoft"),"recognizers")
assert microsoft_desktop(Token(r"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Voices\Tokens\TTS_MS_EN-US_DAVID","Microsoft"),"voices")
assert not microsoft_desktop(Token(r"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Recognizers\Tokens\MS-ONLINE","Microsoft"),"recognizers")
assert not microsoft_desktop(Token(r"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Recognizers\Tokens\MS-UNKNOWN","Other vendor"),"recognizers")
t=[Token("a","","Stereo Mix"),Token("b","","Microphone Array"),Token("c","","Microphone loopback"),Token("d","","Default audio input")]
assert microphone_tokens(Collection(t))==[t[1]]
print("PASS local desktop Microsoft recognizer/voice and microphone-only token filters; no loopback/cloud fallback",flush=True)
try:
    import pythoncom
    from win32com import client
    pythoncom.CoInitialize()
    r=client.Dispatch("SAPI.SpInprocRecognizer")
    c=r.GetRecognizers("","");known=[c.Item(i) for i in range(c.Count) if microsoft_desktop(c.Item(i),"recognizers")]
    print("Installed allowlisted desktop recognizers on CI:",len(known),"(physical microphone not started)",flush=True)
except Exception:
    print("Installed desktop SAPI unavailable on CI; typed fallback required. Physical microphone not started.",flush=True)
finally:
    try:pythoncom.CoUninitialize()
    except Exception:pass
