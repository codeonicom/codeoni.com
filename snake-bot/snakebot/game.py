"""The Snake game in a browser the bot drives: open it, look at it, press keys.

The bot looks by taking a picture of the page and presses the same arrow keys
a person would. It never reads the game's own code or data.
"""

import base64

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

ADDRESS = "https://www.google.com/fbx?fbx=snake_arcade"
WIDTH, HEIGHT = 900, 800  # the size of the page the game is opened in
KEYS = {(0, -1): "ArrowUp", (0, 1): "ArrowDown", (-1, 0): "ArrowLeft", (1, 0): "ArrowRight"}


class Game:
    def __init__(self, show=False):
        # In a window, the pictures are taken of the screen itself, which takes a few
        # thousandths of a second and asks nothing of the browser. Asking the browser
        # for a picture makes it stop and draw one, and in a window that shows as
        # flicker. A hidden browser has no screen to look at, so there it is asked.
        self._screen = None
        if show:
            import mss

            self._screen = mss.MSS()
            self._whole_screen = self._screen.monitors[1]
            self._part_of_screen = self._whole_screen
        self._playwright = sync_playwright().start()
        self._browser = self._playwright.chromium.launch(headless=not show)
        self.page = self._browser.new_page(viewport={"width": WIDTH, "height": HEIGHT})
        self._dots_per_dot = 1
        self._clip = None
        # Pictures are asked for from the browser directly. It is the same picture
        # Playwright would take, without the pauses Playwright adds to steady the page.
        self._browser_tools = self.page.context.new_cdp_session(self.page)

    def open(self):
        self.page.goto(ADDRESS, wait_until="networkidle", timeout=45000)
        # Measured from a picture, not asked of the page: a window on a screen that
        # packs two dots into one gives a picture twice as wide as the page.
        self._dots_per_dot = 1
        self._clip = None
        if not self._screen:
            self._dots_per_dot = self.look().shape[1] / WIDTH

    def begin(self):
        """Presses Play on the card shown before a game and after one ends."""
        self._clip = None
        self.page.get_by_text("Play", exact=True).first.click()
        self.page.wait_for_timeout(900)  # the card slides away

    def look_everywhere(self):
        self._clip = None
        if self._screen:
            self._part_of_screen = self._whole_screen
            self.page.bring_to_front()

    def wait_after_game(self):
        self.page.wait_for_timeout(2500)  # the card with the Play button comes back

    def look_at(self, left, top, width, height):
        """From now on, look() takes a picture of this part only. Smaller pictures are quicker."""
        self._clip = {"x": left, "y": top, "width": width, "height": height}
        if self._screen:
            self._part_of_screen = {
                "left": self._whole_screen["left"] + left,
                "top": self._whole_screen["top"] + top,
                "width": width,
                "height": height,
            }

    def look(self):
        """A picture of the game, as OpenCV wants it: rows of blue, green, red."""
        if self._screen:
            return np.ascontiguousarray(np.array(self._screen.grab(self._part_of_screen))[:, :, :3])
        # The picture is asked for at the window's own size. Asking the browser for
        # a smaller one makes it draw the page again at that size for every
        # picture, which shows as flicker in a window. So on a screen that packs
        # two dots into one, the bot shrinks the picture itself.
        clip = self._clip or {"x": 0, "y": 0, "width": WIDTH, "height": HEIGHT}
        ask = {"format": "png", "optimizeForSpeed": True, "clip": dict(clip, scale=1)}
        png = base64.b64decode(self._browser_tools.send("Page.captureScreenshot", ask)["data"])
        picture = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
        if self._dots_per_dot != 1:
            size = (round(picture.shape[1] / self._dots_per_dot), round(picture.shape[0] / self._dots_per_dot))
            picture = cv2.resize(picture, size, interpolation=cv2.INTER_AREA)
        return picture

    def press(self, direction):
        self.page.keyboard.press(KEYS[direction])

    def close(self):
        self._browser.close()
        self._playwright.stop()
