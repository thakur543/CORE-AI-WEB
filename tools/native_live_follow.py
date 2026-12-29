"""Local, one-at-a-time visual guidance. No action or navigation interface."""
import re
import time

from live_vision import VisionBrain, validate_reply

INTERVAL = {"Fast": .75, "Balanced": 1.6, "Quiet": 3.5}


def follow_turn(words):
    """Classify a final utterance while following. Only a read can restart Follow."""
    text = " ".join(words.strip().rstrip("?!।.").split())
    text = re.sub(r"^(?:hey )?core(?: ai)?[, ]+", "", text, flags=re.I)
    text = re.sub(r"^(?:please |(?:can|could|would) you (?:please )?)", "", text, flags=re.I)
    text = re.sub(r"^(?:actually|instead|correction|wait|no[, ]+i meant|nahi|नहीं|కాదు)[, ]+", "", text, flags=re.I)
    text = re.sub(r"^please ", "", text, flags=re.I)
    q = text.casefold()
    if q in {"stop", "stop live", "stop sharing", "end screen", "stop watching", "ruko",
             "bas karo", "रुको", "रुक जाओ", "बस करो", "ఆపు", "ఆపండి"}:
        return "stop", ""
    if not q or q in {"wait", "pause", "hold on", "cancel", "ruko zara", "ఆగు", "ఆగండి", "रुको ज़रा"}:
        return "pause", ""
    if len(text) <= 500 and (re.match(
        r"^(?:what|where|why|how|when|describe|explain|read|which|show me|compare|summari[sz]e|"
        r"is|are|has|did|does|and what|and where|and now|tell me|look at)\b", q)
        or q in {"screen par kya hai", "kya badla", "ab kya karu", "ab kya hua",
                 "क्या बदला", "अब क्या करूँ", "स्क्रीन पढ़ो", "ఏం మారింది", "తర్వాత ఏంటి", "స్క్రీన్ చదువు"}):
        return "read", text
    return "review", text[:500]


def changed(reference, current):
    if not reference or len(reference) != len(current):
        return True
    # 192 x 108 RGB. Ignore isolated sampling noise and a blinking caret.
    count = 0
    for i in range(0, len(current), 3):
        if sum(abs(current[i+j] - reference[i+j]) for j in range(3)) > 55:
            count += 1
            if count >= 6:
                return True
    return False


def follow(capture, monitor, question, brain, cancel, emit, rectangle, pace, deadline,
           clock=time.monotonic, previous=None):
    """Only stable visual summaries enter the bounded, session-local context."""
    history = list(previous) if isinstance(previous, list) else ([previous] if previous else [])
    history = history[-4:]
    def active():
        return not cancel.is_set() and clock() < deadline
    def check():
        if not capture.secure_ok() or monitor not in capture.monitors():
            raise OSError("Selected display no longer available")
    def sample():
        check()
        return capture.sample(monitor, rectangle())
    last = None
    scans = 0
    while active():
        before = sample()
        if changed(last, before) and active():
            # Wait for a stable view before doing expensive local inference.
            if cancel.wait(.16) or not active():
                return
            if changed(before, sample()):
                emit("moving", None)
            else:
                frame, width, height = capture.capture(monitor)
                if not active():
                    return
                scans += 1
                emit("reading", scans)
                started = clock()
                # Pass a snapshot. Later frames cannot rewrite this inference's context.
                context = history[:] if len(history) > 1 else (history[0] if history else None)
                options = {"context": context}
                if isinstance(brain, VisionBrain):
                    options["token_limit"] = {"Fast":128, "Balanced":220, "Quiet":280}.get(pace(),220)
                reply = validate_reply(brain.propose(question, frame, cancel, **options))
                if not active():
                    return
                after = sample()
                if not active():
                    return
                if changed(before, after):
                    emit("moving", None)
                    last = None
                else:
                    turn = {"task":question, "answer":reply["summary"]}
                    if not history or history[-1] != turn:
                        history = (history+[turn])[-4:]
                    emit("guidance", (reply, frame, width, height, scans, clock()-started))
                    last = after
                del frame
        if cancel.wait(INTERVAL.get(pace(), 1.6)):
            return


class StopKeys:
    """Only observe fixed stop chords during the explicit visible session."""
    def __init__(self):
        self.last = None
        self.pressed = False

    def check(self, down, now):
        if down(0x11) and down(0x10) and down(0x7B):  # Ctrl + Shift + F12
            return True
        escape = down(0x1B)
        twice = escape and not self.pressed and self.last is not None and now-self.last <= .8
        if escape and not self.pressed:
            self.last = now
        self.pressed = escape
        return twice
