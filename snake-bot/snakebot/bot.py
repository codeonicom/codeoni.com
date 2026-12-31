"""The bot: it watches the game, keeps its own copy of the snake, and presses keys.

Two things about the real game shape this file, and both were measured.

The picture runs one square behind the game. The game moves the snake a whole
square at a time, about seven times a second, and then draws the head sliding
there. So when the head is drawn in the middle of a square, the game has
already moved it to the next one.

A key is used at the game's next move. So the bot has to press the key for a
turn before the head is drawn reaching the square before the turn.

The bot therefore keeps its own snake, a move ahead of the picture, and uses
the picture for one thing only while playing: to see the moment the head is
drawn passing the middle of a square. That is the tick of the game's clock.
"""

import argparse
import os
import time

import numpy as np

from . import vision
from .game import Game
from .planner import Planner, step

START_LENGTH = 4  # squares the snake has at the start
PAST_THE_MIDDLE = 0.22  # how far past a square's middle the head must be drawn before a move is counted
NEAR_THE_CORNER = 0.3  # how close to a corner's middle the head must be drawn before a turn there is counted
USUAL_MOVE_EVERY = 0.135  # seconds between the game's moves at its usual speed; the bot measures the real one as it plays
APPLE_GONE_AFTER = 12  # pictures in a row without an apple before the bot stops believing in it
EARLIEST_MOVE = 0.3  # a move is believed only after this share of that time has passed since the last. Kept small:
# a larger share makes a bot that has once seen a move late go on seeing every move late
SLOW_PICTURE = 0.1  # seconds: a picture that took longer than this may have missed a move
PICTURES_A_SECOND = 30  # how often the bot looks at the game while playing
KEPT_PICTURES = 90  # how many of the last pictures are kept, to study a lost game
FORGET_AFTER = 4  # moves for which a square an apple was eaten on is remembered


def middle_of(square):
    return square[0] + 0.5, square[1] + 0.5


def along(point, start, direction):
    """How far `point` is from `start`, measured in `direction`."""
    return (point[0] - start[0]) * direction[0] + (point[1] - start[1]) * direction[1]


class Speed:
    """Measures how long the game takes over one move, from how fast the head is drawn sliding.

    The game has a speed setting, so the time is measured and not assumed. Two
    pictures a moment apart show how far the head slid in that moment, and the
    last sixty such moments are added up. A picture taken on a turn, where the
    head swings round, is left out.
    """

    def __init__(self):
        self.measures = []
        self.last = None  # when the last picture was taken, and where the head was drawn in it

    def see(self, when, head_at, heading):
        if self.last:
            seconds = when - self.last[0]
            squares = along(head_at, self.last[1], heading)
            sideways = abs(along(head_at, self.last[1], (heading[1], heading[0])))
            if 0.05 < squares < 0.7 and sideways < 0.05 and seconds < SLOW_PICTURE:
                self.measures.append((seconds, squares))
                del self.measures[:-60]
        self.last = (when, head_at)

    def move_every(self):
        if len(self.measures) < 10:
            return USUAL_MOVE_EVERY
        # The whole time over the whole way: the screen is drawn in steps, so the head seems to
        # slide now a little and now a lot between two pictures, and only the sum is true.
        return sum(seconds for seconds, _ in self.measures) / sum(squares for _, squares in self.measures)


class Bot:
    def __init__(self, game, log=None, pictures_a_second=PICTURES_A_SECOND, say=None):
        self.say = say or (lambda *words: None)  # words for the person, about what the bot is doing
        self.game = game
        self.between_pictures = 1 / pictures_a_second
        self.log = log or (lambda *words: None)
        self.recent = []  # the last pictures and what the bot believed at each, kept to study a lost game

    def play(self):
        """Plays one game from its start to its end. Returns the apples eaten."""
        game = self.game
        game.begin()
        game.look_everywhere()
        board = vision.find_board(game.look())
        game.look_at(board.left, board.top, board.width, board.height)
        board = vision.Board(0, 0, board.width, board.height, board.cols, board.rows)
        planner = Planner(board.cols, board.rows, spare=1)

        seen = vision.read(game.look(), board)
        snake = self.snake_at_rest(seen)
        # The game can be set to have several apples. Each one the bot believes in
        # is kept with the number of pictures it has gone unseen for. An apple
        # leaves its square only by being eaten, and a new one appears somewhere
        # else at that moment. So the bot adds every new apple it sees, and takes
        # one away when its own snake's head reaches it.
        apples = {square: 0 for square in seen.apples}
        eaten = 0
        # The apple stays drawn for a moment after it is eaten. `eaten_on` holds
        # the squares just eaten on, for a few moves, so it is not believed again.
        eaten_on = {}
        longer_for = 0  # moves in a row on which the drawn snake has looked longer than the bot's
        speed = Speed()
        self.cols = board.cols
        self.say(
            "I can see a board of %d by %d squares with %d apple%s. Starting."
            % (board.cols, board.rows, len(apples), "" if len(apples) == 1 else "s")
        )

        # The first key starts the game: the snake moves at once.
        heading = planner.next_move(snake, self.nearest(planner, snake, apples))
        game.press(heading)
        snake = [step(snake[0], heading)] + snake[:-1]
        turn = self.choose(planner, snake, apples, heading)
        last_tick = asked = drawn_at = started = time.time()
        lost_for = 0  # pictures in a row in which the head was drawn away from the bot's snake
        self.recent_eyes = []  # where the eyes were drawn in the last pictures, to tell which way the head is going

        while True:
            # The game moves about seven times a second. Thirty pictures a second is
            # four to a move, which is enough to catch each move in good time for
            # the next key. More would only work the browser harder.
            wait = asked + self.between_pictures - time.time()
            if wait > 0:
                time.sleep(wait)
            last_asked, asked = asked, time.time()
            picture = game.look()
            if time.time() - asked > SLOW_PICTURE:
                self.log("slow picture ms", round((time.time() - asked) * 1000))
            seen = vision.read(picture, board)
            # A picture the same as the last one shows nothing new: the screen had not been drawn
            # again, or the game is over and the board is still. It is counted and not kept, so the
            # pictures kept of a lost game are of its last moves and not of the still board after.
            is_new = not self.recent or not np.array_equal(picture, self.recent[-1][1])
            if is_new:
                self.recent.append((time.time(), picture, list(snake), list(apples), turn, seen.head_at))
                del self.recent[:-KEPT_PICTURES]
            self.log(
                "picture", "new" if is_new else "same", "at ms", round((asked - started) * 1000),
                "took ms", round((time.time() - asked) * 1000), "eyes", seen.head_at and (round(seen.head_at[0], 2), round(seen.head_at[1], 2)),
            )
            if not seen.playing:
                self.move_every = speed.move_every()
                return eaten
            # The snake blinks, and for about a tenth of a second no eyes are drawn. The game's moves
            # are as regular as a clock, so with the eyes shut the clock says when a move is due:
            # one move's time after the last move was drawn. Counting it late would make the next
            # key late too, and next to the snake's own body a late key loses the game.
            eyes_are_shut = seen.head_at is None
            if eyes_are_shut:
                if asked < drawn_at + speed.move_every():
                    continue
                just_past = middle_of(snake[0])
                eyes = (just_past[0] + (PAST_THE_MIDDLE + 0.01) * turn[0], just_past[1] + (PAST_THE_MIDDLE + 0.01) * turn[1])
            else:
                eyes = seen.head_at

            if not eyes_are_shut:
                speed.see(asked, eyes, heading)
            for square in seen.apples:
                if square not in eaten_on:
                    apples[square] = 0
            # An apple the bot believes in but no longer sees was a mistake of its eyes, or was
            # eaten on a move the bot missed. The head hides an apple as it eats it, so the
            # squares at the head are left alone.
            for square in list(apples):
                if square not in seen.apples and square not in snake[:2]:
                    apples[square] += 1
                    if apples[square] > APPLE_GONE_AFTER:
                        del apples[square]

            # The bot's snake is checked against the picture. If the head is drawn well away from
            # where the bot's snake says it should be, on two pictures running, the bot has lost
            # its place: a key came late or early, or a move was miscounted. It then takes its
            # snake from the picture again and carries on, where before it would have steered blind.
            if eyes_are_shut:
                pass  # nothing to check the bot's snake against
            elif self.is_lost(snake, eyes):
                lost_for += 1
            else:
                lost_for = 0
            if lost_for >= 2 and self.recent_eyes and not eyes_are_shut:
                found = self.snake_from_picture(snake, seen, self.recent_eyes[0])
                if found:
                    self.log("lost its place at", snake[0], "and found it again at", found[0][0])
                    snake, heading = found
                    turn = self.choose(planner, snake, apples, heading)
                    last_tick, lost_for = time.time(), 0
                    self.recent_eyes = [seen.head_at]
                    continue
            if not eyes_are_shut:
                self.recent_eyes = (self.recent_eyes + [eyes])[-4:]

            # The head is drawn sliding to snake[0]. Once it is drawn leaving it, the game has moved again.
            # After a slow picture it may have moved more than once: with no new key, straight on each time.
            moves = 0
            while True:
                leaving = middle_of(snake[0])
                # Two moves are never closer together than the game makes them, unless
                # the bot is catching up after a picture that was slow to arrive.
                catching_up = moves > 0 or asked - last_asked > SLOW_PICTURE
                if not catching_up and asked - last_tick < EARLIEST_MOVE * speed.move_every():
                    break
                # A turn is only counted once the head is drawn at the corner.
                at_the_corner = turn == heading or along(eyes, leaving, heading) > -NEAR_THE_CORNER
                if at_the_corner and along(eyes, leaving, turn) > PAST_THE_MIDDLE:
                    moved = turn
                elif turn != heading and along(eyes, leaving, heading) > PAST_THE_MIDDLE + 0.2:
                    moved = heading  # the key came too late for that move; the game uses it for the next
                    self.log("late key at", snake[0])
                else:
                    break
                # When this move was drawn, to the thousandth of a second: the picture shows how far
                # past the mark the head already is, and the speed says how long ago that was.
                if eyes_are_shut:
                    drawn_at += speed.move_every()
                else:
                    drawn_at = asked - (along(eyes, leaving, moved) - PAST_THE_MIDDLE) * speed.move_every()
                head = step(snake[0], moved)
                if head in apples:
                    snake = [head] + snake
                    eaten += 1
                    eaten_on[head] = FORGET_AFTER
                    del apples[head]
                else:
                    snake = [head] + snake[:-1]
                eaten_on = {square: left - 1 for square, left in eaten_on.items() if left > 1}
                heading = moved
                moves += 1
            if moves == 0:
                continue
            if moves > 1:
                self.log("caught up", moves, "moves after a slow picture")

            snake, longer_for = self.measure(snake, seen.snake, longer_for)
            now = time.time()
            if heading == turn:
                turn = self.choose(planner, snake, apples, heading)
            # Otherwise a late key is already pressed and waiting in the game: it is the next move.
            self.log(
                "move", snake[0], "apples", sorted(apples), "every ms", round(speed.move_every() * 1000), "length", len(snake), "drawn", len(seen.snake),
                "eaten", eaten, "eyes", "shut" if eyes_are_shut else (round(eyes[0], 2), round(eyes[1], 2)), "next", turn, "tick ms", round((now - last_tick) * 1000),
                "thought ms", round((time.time() - now) * 1000),
            )
            last_tick = now

    def measure(self, snake, drawn, longer_for):
        """Checks the bot's snake against the drawn one, and lengthens it if it has fallen short.

        The bot counts the apples it eats, and a miscount would leave its snake
        shorter than the real one: it would then walk into a tail it did not
        know about. The drawn snake is the truth. The count of blue squares can
        be one out either way while the snake slides, so only two or more, seen
        on two moves running, is believed. The squares added are the blue ones
        that carry on from the tail.
        """
        missing = len(drawn) - len(snake)
        # Too long is put right as well: squares at the tail's end that are not blue are dropped,
        # down to two more than are drawn, which errs on the side of a snake that is too long.
        if missing <= -3:
            snake = list(snake)
            while len(snake) - len(drawn) > 2 and snake[-1] not in drawn:
                snake.pop()
            return snake, 0
        if missing < 2:
            return snake, 0
        if longer_for < 1:
            return snake, longer_for + 1
        snake = list(snake)
        for _ in range(missing - 1):
            more = [
                there
                for there in (step(snake[-1], direction) for direction in ((0, -1), (1, 0), (0, 1), (-1, 0)))
                if there in drawn and there not in snake
            ]
            if not more:
                break
            snake.append(more[0])
        self.log("the drawn snake is longer: now", len(snake))
        return snake, 0

    def nearest(self, planner, snake, apples):
        """The apple with the shortest way to it, or None when no apple can be reached."""
        ways = [(len(way), apple) for apple in apples for way in [planner.shortest_way(snake, apple)] if way]
        return min(ways)[1] if ways else None

    def choose(self, planner, snake, apples, heading):
        """Chooses the move after this one, and presses its key if it is a turn."""
        apple = self.nearest(planner, snake, apples)
        move = planner.next_move(snake, apple) or heading
        if move != heading:
            self.game.press(move)
        return move

    def is_lost(self, snake, eyes):
        """Whether the head is drawn well away from where the bot's snake says it should be.

        The head is drawn sliding from snake[1] to snake[0], and after a slow
        picture it may be a square past that. Anywhere within a square of that
        stretch is as expected.
        """
        start, end = middle_of(snake[1]), middle_of(snake[0])
        length = along(end, start, (end[0] - start[0], end[1] - start[1]))  # one square
        way = ((end[0] - start[0]) / length, (end[1] - start[1]) / length)
        forward = along(eyes, start, way)
        sideways = abs(along(eyes, start, (way[1], way[0])))
        return sideways > 0.8 or forward < -0.8 or forward > 2.5

    def snake_from_picture(self, snake, seen, eyes_before):
        """The bot's snake, taken again from the picture. Returns it with its heading, or None.

        The head's square and the way it is going come from the eyes in two
        pictures. The body is the drawn blue squares: from the head they are
        followed back until they meet a square of the snake the bot had, and
        from there on the old snake still holds, since a tail does not change
        its past.
        """
        moved = (seen.head_at[0] - eyes_before[0], seen.head_at[1] - eyes_before[1])
        # The way is only believed when the head has plainly moved along one line of squares.
        # On a turn the eyes swing across both, and the bot waits for a clearer picture.
        further, nearer = sorted((abs(moved[0]), abs(moved[1])), reverse=True)
        if further < 0.25 or nearer > further / 2:
            return None
        if abs(moved[0]) > abs(moved[1]):
            heading = (1 if moved[0] > 0 else -1, 0)
        else:
            heading = (0, 1 if moved[1] > 0 else -1)
        # The game's head is the square the drawn head is sliding into.
        drawn_in = (int(seen.head_at[0]), int(seen.head_at[1]))
        centre = along(seen.head_at, middle_of(drawn_in), heading)
        head = step(drawn_in, heading) if centre > PAST_THE_MIDDLE else drawn_in

        old_place = {square: place for place, square in enumerate(snake)}
        came_from = {head: None}
        to_visit = [head]
        while to_visit:
            square = to_visit.pop(0)
            if square in old_place and square != head:
                body = []
                while square is not None:
                    body.append(square)
                    square = came_from[square]
                found = body[::-1] + snake[old_place[body[0]] + 1 :]
                return found[: len(snake)], heading
            for direction in ((0, -1), (1, 0), (0, 1), (-1, 0)):
                there = step(square, direction)
                if there in seen.snake and there not in came_from:
                    came_from[there] = square
                    to_visit.append(there)
        return None

    def snake_at_rest(self, seen):
        """The snake before the first key: a straight line with the head at one end."""
        head = seen.head
        body = sorted(seen.snake - {head}, key=lambda square: abs(square[0] - head[0]) + abs(square[1] - head[1]))
        back = (-1, 0) if not body else (body[0][0] - head[0], body[0][1] - head[1])
        snake = [head]
        while len(snake) < START_LENGTH:
            snake.append(step(snake[-1], back))
        return snake


def save_recent(recent, folder, game_number, cols=17):
    """Saves the last pictures of a game, each marked with the snake the bot believed in."""
    import os

    import cv2

    os.makedirs(folder, exist_ok=True)
    started = recent[0][0]
    for count, (when, picture, snake, apples, turn, eyes) in enumerate(recent):
        picture = picture.copy()
        square = picture.shape[1] / cols
        for place, (col, row) in enumerate(snake):
            middle = (int((col + 0.5) * square), int((row + 0.5) * square))
            cv2.circle(picture, middle, 5 if place else 9, (0, 0, 255) if place else (0, 255, 255), -1)
        for apple in apples:
            cv2.circle(picture, (int((apple[0] + 0.5) * square), int((apple[1] + 0.5) * square)), 12, (255, 0, 255), 2)
        if eyes:
            cv2.drawMarker(picture, (int(eyes[0] * square), int(eyes[1] * square)), (0, 255, 0), cv2.MARKER_CROSS, 14, 2)
        words = "%.2fs turn %s" % (when - started, turn)
        cv2.putText(picture, words, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
        cv2.imwrite(os.path.join(folder, "game%02d-%02d.png" % (game_number, count)), picture)


def watch(seconds=20):
    """Says what the bot sees on the screen, once a second, and presses nothing.

    Run this first with the game showing, to check the bot's eyes on your
    screen before it is given the keyboard.
    """
    from .screen import ScreenGame, Stopped

    game = ScreenGame()
    try:
        for _ in range(seconds):
            picture = game.look()
            try:
                board = vision.find_board(picture)
            except ValueError as problem:
                print("No board:", problem)
            else:
                seen = vision.read(picture, board)
                print(
                    "board %d by %d, squares of %.1f at (%d, %d)" % (board.cols, board.rows, board.square, board.left, board.top),
                    "| playing" if seen.playing else "| not playing",
                    "| head", seen.head, "| apples", seen.apples, "| snake squares", len(seen.snake),
                )
            time.sleep(1)
    except Stopped:
        pass
    finally:
        game.close()


def main():
    parser = argparse.ArgumentParser(description="CodeOni Snake Bot: plays the Snake game by watching the screen.")
    parser.add_argument("--games", type=int, default=1)
    parser.add_argument("--show", action="store_true", help="open a browser window to watch")
    parser.add_argument(
        "--screen",
        action="store_true",
        help="play in your own browser: watch the screen and press real keys (Escape stops it)",
    )
    parser.add_argument("--log", action="store_true", help="print every move")
    parser.add_argument(
        "--pictures",
        type=int,
        default=None,
        help="pictures taken each second while playing (30 if not given; under 15 it starts to miss moves)",
    )
    parser.add_argument("--keep-many", type=int, help="with --keep: how many pictures to keep (40 if not given)")
    parser.add_argument("--keep", help="a folder to save the last pictures of each game in, to study how it was lost")
    parser.add_argument(
        "--watch",
        action="store_true",
        help="with --screen: only say what is seen on the screen, and press nothing",
    )
    options = parser.parse_args()

    if options.screen and not options.keep:
        # In your own browser every game's end is kept, so a lost game can be studied afterwards.
        options.keep = "lost-games"
    if options.keep_many:
        global KEPT_PICTURES
        KEPT_PICTURES = options.keep_many
    if options.screen and options.watch:
        return watch()

    if options.screen:
        from .screen import NotAllowed, ScreenGame, Stopped

        game = ScreenGame()
        try:
            game.open()
        except NotAllowed as problem:
            return print(problem)
    else:
        Stopped = ()
        game = Game(show=options.show)
        game.open()
    looks_at_the_screen = options.show or options.screen  # looking at the screen asks nothing of the browser
    last_words = []  # what the bot noted at each of its last moves, kept with the pictures of a lost game

    def note(*words):
        last_words.append(" ".join(str(word) for word in words))
        del last_words[:-4000]
        if options.log:
            print(*words)

    bot = Bot(
        game,
        log=note if options.keep or options.log else None,
        pictures_a_second=options.pictures or (60 if looks_at_the_screen else PICTURES_A_SECOND),
        say=print if options.screen else None,
    )
    scores = []
    try:
        for number in range(options.games):
            scores.append(bot.play())
            print("game", number + 1, "apples", scores[-1], "| one move every %d ms" % round(bot.move_every * 1000), flush=True)
            if options.keep:
                kept_in = os.path.join(options.keep, time.strftime("%Y-%m-%d %H.%M.%S") + " %d apples" % scores[-1])
                save_recent(bot.recent, kept_in, number + 1, bot.cols)
                with open(os.path.join(kept_in, "moves.txt"), "w") as file:
                    file.write("\n".join(last_words) + "\n")
                del last_words[:]
                print("The end of that game is kept in:", kept_in)
            game.wait_after_game()
    except Stopped:
        print("CodeOni Snake Bot has stopped: the keyboard is yours again.")
    except Exception as problem:
        if "has been closed" not in str(problem):
            raise
        print("The window was closed, so CodeOni Snake Bot has stopped.")
    finally:
        try:
            game.close()
        except Exception:
            pass  # the browser has already gone
    if scores:
        print("best", max(scores), "average", round(sum(scores) / len(scores), 1))


if __name__ == "__main__":
    main()
