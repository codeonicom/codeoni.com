"""Chooses the snake's next move.

The plan is the one most people arrive at, with one safety rule added:

1. Find the shortest way to the apple.
2. Before taking it, imagine the snake after it has eaten. If its head could
   still reach its own tail, the way is safe: a snake that can reach its tail
   can follow it for ever and is never trapped. Take the first step.
3. If the way is not safe, or there is no way, do not go for the apple yet.
   Step to whichever square keeps the tail in reach and is furthest from it,
   which uses up room slowly while the board opens up.
4. If nothing keeps the tail in reach, step into the largest open space left.

A snake is a list of squares, head first. A square is (column, row).
"""

from collections import deque

UP, DOWN, LEFT, RIGHT = (0, -1), (0, 1), (-1, 0), (1, 0)
DIRECTIONS = (UP, RIGHT, DOWN, LEFT)


def step(square, direction):
    return square[0] + direction[0], square[1] + direction[1]


class Planner:
    def __init__(self, cols, rows, spare=0):
        self.cols = cols
        self.rows = rows
        # How many extra moves a square of the snake is treated as taken after
        # the tail should have left it. The bot playing the real game sets this
        # to 1, because it cannot be sure to the square how long the snake is.
        self.spare = spare

    def next_move(self, snake, apple):
        """The direction to move in, or None when every move is fatal."""
        if apple is not None:
            way = self.shortest_way(snake, apple)
            if way and self.can_reach_tail(self.after_walking(snake, way, eats=True)):
                return way[0]
        return self.stay_safe(snake) or self.most_room(snake)

    def on_board(self, square):
        return 0 <= square[0] < self.cols and 0 <= square[1] < self.rows

    def moves_until_free(self, snake):
        """For each square of the snake, how many moves until the tail has left it."""
        length = len(snake)
        return {square: length - place + self.spare for place, square in enumerate(snake)}

    def shortest_way(self, snake, goal):
        """The directions of a shortest walk from the head to `goal`, or None.

        A square of the snake can be walked on once the tail has moved off it,
        so the search keeps count of how many moves it has made.
        """
        taken_for = self.moves_until_free(snake)
        came_from = {snake[0]: None}
        queue = deque([(snake[0], 0)])
        while queue:
            square, moves = queue.popleft()
            if square == goal:
                way = []
                while came_from[square] is not None:
                    square, direction = came_from[square]
                    way.append(direction)
                return way[::-1]
            for direction in DIRECTIONS:
                there = step(square, direction)
                if there in came_from or not self.on_board(there):
                    continue
                if taken_for.get(there, 0) > moves + 1:
                    continue  # the snake is still on it when the head would arrive
                came_from[there] = (square, direction)
                queue.append((there, moves + 1))
        return None

    def after_walking(self, snake, way, eats=False):
        """The snake after its head has walked `way`. It is one longer if it ate at the end."""
        walked = list(snake)
        for direction in way:
            walked.insert(0, step(walked[0], direction))
        keep = len(snake) + (1 if eats else 0)
        return walked[:keep]

    def can_reach_tail(self, snake):
        return self.moves_to_tail(snake) is not None

    def moves_to_tail(self, snake):
        """How many moves the head is from the square the tail is on, or None."""
        way = self.shortest_way(snake, snake[-1])
        if way is None:
            return None
        return len(way)

    def legal_moves(self, snake):
        taken_for = self.moves_until_free(snake)
        for direction in DIRECTIONS:
            there = step(snake[0], direction)
            if self.on_board(there) and taken_for.get(there, 0) <= 1:
                yield direction

    def stay_safe(self, snake):
        """The move that keeps the tail in reach and leaves the head furthest from it."""
        best, best_distance = None, -1
        for direction in self.legal_moves(snake):
            moved = self.after_walking(snake, [direction])
            distance = self.moves_to_tail(moved)
            if distance is not None and distance > best_distance:
                best, best_distance = direction, distance
        return best

    def most_room(self, snake):
        """The move into the largest open space: the last resort."""
        best, best_room = None, -1
        for direction in self.legal_moves(snake):
            room = self.room_from(self.after_walking(snake, [direction]))
            if room > best_room:
                best, best_room = direction, room
        return best

    def room_from(self, snake):
        """How many squares the head could get to if the snake stood still."""
        seen = {snake[0]}
        queue = deque([snake[0]])
        body = set(snake)
        while queue:
            square = queue.popleft()
            for direction in DIRECTIONS:
                there = step(square, direction)
                if there not in seen and self.on_board(there) and there not in body:
                    seen.add(there)
                    queue.append(there)
        return len(seen)
