"""Windows monitor capture, explicit caller consent, no saved frames."""
from __future__ import annotations
import base64,ctypes,os,struct,zlib
from dataclasses import dataclass
from ctypes import wintypes as W

@dataclass(frozen=True)
class Monitor:
    device:str
    left:int
    top:int
    right:int
    bottom:int
    primary:bool

def png_bytes(w,h,rgb):
    def chunk(name,data):return struct.pack(">I",len(data))+name+data+struct.pack(">I",zlib.crc32(name+data)&0xffffffff)
    raw=b"".join(b"\0"+rgb[y*w*3:(y+1)*w*3] for y in range(h))
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw,6))+chunk(b"IEND",b"")

class NativeCapture:
    def __init__(self):
        if os.name!="nt":raise OSError("Windows only")
        self.u=ctypes.WinDLL("user32",use_last_error=True);self.g=ctypes.WinDLL("gdi32",use_last_error=True);self.k=ctypes.WinDLL("kernel32",use_last_error=True);self.wts=ctypes.WinDLL("wtsapi32",use_last_error=True)
        def fn(d,name,result,args):
            f=getattr(d,name);f.restype=result;f.argtypes=args;return f
        H=ctypes.c_void_p;I=ctypes.c_int;D=W.DWORD;B=W.BOOL;P=ctypes.c_void_p
        self.open_desktop=fn(self.u,"OpenInputDesktop",H,[D,B,D]);self.close_desktop=fn(self.u,"CloseDesktop",B,[H])
        self.desktop_info=fn(self.u,"GetUserObjectInformationW",B,[H,I,P,D,ctypes.POINTER(D)])
        self.pid_session=fn(self.k,"ProcessIdToSessionId",B,[D,ctypes.POINTER(D)])
        self.session_info=fn(self.wts,"WTSQuerySessionInformationW",B,[H,D,I,ctypes.POINTER(P),ctypes.POINTER(D)])
        self.session_free=fn(self.wts,"WTSFreeMemory",None,[P])
        self.getdc=fn(self.u,"GetDC",H,[H]);self.release=fn(self.u,"ReleaseDC",I,[H,H])
        self.memdc=fn(self.g,"CreateCompatibleDC",H,[H]);self.bitmap=fn(self.g,"CreateCompatibleBitmap",H,[H,I,I])
        self.select=fn(self.g,"SelectObject",H,[H,H]);self.delete_obj=fn(self.g,"DeleteObject",B,[H]);self.delete_dc=fn(self.g,"DeleteDC",B,[H])
        self.mode=fn(self.g,"SetStretchBltMode",I,[H,I]);self.stretch=fn(self.g,"StretchBlt",B,[H,I,I,I,I,H,I,I,I,I,D])
        self.dib=fn(self.g,"GetDIBits",I,[H,H,W.UINT,W.UINT,P,P,W.UINT])
        self.monitor_info=fn(self.u,"GetMonitorInfoW",B,[H,P])
        self.enum=fn(self.u,"EnumDisplayMonitors",B,[H,P,P,ctypes.c_ssize_t])
    @staticmethod
    def dpi_aware():
        if os.name!="nt":return
        try:ctypes.WinDLL("user32").SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
        except (AttributeError,OSError):
            try:ctypes.WinDLL("user32").SetProcessDPIAware()
            except OSError:pass
    def secure_ok(self):
        # Do not attempt protected, locked, disconnected or non-default desktops.
        sid=W.DWORD()
        if not self.pid_session(os.getpid(),ctypes.byref(sid)):return False
        state=ctypes.c_void_p();size=W.DWORD()
        if not self.session_info(None,sid.value,8,ctypes.byref(state),ctypes.byref(size)):return False
        try:
            if not state.value or size.value<4 or ctypes.cast(state,ctypes.POINTER(ctypes.c_int))[0]!=0:return False
        finally:self.session_free(state)
        desk=self.open_desktop(0,False,0x0001)
        if not desk:return False
        try:
            name=ctypes.create_unicode_buffer(256);n=W.DWORD()
            return bool(self.desktop_info(desk,2,ctypes.byref(name),ctypes.sizeof(name),ctypes.byref(n)) and name.value.casefold()=="default")
        finally:self.close_desktop(desk)
    def monitors(self):
        class Info(ctypes.Structure):
            _fields_=[("cbSize",W.DWORD),("rcMonitor",W.RECT),("rcWork",W.RECT),("dwFlags",W.DWORD),("szDevice",W.WCHAR*32)]
        result=[]
        Callback=ctypes.WINFUNCTYPE(W.BOOL,ctypes.c_void_p,ctypes.c_void_p,ctypes.POINTER(W.RECT),ctypes.c_ssize_t)
        @Callback
        def each(h,dc,rect,data):
            m=Info();m.cbSize=ctypes.sizeof(m)
            if self.monitor_info(h,ctypes.byref(m)):
                r=m.rcMonitor;result.append(Monitor(m.szDevice,r.left,r.top,r.right,r.bottom,bool(m.dwFlags&1)))
            return True
        if not self.enum(None,None,each,0):raise OSError("Cannot enumerate displays")
        return sorted(result,key=lambda m:(not m.primary,m.device))
    def _pixels(self,monitor,probe=False):
        if not self.secure_ok() or monitor not in self.monitors():raise OSError("Desktop inaccessible or selected monitor changed")
        sw,sh=monitor.right-monitor.left,monitor.bottom-monitor.top
        if not 1<=sw<=16384 or not 1<=sh<=16384:raise OSError("Unsupported monitor bounds")
        factor=min(1,960/max(sw,sh));w,h=max(1,round(sw*factor)),max(1,round(sh*factor))
        if probe:w,h=192,108
        screen=self.getdc(None)
        if not screen:raise OSError("Desktop capture unavailable")
        dc=bm=old=None
        try:
            dc=self.memdc(screen);bm=self.bitmap(screen,w,h)
            if not dc or not bm:raise OSError("Capture buffer unavailable")
            old=self.select(dc,bm)
            if not old:raise OSError("Capture buffer unavailable")
            self.mode(dc,4)
            if not self.stretch(dc,0,0,w,h,screen,monitor.left,monitor.top,sw,sh,0x00CC0020|0x40000000):
                raise OSError("Selected display capture rejected")
            self.select(dc,old);old=None
            header=ctypes.create_string_buffer(struct.pack("<IiiHHIIiiII",40,w,-h,1,32,0,w*h*4,0,0,0,0))
            buf=ctypes.create_string_buffer(w*h*4)
            if self.dib(screen,bm,0,h,buf,header,0)!=h:raise OSError("Capture pixels unavailable")
            raw=buf.raw
        finally:
            if dc and old:self.select(dc,old)
            if bm:self.delete_obj(bm)
            if dc:self.delete_dc(dc)
            self.release(None,screen)
        if not self.secure_ok() or monitor not in self.monitors():raise OSError("Desktop changed during capture")
        rgb=bytearray(w*h*3);rgb[0::3]=raw[2::4];rgb[1::3]=raw[1::4];rgb[2::3]=raw[0::4]
        return rgb,w,h
    def sample(self,monitor,excluded):
        rgb,w,h=self._pixels(monitor,True)
        # Ignore the visible overlay, including its changing timer and messages.
        if excluded:
            left,top,right,bottom=excluded
            def scale(x,origin,size,limit):
                return max(0,min(limit,round((x-origin)*limit/size)))
            x0,x1=[scale(x,monitor.left,monitor.right-monitor.left,w) for x in (left-12,right+12)]
            y0,y1=[scale(y,monitor.top,monitor.bottom-monitor.top,h) for y in (top-42,bottom+12)]
            for y in range(y0,y1):
                rgb[(y*w+x0)*3:(y*w+x1)*3]=bytes(3*(x1-x0))
        return bytes(rgb)
    def capture(self,monitor):
        rgb,w,h=self._pixels(monitor)
        png=png_bytes(w,h,rgb)
        if len(png)>2_000_000:
            ow,oh=w,h;scale=min(1,720/max(w,h));w,h=max(1,round(w*scale)),max(1,round(h*scale))
            small=bytearray(w*h*3)
            for y in range(h):
                for x in range(w):
                    src=((y*oh//h)*ow+x*ow//w)*3;dst=(y*w+x)*3;small[dst:dst+3]=rgb[src:src+3]
            png=png_bytes(w,h,small)
        data="data:image/png;base64,"+base64.b64encode(png).decode("ascii")
        if len(data)>2_700_000:raise OSError("Selected frame too large")
        return data,w,h
