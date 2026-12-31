"""Reads a screenshot of the Snake game into squares: where the head is, where
the body is, and where the apple is.

Everything here works from colour. The board is a checkerboard of two light
greens, the snake is blue with white eyes, and the apple is red. Nothing is
read from the page itself: the bot sees only what a person would see.
"""

from dataclasses import dataclass

import cv2
import numpy as np

# Colour ranges in OpenCV's HSV (hue 0-179, saturation and value 0-255).
GRASS = ((36, 120, 190), (44, 180, 225))  # both greens of the checkerboard
SNAKE = ((105, 110, 140), (125, 255, 255))  # the blue body and head
APPLE = [((0, 150, 150), (9, 255, 255)), ((172, 150, 150), (179, 255, 255))]  # red, at both ends of the hue circle
EYE_WHITE = ((0, 0, 225), (179, 45, 255))

# A square counts as part of the snake when this much of it is blue.
SNAKE_SHARE = 0.25
# An apple fills about four fifths of its square. This much red is taken for one.
APPLE_SHARE = 0.33
EYES_SHARE = 0.05  # the white of the two eyes covers about a seventh of a square, and the teeth about a fiftieth
# The game is on while at least this much of the board is grass or snake.
PLAYING_SHARE = 0.5


@dataclass(frozen=True)
class Board:
    """Where the board is in the picture, and how many squares it has."""

    left: int
    top: int
    width: int
    height: int
    cols: int
    rows: int

    @property
    def square(self):
        return self.width / self.cols

    def crop(self, picture):
        return picture[self.top : self.top + self.height, self.left : self.left + self.width]

    def square_at(self, x, y):
        """The square holding a point of the cropped board, as (column, row)."""
        col = min(self.cols - 1, max(0, int(x / self.square)))
        row = min(self.rows - 1, max(0, int(y / self.square)))
        return col, row


@dataclass(frozen=True)
class Seen:
    """What one picture of the board shows."""

    playing: bool
    head: tuple = None  # the square the eyes are on
    head_at: tuple = None  # the same, in squares and parts of a square
    apples: tuple = ()  # every square with an apple on it; for a moment after one is eaten there can be two
    snake: frozenset = frozenset()  # every square that is mostly snake


def _mask(hsv, colour_range):
    low, high = colour_range
    return cv2.inRange(hsv, np.array(low, np.uint8), np.array(high, np.uint8))


def find_board(picture):
    """Finds the board in a picture taken before the game starts.

    The board is the largest patch of grass. Its squares are measured, not
    assumed: along a line of the board the two greens take turns, and the usual
    length of one turn is the side of a square.
    """
    hsv = cv2.cvtColor(picture, cv2.COLOR_BGR2HSV)
    grass = _mask(hsv, GRASS)
    joined = cv2.morphologyEx(grass, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    patches, _ = cv2.findContours(joined, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not patches:
        raise ValueError("No board in the picture: no grass was found.")
    left, top, width, height = cv2.boundingRect(max(patches, key=cv2.contourArea))
    if width < 100 or height < 100:
        raise ValueError("No board in the picture: the grass found is too small.")

    value = hsv[top : top + height, left : left + width, 2]
    is_grass = grass[top : top + height, left : left + width] > 0
    # The lighter green and the darker one differ only a little in brightness.
    # Otsu's method finds the brightness that best splits the grass in two.
    split, _ = cv2.threshold(value[is_grass].reshape(-1, 1), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    light = value > split

    square = np.median(_runs(light, is_grass) + _runs(light.T, is_grass.T))
    cols, rows = round(width / square), round(height / square)
    if cols < 3 or rows < 3:
        raise ValueError("The squares of the board could not be counted.")
    return Board(left, top, width, height, cols, rows)


def _runs(light, is_grass):
    """The lengths of the stretches of one green along forty lines of the board.

    A stretch that touches the snake, the apple or the edge is left out: it is
    not a whole square. So is a stretch a few dots long, which is only the
    blur where two squares meet.
    """
    lengths = []
    for row in range(5, len(light), max(1, len(light) // 40)):
        line, grass = light[row], is_grass[row]
        changes = np.flatnonzero(line[1:] != line[:-1]) + 1
        for start, end in zip(changes[:-1], changes[1:]):
            if end - start >= 6 and grass[start:end].all():
                lengths.append(int(end - start))
    if not lengths:
        raise ValueError("The squares of the board could not be counted.")
    return lengths


def read(picture, board):
    """Reads one picture of the game."""
    hsv = cv2.cvtColor(board.crop(picture), cv2.COLOR_BGR2HSV)
    snake = _mask(hsv, SNAKE)
    grass = _mask(hsv, GRASS)

    share = (np.count_nonzero(grass) + np.count_nonzero(snake)) / grass.size
    if share < PLAYING_SHARE:
        return Seen(playing=False)

    head_at = _eyes(hsv, snake, board)
    return Seen(
        playing=True,
        head=None if head_at is None else board.square_at(head_at[0] * board.square, head_at[1] * board.square),
        head_at=head_at,
        apples=_apples(hsv, board),
        snake=_snake_squares(snake, board),
    )


def _eyes(hsv, snake, board):
    """The middle of the snake's two eyes, in squares.

    The eyes are the only white on the snake. They bulge out past its outline,
    so white a little way outside the blue counts too: both eyes are then seen
    whole, whichever side the snake's own body lies on. An apple has a pale
    shine on it, and the red round the shine rules that out.
    """
    reach = max(3, int(board.square * 0.26)) | 1
    near_snake = cv2.dilate(snake, np.ones((reach, reach), np.uint8))
    red = cv2.bitwise_or(_mask(hsv, APPLE[0]), _mask(hsv, APPLE[1]))
    near_red = cv2.dilate(red, np.ones((5, 5), np.uint8))
    white = cv2.bitwise_and(_mask(hsv, EYE_WHITE), near_snake)
    white = cv2.bitwise_and(white, cv2.bitwise_not(near_red))
    # The snake blinks: for about a tenth of a second no eyes are drawn. Its mouth, open for an
    # apple, has white teeth, far smaller than the eyes. With the eyes shut the teeth must not
    # be taken for them, so a little white is no eyes at all.
    if np.count_nonzero(white) < EYES_SHARE * board.square**2:
        return None
    ys, xs = np.nonzero(white)
    return float(xs.mean()) / board.square, float(ys.mean()) / board.square


def _apples(hsv, board):
    """The square under each red patch that is big enough to be an apple.

    The snake flicks out a red tongue now and then. It is a sliver next to an
    apple, so asking for a third of a square of red leaves it out.
    """
    red = cv2.bitwise_or(_mask(hsv, APPLE[0]), _mask(hsv, APPLE[1]))
    count, _, sizes, middles = cv2.connectedComponentsWithStats(red)
    smallest = APPLE_SHARE * board.square**2
    return tuple(
        board.square_at(*middles[patch])
        for patch in range(1, count)
        if sizes[patch, cv2.CC_STAT_AREA] >= smallest
    )


def _snake_squares(snake, board):
    """Every square that is at least a quarter blue."""
    size = (board.cols, board.rows)
    share = cv2.resize((snake > 0).astype(np.float32), size, interpolation=cv2.INTER_AREA)
    rows, cols = np.nonzero(share >= SNAKE_SHARE)
    return frozenset(zip(cols.tolist(), rows.tolist()))
