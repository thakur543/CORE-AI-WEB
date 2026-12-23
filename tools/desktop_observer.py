"""CORE AI deterministic Windows foreground-application observer.

Informed by OpenUltron's separation of foreground-window observation from
Pilot reasoning (codeWithNitish01/OpenUltron, desktop_control.py at
0c8f90519aee8a6ea77cd10dbff88c2fad370f8f, Apache-2.0). This is an independently
implemented, narrower Win32 adapter: no UI text, title, screenshot, keyboard,
mouse, process memory, full executable path, cloud service or model is used.
"""
import ctypes
from ctypes import wintypes
import ntpath
import os
import re
import time

def available():
    return os.name == 'nt'

def ask_consent():
    """One visible native consent dialog for exactly one observation."""
    if not available():
        return False
    box = ctypes.WinDLL('user32', use_last_error=True).MessageBoxW
    box.argtypes = [wintypes.HWND, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.UINT]
    box.restype = ctypes.c_int
    title = 'CORE AI: local app observation'
    message = ('Allow CORE AI to read only the executable name of the foreground app once?\n\n'
               'No screenshot, window title, file, keyboard input or other content is read. '
               'After choosing Yes, switch to the app you want to inspect within three seconds.')
    # Yes/No, default No, topmost, informational.
    return box(None, message, title, 0x00000004 | 0x00000100 | 0x00040000 | 0x00000040) == 6

def foreground_name():
    """Read one foreground process basename, fail closed on unavailable access."""
    if not available():
        raise OSError('Windows foreground observation unavailable')
    user=ctypes.WinDLL('user32',use_last_error=True)
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    user.GetForegroundWindow.argtypes=[];user.GetForegroundWindow.restype=wintypes.HWND
    user.GetWindowThreadProcessId.argtypes=[wintypes.HWND,ctypes.POINTER(wintypes.DWORD)]
    user.GetWindowThreadProcessId.restype=wintypes.DWORD
    kernel.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
    kernel.OpenProcess.restype=wintypes.HANDLE
    kernel.QueryFullProcessImageNameW.argtypes=[wintypes.HANDLE,wintypes.DWORD,wintypes.LPWSTR,ctypes.POINTER(wintypes.DWORD)]
    kernel.QueryFullProcessImageNameW.restype=wintypes.BOOL
    kernel.CloseHandle.argtypes=[wintypes.HANDLE];kernel.CloseHandle.restype=wintypes.BOOL
    hwnd=user.GetForegroundWindow()
    pid=wintypes.DWORD()
    if not hwnd or not user.GetWindowThreadProcessId(hwnd,ctypes.byref(pid)) or not pid.value:
        raise OSError('No foreground application')
    # Query limited process metadata; never request VM_READ or elevated privilege.
    handle=kernel.OpenProcess(0x1000,False,pid.value)
    if not handle:
        raise OSError('Foreground process cannot be inspected')
    try:
        buf=ctypes.create_unicode_buffer(32768);size=wintypes.DWORD(len(buf))
        if not kernel.QueryFullProcessImageNameW(handle,0,buf,ctypes.byref(size)):
            raise OSError('Foreground process name unavailable')
        name=ntpath.basename(buf.value)
        # The path never leaves this function. Avoid introducing arbitrary text.
        if not re.fullmatch(r'[A-Za-z0-9_. -]{1,96}[.]exe',name,re.I):
            raise OSError('Foreground executable name cannot be safely displayed')
        return name
    finally:
        kernel.CloseHandle(handle)

def observe_once(consent=ask_consent, read=foreground_name, delay=time.sleep):
    if not consent():
        return {'status':'declined','tool':'desktop.observe'}
    delay(3)
    try:
        name=read()
        if not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9_. -]{1,96}[.]exe',name,re.I):
            raise OSError('Invalid name')
        return {'status':'completed','tool':'desktop.observe','app':name}
    except (OSError,ValueError):
        return {'status':'unavailable','tool':'desktop.observe'}
