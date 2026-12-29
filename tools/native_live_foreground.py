"""Opt-in Windows navigation. Only a complete named user command reaches here.

Use UI Automation to invoke one exact accessible button, never a coordinate,
screen reader result, suggested action or generated label. No screenshots.
"""
from __future__ import annotations

import re
import time
import unicodedata

NAVIGATION = re.compile(
    r"(?:(?:previous|next)(?: page| slide| image| chapter| article)?|"
    r"(?:show|hide|expand|collapse|open|close) (?:menu|sidebar|details|navigation|contents|preview|filters)|"
    r"back|forward|home|details|menu|more|more options|overview|help|about|preview|"
    r"contents|documentation|examples|projects|plugins|recents|settings|"
    r"zoom in|zoom out|full screen|exit full screen|play|pause|"
    r"वापस|आगे|मेन्यू|विवरण|వెనుకకు|తర్వాత|వివరాలు)"
)
UNSAFE = re.compile(
    r"login|logout|sign.?in|account|password|passcode|confirm|delete|remove|approve|"
    r"purchase|checkout|pay|order|transfer|submit|send|save|publish|install|download|"
    r"grant|permission|accept|agree|allow|security|erase|upload|subscribe|create|reset|"
    r"authorization|admin|shutdown|cancel|join|checkout|billing|token|wallet|cart", re.I
)


class Interrupted(Exception):
    """No fallback to another control, browser or app."""


def normalize(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def activate(label, monitor, active, start_window, pace="Balanced"):
    """Recheck the foreground, user input and target immediately before Invoke."""
    name = normalize(label)
    if not NAVIGATION.fullmatch(name):
        return "Manual review needed. Use a navigation name such as Details, Next page or Back."
    if not active() or not start_window:
        return "Click cancelled. Focus the intended window first."
    try:
        import pythoncom
        pythoncom.CoInitialize()
        try:
            return _activate(name, monitor, active, start_window, pace)
        finally:
            pythoncom.CoUninitialize()
    except Interrupted as exc:
        return str(exc)
    except ImportError:
        return "Windows navigation needs the pywinauto component in CORE Live setup."
    except Exception:
        return "Could not verify the Windows control. Check the window before trying again."


def _activate(name, monitor, active, hwnd, pace):
    import win32api
    import win32gui
    from pywinauto import Desktop

    desktop = Desktop(backend="uia")
    end = time.monotonic() + 6
    start = win32api.GetCursorPos()
    last_input = win32api.GetLastInputInfo()

    def guard(expected):
        if (not active() or time.monotonic() > end or win32gui.GetForegroundWindow() != hwnd
                or win32api.GetCursorPos() != expected or win32api.GetLastInputInfo() != last_input
                or any(win32api.GetAsyncKeyState(key) & 0x8000 for key in (1, 2, 4, 27))):
            raise Interrupted("Click interrupted by input or a window change.")

    def identity(control):
        return tuple(control.element_info.element.GetRuntimeId())

    def locate():
        root = desktop.window(handle=hwnd).wrapper_object()
        if (root.class_name() == "#32770" or root.is_minimized()
                or UNSAFE.search(root.window_text()) or root.window_text().startswith("CORE Live")):
            raise Interrupted("Use navigation on a regular window outside a sensitive screen.")
        matches = []
        buttons = root.descendants(control_type="Button")
        if len(buttons) > 400:
            raise Interrupted("Too many controls. Narrow the visible window first.")
        for button in buttons:
            if normalize(button.window_text()) == name and button.is_visible():
                matches.append(button)
        if len(matches) != 1:
            raise Interrupted("I need one visible button with that exact name in the active window.")
        button = matches[0]
        info = button.element_info
        rect = button.rectangle()
        if (not button.is_enabled() or info.element.CurrentIsPassword
                or UNSAFE.search(str(info.automation_id) + " " + str(info.element.CurrentHelpText))
                or rect.width() < 4 or rect.height() < 4
                or not (monitor.left <= rect.left < rect.right <= monitor.right
                        and monitor.top <= rect.top < rect.bottom <= monitor.bottom)):
            raise Interrupted("That button is unavailable on the selected screen.")
        point = ((rect.left + rect.right) // 2, (rect.top + rect.bottom) // 2)
        hit = desktop.from_point(*point)
        key = identity(button)
        if not key or identity(hit) != key:
            raise Interrupted("The button is covered. Move the overlay or uncover the window.")
        return button, (key, info.automation_id, rect.left, rect.top, rect.right, rect.bottom), point

    guard(start)
    _, original, finish = locate()
    expected = start
    # Animate the Windows pointer. A user movement or change in focus cancels
    # the operation. The pointer location is never used to dispatch a click.
    for i in range(1, 22):
        guard(expected)
        fraction = 1 - (1 - i / 21) ** 2
        expected = tuple(round(a + (b - a) * fraction) for a, b in zip(start, finish))
        win32api.SetCursorPos(expected)
        time.sleep({"Quiet": .035, "Fast": .012}.get(pace, .022))
    guard(finish)
    button, current, point = locate()
    if original != current or point != finish:
        raise Interrupted("The button changed. No click.")
    invoke = button.iface_invoke
    guard(finish)
    invoke.Invoke()
    return "Click dispatched to " + name + ". Check the result in the active window."
