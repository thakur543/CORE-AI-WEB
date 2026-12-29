"""Actual Windows desktop GDI frame -> real Qwen via native overlay.
Synthetic fixture display and mocked final speech, no physical user mic."""
import sys,time,tkinter as tk
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"));sys.path.insert(0,str(ROOT/"tests"))
from native_live_capture import NativeCapture
from core_live_overlay import Overlay
from live_vision import VisionBrain,default_dir
# Reuse test fixture from the native lifecycle test without importing a hyphenated name.
import importlib.util
spec=importlib.util.spec_from_file_location("fixture",ROOT/"tests/native-live-overlay-ui.py")
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
NativeCapture.dpi_aware();base=NativeCapture();assert base.secure_ok()
root,monitor=mod.fixture(base);win=tk.Toplevel(root);voice=mod.Voice();cap=mod.CountCapture(base)
brain=VisionBrain(default_dir())
app=Overlay(win,cap,voice,lambda:brain,consent=lambda monitors:monitor)
try:
    app.cpu_mode="Performance"
    root.update();app.start_button.invoke();assert app.session and cap.calls==0
    mod.spin(root,lambda:voice.final is not None)
    old=voice.final
    voice.emit("Which planet is known as the Red Planet?")
    mod.spin(root,lambda:app.text_turn is not None and voice.final is not old,timeout=240)
    assert "mars" in app.text_turn[1].casefold(),app.text_turn
    assert "--threads" in brain.process.args and "--threads-batch" in brain.process.args
    assert cap.calls==0 and app.frame is None and app.type_dialog is None
    print("PASS real local Qwen voice question answered directly without a screen frame",flush=True)
    voice.emit("Show me where the blue Open button is.")
    mod.spin(root,lambda:app.answer is not None,timeout=320)
    p=app.answer;assert p["action"]=="guide",p
    x,y=p["x"]/1000,p["y"]/1000
    assert .09<=x<=.42 and .30<=y<=.47,(x,y,p)
    assert cap.calls==1,cap.calls
    app.point_on_display();root.update()
    assert app.marker and app.marker.winfo_viewable()
    app.clear_marker();assert app.marker is None
    print("PASS native overlay actual GDI selected desktop capture -> final speech once -> REAL pinned Qwen blue Open pointer",x,y,p["summary"],flush=True)
    # Separate from UI dispatch. Exercise the real local weights on different option orders.
    from threading import Event
    import random
    rng=random.Random(624901)
    cases=[
        ("Which button helps me make tiny writing larger?", "zoom in"),
        ("Which button goes to the slide before this one?", "previous slide"),
        ("Which control can I use to temporarily stop playback?", "pause"),
        ("Which button do I need to see the instructions for using this software?", "help"),
        ("Which button lets me bake bread?", None)]
    flag=Event()
    for goal,expected in cases:
        options=["zoom out","next slide","play","help","previous slide","zoom in","pause"]
        rng.shuffle(options)
        actual=brain.suggest_navigation(goal,options,flag)
        print("Local button reasoning",goal,actual,flush=True)
        assert expected==actual,(goal,expected,actual)
    history=[("My project uses the nickname Fern. What is its nickname?","Fern."),
             ("How many days are in a week?","Seven."),
             ("My second project is called Quartz. What is it called?","Quartz.")]
    answer=brain.answer_text("What did I call my first project? Give just the nickname.",flag,history)
    assert "fern" in answer.lower() and "quartz" not in answer.lower(),answer
    print("PASS real Qwen 5 navigation choices including abstention, plus multi-turn recall",flush=True)
    app.stop_button.invoke();assert app.session is None and app.frame is None
    assert not app.text_history and not app.visual_history and not app.suggestion
    mod.spin(root,lambda:not app.stopping);assert brain.process is None
    print("PASS native Stop killed real Qwen child and cleared frame",flush=True)
finally:
    if app.session:app.stop()
    brain.stop();root.destroy()
