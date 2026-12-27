"""Transient marks on a captured still, projected on request. Never inject input."""
import tkinter as tk

COLOURS={"Mint":"#56ffdc","Sun":"#ffda54","Rose":"#ff7296","Ink":"#122037","White":"#ffffff"}
TRANSPARENT="#ff00ff"


def draw(target,mark,sx=1,sy=1):
    tool,coords,colour,paper,label=mark
    points=[round(value*(sx if i%2==0 else sy)) for i,value in enumerate(coords)]
    stroke=max(3,round(3*min(sx,sy)))
    if tool=="Note":
        x,y=points[:2]
        item=target.create_text(x+5,y+4,text=label,fill=colour,font=("Segoe UI",12,"bold"),
                                anchor="nw",width=250,tags="user")
        left,top,right,bottom=target.bbox(item)
        bg=target.create_rectangle(left-5,top-4,right+5,bottom+4,fill=paper,outline=colour,tags="user")
        target.tag_lower(bg,item)
    elif tool in ("Arrow","Pen"):
        target.create_line(*points,fill=colour,width=stroke,capstyle=tk.ROUND,joinstyle=tk.ROUND,
                           arrow=tk.LAST if tool=="Arrow" else tk.NONE,
                           arrowshape=(4*stroke,5*stroke,2*stroke),tags="user")
    else:
        method=target.create_oval if tool=="Circle" else target.create_rectangle
        method(*points,outline=colour,width=stroke,tags="user")


class Marks:
    """A bounded vector history per detail window. No files or persistence."""
    def __init__(self,host,canvas,project):
        self.canvas=canvas
        self.history=[]
        self.drag=None
        self.tool=tk.StringVar(host,"Arrow")
        self.colour=tk.StringVar(host,"Mint")
        self.paper=tk.StringVar(host,"Ink")
        bar=tk.Frame(host,bg="#151515")
        bar.pack(pady=3)
        for title in ("Arrow","Box","Circle","Pen","Note"):
            tk.Radiobutton(bar,variable=self.tool,value=title,text=title,indicatoron=False,
                           padx=4,selectcolor="#a5e8e0",fg="#151515").pack(side="left")
        tk.Button(bar,text="Undo",command=self.undo).pack(side="left",padx=5)
        tk.Button(bar,text="Clear",command=self.clear).pack(side="left")
        row=tk.Frame(host,bg="#151515")
        row.pack(pady=3)
        self.note=tk.Entry(row,width=18)
        self.note.pack(side="left",padx=3)
        for name,var in (("Ink",self.colour),("Fill",self.paper)):
            tk.Label(row,text=name,bg="#151515",fg="white").pack(side="left")
            tk.OptionMenu(row,var,*COLOURS).pack(side="left")
        tk.Button(row,text="Show on display · 5 s",command=lambda:project(tuple(self.history))).pack(side="left",padx=5)
        canvas.configure(cursor="crosshair")
        canvas.bind("<ButtonPress-1>",self.begin)
        canvas.bind("<B1-Motion>",self.move)
        canvas.bind("<ButtonRelease-1>",self.end)
    def position(self,event):
        return [max(0,min(int(self.canvas.cget(key))-1,value)) for key,value in (("width",event.x),("height",event.y))]
    def repaint(self):
        self.canvas.delete("user")
        for mark in self.history:draw(self.canvas,mark)
    def begin(self,event):
        self.drag=None
        mode=self.tool.get()
        text=" ".join(self.note.get().split())[:70] if mode=="Note" else ""
        if mode=="Note" and not text:return
        location=self.position(event)
        colour,paper=COLOURS[self.colour.get()],COLOURS[self.paper.get()]
        if colour==paper:paper=COLOURS["White" if self.colour.get()=="Ink" else "Ink"]
        if len(self.history)>=48:self.history.pop(0)
        mark=(mode,location*2,colour,paper,text)
        self.history.append(mark)
        if mode!="Note":self.drag=mark
        self.repaint()
    def move(self,event):
        if not self.drag:return
        coords=self.drag[1]
        if self.drag[0]=="Pen" and len(coords)<1200:coords.extend(self.position(event))
        else:coords[-2:]=self.position(event)
        self.repaint()
    def end(self,event):
        self.move(event)
        self.drag=None
    def undo(self):
        self.drag=None
        if self.history:self.history.pop()
        self.repaint()
    def clear(self):
        self.drag=None
        self.history.clear()
        self.repaint()


def project(root,monitor,marks,w,h):
    """Mirror the last still's coordinates, without another capture or any click."""
    width,height=monitor.right-monitor.left,monitor.bottom-monitor.top
    window=tk.Toplevel(root)
    window.withdraw()
    try:
        window.overrideredirect(True)
        window.attributes("-topmost",True)
        window.attributes("-transparentcolor",TRANSPARENT)
        canvas=tk.Canvas(window,width=width,height=height,highlightthickness=0,bg=TRANSPARENT)
        canvas.pack()
        for mark in marks:draw(canvas,mark,width/w,height/h)
        window.geometry(f"{width}x{height}+{monitor.left}+{monitor.top}")
        window.deiconify()
        return window
    except Exception:
        window.destroy()
        raise
