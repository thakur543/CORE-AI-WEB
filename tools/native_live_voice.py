"""Optional Windows installed desktop SAPI only; no network or cloud fallback."""
from __future__ import annotations
import os,re,threading,time

def microsoft_desktop(token,kind):
    try:
        key=str(token.Id).casefold();vendor=str(token.GetAttribute("Vendor")).casefold()
        # SAPI desktop token category, not an online/OneCore service.
        name=key.rsplit("\\",1)[-1]
        return ("\\microsoft\\speech\\"+kind+"\\tokens\\" in key and "microsoft" in vendor and (name.startswith("ms-") or kind=="voices" and name.startswith("tts_ms_")))
    except Exception:return False

def microphone_tokens(inputs):
    """Do not select stereo mix, monitor output, or arbitrary loopback input."""
    result=[]
    for i in range(inputs.Count):
        token=inputs.Item(i)
        try:
            label=str(token.GetDescription()).casefold()
            if re.search(r"\b(?:microphone|mic)\b",label) and not re.search(r"stereo mix|loopback|what u hear|monitor output",label):result.append(token)
        except Exception:pass
    return result

class LocalVoice:
    def __init__(self):
        self.lock=threading.Lock();self.rec_cancel=None;self.tts_cancel=None
    def stop(self):
        with self.lock:
            if self.rec_cancel:self.rec_cancel.set()
            if self.tts_cancel:self.tts_cancel.set()
    def stop_listening(self):
        with self.lock:
            if self.rec_cancel:self.rec_cancel.set()
    def listen(self,on_final,on_status):
        self.stop_listening();cancel=threading.Event()
        with self.lock:self.rec_cancel=cancel
        def work():
            pythoncom=None;recognizer=grammar=events=None
            try:
                if os.name!="nt":raise OSError("Windows local speech only")
                import pythoncom
                from win32com import client
                pythoncom.CoInitialize()
                if cancel.is_set():return
                recognizer=client.Dispatch("SAPI.SpInprocRecognizer")
                engines=recognizer.GetRecognizers("","")
                valid=[engines.Item(i) for i in range(engines.Count) if microsoft_desktop(engines.Item(i),"recognizers")]
                if not valid:raise OSError("No installed Microsoft desktop recognizer")
                recognizer.Recognizer=valid[0]
                inputs=microphone_tokens(recognizer.GetAudioInputs("",""))
                if not inputs:raise OSError("No identifiable installed microphone input")
                recognizer.AudioInput=inputs[0]
                context=recognizer.CreateRecoContext()
                context.EventInterests=16|32 # final plus on-screen hypothesis, never execute partial text
                grammar=context.CreateGrammar(1);grammar.DictationLoad("",0)
                class Sink:
                    def OnHypothesis(self,stream,position,result):
                        if cancel.is_set():return
                        try:text=str(client.Dispatch(result).PhraseInfo.GetText()).strip()
                        except Exception:return
                        if text and not cancel.is_set():on_status("Hearing · "+text[:70])
                    def OnRecognition(self,stream,position,kind,result):
                        if cancel.is_set():return
                        try:text=str(client.Dispatch(result).PhraseInfo.GetText()).strip()
                        except Exception:return
                        if not text:return
                        cancel.set();on_final(text)
                events=client.WithEvents(context,Sink)
                if cancel.is_set():return
                recognizer.State=1;grammar.DictationSetState(1)
                on_status("Listening · local microphone")
                while not cancel.wait(.04):pythoncom.PumpWaitingMessages()
            except Exception:
                if not cancel.is_set():on_status("Installed local microphone unavailable · Type a task")
            finally:
                try:
                    if grammar is not None:grammar.DictationSetState(0)
                    if recognizer is not None:recognizer.State=3
                    if events is not None:events.close()
                except Exception:pass
                if pythoncom is not None:
                    try:pythoncom.CoUninitialize()
                    except Exception:pass
        threading.Thread(target=work,daemon=True).start()
    def speak(self,text,on_done):
        with self.lock:
            if self.tts_cancel:self.tts_cancel.set()
            cancel=threading.Event();self.tts_cancel=cancel
        def work():
            pythoncom=None;voice=None
            try:
                if os.name!="nt":return
                import pythoncom
                from win32com import client
                pythoncom.CoInitialize()
                voice=client.Dispatch("SAPI.SpVoice")
                tokens=voice.GetVoices("","")
                local=[tokens.Item(i) for i in range(tokens.Count) if microsoft_desktop(tokens.Item(i),"voices")]
                if not local or cancel.is_set():return
                voice.Voice=local[0];voice.Speak(str(text)[:240],1)
                while not cancel.is_set() and not voice.WaitUntilDone(50):pass
                if cancel.is_set():voice.Speak("",2)
            except Exception:pass
            finally:
                if pythoncom is not None:
                    try:pythoncom.CoUninitialize()
                    except Exception:pass
                on_done()
        threading.Thread(target=work,daemon=True).start()
