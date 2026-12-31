"""A plain Snake game with the same rules as the real one, played in memory.

The planner is tried here thousands of times, where a game takes a moment and
no browser is needed.
"""

import random

from .planner import step


class PracticeGame:
    def __init__(self, cols=17, rows=15, seed=None):
        self.cols = cols
        self.rows = rows
        self.random = random.Random(seed)
        row = rows // 2
        self.snake = [(3, row), (2, row), (1, row), (0, row)]
        self.apple = (cols - 5, row)
        if self.apple in self.snake:  # a board too small for the usual place
            self.place_apple()
        self.eaten = 0
        self.over = False

    def move(self, direction):
        head = step(self.snake[0], direction)
        ate = head == self.apple
        body = self.snake if ate else self.snake[:-1]
        on_board = 0 <= head[0] < self.cols and 0 <= head[1] < self.rows
        if direction is None or not on_board or head in body:
            self.over = True
            return
        self.snake = [head] + body
        if ate:
            self.eaten += 1
            self.place_apple()

    def place_apple(self):
        taken = set(self.snake)
        free = [(c, r) for c in range(self.cols) for r in range(self.rows) if (c, r) not in taken]
        if free:
            self.apple = self.random.choice(free)
        else:
            self.apple = None
            self.over = True  # the board is full: the game is won


def play(planner, seed=None, most_moves=200_000):
    """Plays one practice game to its end and returns how many apples were eaten."""
    game = PracticeGame(planner.cols, planner.rows, seed)
    for _ in range(most_moves):
        if game.over:
            break
        direction = planner.next_move(game.snake, game.apple)
        if direction is None:
            break
        game.move(direction)
    return game.eaten
