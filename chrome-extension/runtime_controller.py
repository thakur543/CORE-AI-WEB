#!/usr/bin/env python3
"""CORE AI local runtime controller.

Runs on loopback only. Browser controls are accepted only from the official
CORE AI HTTPS origin, with a strict Host check and a small fixed action set.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

CONTROL_HOST = "127.0.0.1"
CONTROL_PORT = 39322
RUNTIME_HOST = "127.0.0.1"
RUNTIME_PORT = 39321
ORIGIN = "https://thakur543.github.io"
EXPECTED_HOST = f"{CONTROL_HOST}:{CONTROL_PORT}"
HOST_NAME = "CORE AI Local Runtime Controller"

STATE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "CORE-AI"
CONFIG_FILE = STATE / "controller-config.json"
SERVICE_LOG = STATE / "controller-service.log"
PID_FILE = STATE / "chrome-runtime.json"
RUNTIME_LOG = STATE / "core-lm-chrome.log"
RUNTIME_BASE = f"http://{RUNTIME_HOST}:{RUNTIME_PORT}"
MAX_BODY = 4096


def log(message):
    try:
        STATE.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime("%Y-%m-%d %H:%M:%S")
        with SERVICE_LOG.open("a", encoding="utf-8") as stream:
            stream.write(f"{stamp} pid={os.getpid()} {message}\n")
    except Exception:
        pass


def load_config():
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        python_path = Path(data["pythonPath"])
        bundle_root = Path(data["bundleRoot"])
        wsl_distro = str(data.get("wslDistro") or "").strip()
        linux_user = str(data.get("linuxUser") or "").strip()
        if not python_path.is_file():
            raise FileNotFoundError(f"Windows controller Python is missing: {python_path}")
        if not bundle_root.is_dir():
            raise FileNotFoundError(f"CORE AI bundle folder missing: {bundle_root}")
        if not wsl_distro:
            raise RuntimeError("WSL distribution is not configured. Run INSTALL-CORE-AI-WSL-RUNTIME.bat once.")
        model_root = bundle_root / "core-lm-training"
        if not (model_root / "core_lm" / "server.py").is_file():
            raise FileNotFoundError(f"CORE-LM source folder is missing: {model_root}")
        pointer = model_root / "runs" / "active-checkpoint.json"
        checkpoint = None
        if pointer.is_file():
            try:
                selected = json.loads(pointer.read_text(encoding="utf-8")).get("checkpoint")
                candidate = Path(selected) if selected else None
                if candidate and not candidate.is_absolute():
                    candidate = model_root / candidate
                if candidate and candidate.is_file() and candidate.suffix.lower() == ".pt":
                    checkpoint = candidate.resolve()
            except Exception as exc:
                log(f"ACTIVE CHECKPOINT POINTER ERROR: {exc}")
        return python_path, bundle_root, model_root, checkpoint, wsl_distro, linux_user
    except Exception as exc:
        log(f"CONFIG ERROR: {exc}")
        raise


def health():
    try:
        request = urllib.request.Request(RUNTIME_BASE + "/health", headers={"Accept": "application/json"})
        with urllib.request.urlopen(request, timeout=1.5) as response:
            data = json.loads(response.read(65536).decode("utf-8"))
            return data if isinstance(data, dict) and data.get("ok") is True else None
    except Exception:
        return None


def listener():
    script = r"""
$ErrorActionPreference='SilentlyContinue'
$c=Get-NetTCPConnection -State Listen -LocalPort 39321|Select-Object -First 1 -ExpandProperty OwningProcess
if($c){$p=Get-CimInstance Win32_Process -Filter "ProcessId = $c";if($p){[pscustomobject]@{pid=$p.ProcessId;command=$p.CommandLine}|ConvertTo-Json -Compress}}
"""
    try:
        result = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
            capture_output=True, text=True, timeout=7,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        payload = json.loads(result.stdout.strip()) if result.stdout.strip() else None
        return payload if payload and int(payload.get("pid", 0)) else None
    except Exception as exc:
        log(f"LISTENER CHECK ERROR: {exc}")
        return None


def verified_core_lm(info):
    command = str((info or {}).get("command", "")).lower()
    process_id = int((info or {}).get("pid", 0))
    if not (
        process_id > 0
        and "-m core_lm serve" in command
        and str(RUNTIME_PORT) in command
        and "core_lm.pt" in command
    ):
        return False
    try:
        _, model_root, _ = load_config()
        if str(model_root).lower() in command:
            return True
    except Exception:
        pass
    # A previous controller version recorded its owned CORE-LM PID here.
    # Accept that exact PID only when the running command line still matches
    # the expected CORE-LM server/checkpoint process signature.
    try:
        record = json.loads(PID_FILE.read_text(encoding="utf-8"))
        recorded_pid = int(record.get("pid", 0))
        recorded_checkpoint = str(record.get("checkpoint", "")).lower()
        return recorded_pid == process_id and (not recorded_checkpoint or recorded_checkpoint in command)
    except Exception:
        return False


def status():
    running = health()
    if running:
        return {
            "ok": True,
            "action": "status",
            "health": running,
            "message": "CORE-LM is running." if running.get("loaded") else "Server online, but checkpoint is not loaded.",
        }
    occupied = listener()
    if occupied:
        return {
            "ok": False,
            "action": "status",
            "error": "Port 39321 is occupied by a process that did not return a valid CORE-LM health response.",
        }
    return {
        "ok": True,
        "action": "status",
        "runtimeReachable": False,
        "health": {"ok": False, "loaded": False},
        "message": "CORE-LM is stopped.",
    }


def start():
    current = health()
    if current:
        return {"ok": True, "action": "start", "alreadyRunning": True, "health": current, "message": "CORE-LM is already running."}
    if listener():
        return {"ok": False, "action": "start", "error": "Port 39321 is occupied by another process; CORE AI left it untouched."}

    try:
        python_path, model_root, checkpoint = load_config()
    except Exception as exc:
        return {"ok": False, "action": "start", "error": str(exc)}
    if not model_root.is_dir() or not (model_root / "core_lm").is_dir():
        return {"ok": False, "action": "start", "error": f"Missing CORE-LM source folder: {model_root}"}
    if checkpoint is None or not checkpoint.is_file():
        return {
            "ok": False,
            "action": "start",
            "error": "No trained CORE-LM 0.2 checkpoint is selected yet. Run TRAIN-CORE-LM-0.2.bat from the complete Windows bundle, then click Start CORE-LM again.",
        }

    probe = subprocess.run(
        [str(python_path), "-c", "import torch"],
        capture_output=True, text=True, timeout=30,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if probe.returncode != 0:
        detail = (probe.stderr or probe.stdout or "PyTorch import failed").strip()[-500:]
        return {"ok": False, "action": "start", "error": "PyTorch is unavailable in the configured Python: " + detail}

    STATE.mkdir(parents=True, exist_ok=True)
    runtime_log = RUNTIME_LOG.open("ab", buffering=0)
    flags = 0
    if os.name == "nt":
        flags = (
            getattr(subprocess, "DETACHED_PROCESS", 8)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 512)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
        )
    try:
        process = subprocess.Popen(
            [
                str(python_path), "-m", "core_lm", "serve",
                "--checkpoint", str(checkpoint),
                "--host", RUNTIME_HOST,
                "--port", str(RUNTIME_PORT),
            ],
            cwd=str(model_root),
            stdin=subprocess.DEVNULL,
            stdout=runtime_log,
            stderr=subprocess.STDOUT,
            creationflags=flags,
            close_fds=(os.name != "nt"),
        )
        PID_FILE.write_text(json.dumps({"pid": process.pid, "created": time.time()}), encoding="utf-8")
        log(f"Started CORE-LM child pid={process.pid}")
    except Exception as exc:
        runtime_log.close()
        log(f"START ERROR: {exc}")
        return {"ok": False, "action": "start", "error": "Could not launch CORE-LM: " + str(exc)[:300]}

    for _ in range(30):
        current = health()
        if current:
            runtime_log.close()
            return {"ok": True, "action": "start", "started": True, "health": current, "message": "CORE-LM started."}
        if process.poll() is not None:
            runtime_log.close()
            try:
                PID_FILE.unlink(missing_ok=True)
            except Exception:
                pass
            try:
                tail = RUNTIME_LOG.read_text(encoding="utf-8", errors="replace")[-1200:]
            except Exception:
                tail = ""
            return {"ok": False, "action": "start", "error": "CORE-LM exited while starting. " + tail}
        time.sleep(0.5)
    runtime_log.close()
    return {"ok": True, "action": "start", "started": True, "starting": True, "message": "CORE-LM is still starting; check status in a few seconds."}


def stop():
    info = listener()
    if not info:
        try:
            PID_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        return {"ok": True, "action": "stop", "stopped": True, "message": "CORE-LM is already stopped."}
    if not verified_core_lm(info):
        return {"ok": False, "action": "stop", "error": "Port 39321 belongs to a process not verified as this CORE-LM instance. It was left untouched."}
    try:
        subprocess.run(
            ["taskkill.exe", "/PID", str(info["pid"]), "/T", "/F"],
            capture_output=True, text=True, timeout=10,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except Exception as exc:
        return {"ok": False, "action": "stop", "error": "Could not stop CORE-LM: " + str(exc)[:250]}
    for _ in range(16):
        if not listener() and not health():
            try:
                PID_FILE.unlink(missing_ok=True)
            except Exception:
                pass
            return {"ok": True, "action": "stop", "stopped": True, "message": "CORE-LM has been stopped."}
        time.sleep(0.25)
    return {"ok": False, "action": "stop", "error": "Windows did not confirm that CORE-LM stopped."}


def handle_action(action):
    if action == "status":
        return status()
    if action == "start":
        return start()
    if action == "stop":
        return stop()
    if action == "restart":
        stopped = stop()
        return start() if stopped.get("ok") else stopped
    return {"ok": False, "error": "Only status/start/stop/restart are supported."}


class Handler(BaseHTTPRequestHandler):
    server_version = "CORE-AI-LocalController/1.0"

    def log_message(self, fmt, *args):
        log("HTTP " + (fmt % args))

    def valid_origin_and_host(self):
        origin = self.headers.get("Origin", "")
        host = self.headers.get("Host", "")
        return origin == ORIGIN and host == EXPECTED_HOST

    def cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")

    def send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        if self.headers.get("Origin") == ORIGIN:
            self.cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        if not self.valid_origin_and_host():
            self.send_json(403, {"ok": False, "error": "Origin or Host is not allowed."})
            return
        self.send_response(204)
        self.cors_headers()
        self.end_headers()

    def do_GET(self):
        if not self.valid_origin_and_host():
            self.send_json(403, {"ok": False, "error": "Origin or Host is not allowed."})
            return
        if self.path != "/health":
            self.send_json(404, {"ok": False, "error": "Not found."})
            return
        # Lightweight liveness endpoint: do not inspect the model port here.
        # The status request is handled separately by POST /control.
        self.send_json(200, {"ok": True, "controller": "ready"})

    def do_POST(self):
        if not self.valid_origin_and_host():
            self.send_json(403, {"ok": False, "error": "Origin or Host is not allowed."})
            return
        if self.path != "/control":
            self.send_json(404, {"ok": False, "error": "Not found."})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"ok": False, "error": "Content-Type must be application/json."})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if size < 1 or size > MAX_BODY:
            self.send_json(413, {"ok": False, "error": "Invalid request size."})
            return
        try:
            message = json.loads(self.rfile.read(size).decode("utf-8"))
            action = message.get("action") if isinstance(message, dict) else None
            response = handle_action(action)
            self.send_json(200 if response.get("ok") else 409, response)
        except Exception as exc:
            log(f"REQUEST ERROR: {exc}")
            self.send_json(500, {"ok": False, "error": "Controller request failed. Check controller-service.log."})


def main():
    STATE.mkdir(parents=True, exist_ok=True)
    log(f"Controller boot: python={sys.executable!r}")
    server = ThreadingHTTPServer((CONTROL_HOST, CONTROL_PORT), Handler)
    server.daemon_threads = True
    log(f"Listening on http://{CONTROL_HOST}:{CONTROL_PORT}; allowed origin={ORIGIN}")
    try:
        server.serve_forever(poll_interval=0.5)
    except Exception as exc:
        log(f"SERVER ERROR: {exc}")
        raise
    finally:
        server.server_close()
        log("Controller stopped")


if __name__ == "__main__":
    main()
