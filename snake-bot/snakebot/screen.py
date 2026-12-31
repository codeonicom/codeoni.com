"""The Snake game in the person's own browser: the bot watches the screen and
presses real keys, as a person at the keyboard would.

Nothing here touches the browser. The pictures are of the screen, whatever is
on it, and the keys go to whichever window is in front. So the game has to be
visible and its window has to be the one in front while the bot plays.

macOS asks for two permissions, for the program this is started from (the
terminal, or the app the terminal is in): Screen Recording, to take the
pictures, and Accessibility, to press the keys.
"""

import fcntl
import os
import tempfile
import time

import mss
import numpy as np
import Quartz

from . import vision

class NotAllowed(Exception):
    """macOS has not been told to let this program press keys."""


def may_press_keys():
    """Whether macOS lets this program press keys. Asking also puts the program in the list in System Settings."""
    return bool(Quartz.CGPreflightPostEventAccess() or Quartz.CGRequestPostEventAccess())


def app_in_front():
    """The name of the app whose window is in front, or None where that cannot be told.

    macOS lists the windows on the screen from the front to the back. Ordinary
    windows are on layer 0: the menu bar and the Dock are on others.
    """
    on_screen = Quartz.kCGWindowListOptionOnScreenOnly | Quartz.kCGWindowListExcludeDesktopElements
    for window in Quartz.CGWindowListCopyWindowInfo(on_screen, Quartz.kCGNullWindowID) or []:
        if window.get("kCGWindowLayer") == 0:
            return window.get("kCGWindowOwnerName")
    return None


ESCAPE_KEY = 53  # the number macOS gives the Escape key
KEYS = {
    # The numbers macOS gives the four arrow keys.
    (0, -1): 126,
    (0, 1): 125,
    (-1, 0): 123,
    (1, 0): 124,
}


class Stopped(Exception):
    """The person pressed Escape to take the keyboard back."""


class ScreenGame:
    def __init__(self, say=print):
        self._screen = mss.MSS()
        self._whole = self._screen.monitors[1]
        self._part = self._whole
        self._say = say
        self.stopped = False

    def open(self):
        if not self._is_the_only_one():
            raise NotAllowed(
                "CodeOni Snake Bot is already running somewhere else on this computer.\n"
                "Two of them would both press keys into the same game, and it would crash.\n"
                "Stop the other one first: press Escape, or Control-C in its terminal."
            )
        if not may_press_keys():
            raise NotAllowed(
                "CodeOni Snake Bot is not allowed to press keys yet.\n"
                "Open System Settings, Privacy & Security, Accessibility, and switch on the app\n"
                "you started this from (Terminal, for example). Then start it again."
            )
        self._say("CodeOni Snake Bot")
        self._say("1. Open the Snake game in any browser. Choose the settings you like and press Play.")
        self._say("2. Click on the game, so its window is in front. Any size of window will do.")
        self._say("I start by myself when I can see the board. Press Escape at any time to stop me.")
        self._started_from = app_in_front()

    def _is_the_only_one(self):
        """Takes a lock that only one running bot can hold. The lock is let go by itself when the bot ends."""
        self._lock = open(os.path.join(tempfile.gettempdir(), "codeoni-snake-bot.lock"), "w")
        try:
            fcntl.flock(self._lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            return False
        return True

    def _game_is_in_front(self):
        """The keys go to the window in front, so that must not still be the one this was started from."""
        in_front = app_in_front()
        return in_front is None or in_front != self._started_from

    def begin(self):
        """Waits until a board is on the screen with the snake at rest, ready for the first key."""
        self._part = self._whole
        seen_at_rest = 0
        waiting_for = None
        while seen_at_rest < 3:
            self._check_stopped()
            time.sleep(0.3)
            picture = self.look()
            try:
                board = vision.find_board(picture)
                seen = vision.read(picture, board)
            except ValueError:
                board = None
            square_is_square = board and abs(board.width / board.cols - board.height / board.rows) < 2
            if not (board and square_is_square and board.cols >= 5):
                now_waiting_for = "I cannot see the game's board on the screen yet."
            elif not (seen.playing and seen.head and seen.apples):
                now_waiting_for = "I can see the board. Press Play, so the snake is waiting to start."
            elif not self._game_is_in_front():
                now_waiting_for = "I can see the game. Click on it, so its window is in front."
            else:
                now_waiting_for = None
            # Each thing the bot is waiting for is said once, not three times a second.
            if now_waiting_for and now_waiting_for != waiting_for:
                self._say(now_waiting_for)
            waiting_for = now_waiting_for
            seen_at_rest = 0 if now_waiting_for else seen_at_rest + 1


    def look_at(self, left, top, width, height):
        """From now on, look() takes a picture of this part of the screen only."""
        self._part = {
            "left": self._whole["left"] + left,
            "top": self._whole["top"] + top,
            "width": width,
            "height": height,
        }

    def look_everywhere(self):
        self._part = self._whole

    def look(self):
        self._check_stopped()
        return np.ascontiguousarray(np.array(self._screen.grab(self._part))[:, :, :3])

    def press(self, direction):
        self._check_stopped()
        # macOS is handed a key going down and then coming up, as the keyboard would hand it.
        for is_down in (True, False):
            Quartz.CGEventPost(Quartz.kCGHIDEventTap, Quartz.CGEventCreateKeyboardEvent(None, KEYS[direction], is_down))

    def wait_after_game(self):
        self._say("Game over. Press Play for another, or Escape to stop.")
        time.sleep(2.5)

    def close(self):
        self._screen.close()

    def _check_stopped(self):
        # Escape stops the bot at once, so the keyboard is never out of the person's hands.
        # macOS is asked whether the key is down each time the bot looks or presses,
        # which is many times a second.
        if Quartz.CGEventSourceKeyState(Quartz.kCGEventSourceStateHIDSystemState, ESCAPE_KEY):
            self.stopped = True
        if self.stopped:
            raise Stopped()
