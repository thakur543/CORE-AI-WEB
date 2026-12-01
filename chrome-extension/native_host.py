#!/usr/bin/env python3
"""CORE AI Chrome Native Messaging host. No arbitrary commands are accepted."""
import json, os, struct, subprocess, sys, time, urllib.request
from pathlib import Path

PORT=39321
BASE=f"http://127.0.0.1:{PORT}"
BUNDLE=Path(__file__).resolve().parent.parent
MODEL=BUNDLE/"core-lm-training"
CHECKPOINT=MODEL/"runs"/"20261130-115219"/"core_lm.pt"
STATE=Path(os.environ.get("LOCALAPPDATA",str(Path.home())))/"CORE-AI"
PID_FILE=STATE/"chrome-runtime.json"
LOG_FILE=STATE/"core-lm-chrome.log"

def read_exact(stream,n):
    parts=[]
    while n:
        part=stream.read(n)
        if not part:return None
        parts.append(part);n-=len(part)
    return b"".join(parts)

def reply(obj):
    raw=json.dumps(obj,ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I",len(raw))+raw);sys.stdout.buffer.flush()

def health():
    try:
        req=urllib.request.Request(BASE+"/health",headers={"Accept":"application/json"})
        with urllib.request.urlopen(req,timeout=1.0) as r:
            data=json.loads(r.read(65536).decode("utf-8"))
            return data if isinstance(data,dict) and data.get("ok") is True else None
    except Exception:return None

def listener():
    if os.name!="nt":return None
    ps=r"""
$ErrorActionPreference='SilentlyContinue'
$c=Get-NetTCPConnection -State Listen -LocalPort 39321|Select-Object -First 1 -ExpandProperty OwningProcess
if($c){$p=Get-CimInstance Win32_Process -Filter "ProcessId = $c";if($p){[pscustomobject]@{pid=$p.ProcessId;command=$p.CommandLine}|ConvertTo-Json -Compress}}
"""
    try:
        r=subprocess.run(["powershell.exe","-NoProfile","-NonInteractive","-Command",ps],capture_output=True,text=True,timeout=7,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        data=json.loads(r.stdout.strip()) if r.stdout.strip() else None
        return data if data and int(data.get("pid",0)) else None
    except Exception:return None

def verified(info):
    cmd=str((info or {}).get("command","")).lower()
    return "core_lm" in cmd and "serve" in cmd and str(PORT) in cmd and "core_lm.pt" in cmd

def status():
    h=health()
    if h:
        h=dict(h);h["runtimeReachable"]=True
        try:h["managedByCompanion"]=int(json.loads(PID_FILE.read_text()).get("pid",0))==int((listener() or {}).get("pid",0))
        except Exception:h["managedByCompanion"]=False
        return {"ok":True,"action":"status","health":h,"message":"CORE-LM is running." if h.get("loaded") else "Server online, but checkpoint is not loaded."}
    if listener():return {"ok":False,"action":"status","error":"Port 39321 is occupied by a process that did not return a valid CORE-LM health response."}
    return {"ok":True,"action":"status","runtimeReachable":False,"health":{"ok":False,"loaded":False},"message":"CORE-LM is stopped."}

def start():
    h=health()
    if h:return {"ok":True,"action":"start","alreadyRunning":True,"health":h,"message":"CORE-LM is already running."}
    if listener():return {"ok":False,"action":"start","error":"Port 39321 is already occupied; CORE AI left the other process untouched."}
    if not MODEL.is_dir():return {"ok":False,"action":"start","error":"Missing core-lm-training folder: "+str(MODEL)}
    if not CHECKPOINT.is_file():return {"ok":False,"action":"start","error":"Missing bundled checkpoint: "+str(CHECKPOINT)}
    try:import torch
    except Exception:return {"ok":False,"action":"start","error":"PyTorch is not installed for this Python. Run SETUP-CORE-LM-WINDOWS.bat, then reinstall the Companion."}
    STATE.mkdir(parents=True,exist_ok=True)
    log=open(LOG_FILE,"ab",buffering=0)
    flags=(getattr(subprocess,"DETACHED_PROCESS",8)|getattr(subprocess,"CREATE_NEW_PROCESS_GROUP",512)|getattr(subprocess,"CREATE_NO_WINDOW",0x08000000)) if os.name=="nt" else 0
    try:
        p=subprocess.Popen([sys.executable,"-m","core_lm","serve","--checkpoint",str(CHECKPOINT),"--host","127.0.0.1","--port",str(PORT)],cwd=str(MODEL),stdin=subprocess.DEVNULL,stdout=log,stderr=subprocess.STDOUT,creationflags=flags,close_fds=(os.name!="nt"))
        PID_FILE.write_text(json.dumps({"pid":p.pid,"created":time.time()}),encoding="utf-8")
    except Exception as e:
        log.close();return {"ok":False,"action":"start","error":"Could not launch CORE-LM: "+str(e)[:300]}
    for _ in range(30):
        h=health()
        if h:return {"ok":True,"action":"start","started":True,"health":h,"message":"CORE-LM started."}
        if p.poll() is not None:
            try:PID_FILE.unlink(missing_ok=True)
            except Exception:pass
            try:tail=LOG_FILE.read_text(encoding="utf-8",errors="replace")[-900:]
            except Exception:tail=""
            return {"ok":False,"action":"start","error":"CORE-LM exited while starting. "+tail}
        time.sleep(.5)
    return {"ok":True,"action":"start","started":True,"starting":True,"message":"CORE-LM is still starting; check status in a few seconds."}

def stop():
    info=listener()
    if not info:
        try:PID_FILE.unlink(missing_ok=True)
        except Exception:pass
        return {"ok":True,"action":"stop","stopped":True,"message":"CORE-LM is already stopped."}
    if not verified(info):return {"ok":False,"action":"stop","error":"Port 39321 belongs to a process not verified as CORE-LM. It was left untouched."}
    try:subprocess.run(["taskkill.exe","/PID",str(info["pid"]),"/T","/F"],capture_output=True,text=True,timeout=10,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    except Exception as e:return {"ok":False,"action":"stop","error":"Could not stop CORE-LM: "+str(e)[:200]}
    for _ in range(16):
        if not listener() and not health():
            try:PID_FILE.unlink(missing_ok=True)
            except Exception:pass
            return {"ok":True,"action":"stop","stopped":True,"message":"CORE-LM has been stopped."}
        time.sleep(.25)
    return {"ok":False,"action":"stop","error":"Windows did not confirm that CORE-LM stopped."}

def handle(m):
    if not isinstance(m,dict):return {"ok":False,"error":"Invalid message."}
    a=m.get("action")
    if a=="status":return status()
    if a=="start":return start()
    if a=="stop":return stop()
    if a=="restart":
        result=stop()
        return start() if result.get("ok") else result
    return {"ok":False,"error":"Only status/start/stop/restart are supported."}

def main():
    while True:
        head=read_exact(sys.stdin.buffer,4)
        if head is None:return
        size=struct.unpack("<I",head)[0]
        if size>1048576:return
        raw=read_exact(sys.stdin.buffer,size)
        if raw is None:return
        try:result=handle(json.loads(raw.decode("utf-8")))
        except Exception as e:result={"ok":False,"error":"Native helper error: "+str(e)[:300]}
        reply(result)

if __name__=="__main__":main()
