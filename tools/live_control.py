"""Windows-only, explicit one-action launcher. No shell, free text or arbitrary paths."""
import ctypes
from ctypes import wintypes
import os
from pathlib import Path
import subprocess
from desktop_observer import ask_consent as observe_consent, foreground_name

APPS = {"calculator": ("Calculator", "calc.exe"), "notepad": ("Notepad", "notepad.exe")}

def available():
    return os.name == "nt"

def ask_launch(key):
    if not available() or key not in APPS:
        return False
    box = ctypes.WinDLL("user32", use_last_error=True).MessageBoxW
    box.argtypes = [wintypes.HWND, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.UINT]
    box.restype = ctypes.c_int
    return box(None, f"Allow CORE AI to open Windows {APPS[key][0]} once?\n\nNo typing, files or other actions will be performed.",
               "CORE AI Live — confirm action", 0x4 | 0x100 | 0x40000 | 0x40) == 6

def launch_builtin(key):
    if not available() or key not in APPS:
        raise OSError("Unsupported app")
    getdir = ctypes.WinDLL("kernel32", use_last_error=True).GetSystemDirectoryW
    getdir.argtypes = [wintypes.LPWSTR, wintypes.UINT]
    getdir.restype = wintypes.UINT
    buf = ctypes.create_unicode_buffer(32768)
    n = getdir(buf, len(buf))
    if not n or n >= len(buf):
        raise OSError("Cannot resolve Windows system directory")
    root = Path(buf.value)
    exe = root / APPS[key][1]
    if not exe.is_file():
        raise OSError("Windows app unavailable")
    subprocess.Popen([str(exe)], shell=False, cwd=root, close_fds=True)


def observe_cancellable(cancelled, consent=observe_consent, read=foreground_name):
    """Native consent first, cancel-aware focus delay, one restricted metadata read."""
    if not consent():
        return {"status":"declined"}
    if cancelled.wait(3):
        return {"status":"stopped"}
    try:
        if cancelled.is_set():
            return {"status":"stopped"}
        return {"status":"completed","app":read()}
    except (OSError,ValueError):
        return {"status":"unavailable"}
