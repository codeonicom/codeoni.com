"""The bot's eyes, checked on pictures saved from the real game. Run with:  pytest"""

from pathlib import Path

import cv2

from snakebot import vision

PICTURES = Path(__file__).parent / "pictures"


def picture(name):
    return cv2.imread(str(PICTURES / name))


def test_the_board_is_found_and_its_squares_counted():
    board = vision.find_board(picture("start.png"))
    assert (board.cols, board.rows) == (17, 15)
    assert round(board.square) == 35


def test_the_start_shows_the_head_the_body_and_the_apple():
    start = picture("start.png")
    seen = vision.read(start, vision.find_board(start))
    assert seen.playing
    assert seen.head == (3, 7)
    assert seen.apples == ((12, 7),)
    assert {(2, 7), (3, 7)} <= seen.snake


def test_the_head_is_followed_round_a_turn():
    board = vision.find_board(picture("start.png"))
    seen = vision.read(picture("turning.png"), board)
    assert seen.head == (5, 6)
    assert (5, 7) in seen.snake


def test_the_card_over_the_board_means_the_game_is_not_being_played():
    board = vision.find_board(picture("start.png"))
    assert not vision.read(picture("over.png"), board).playing
