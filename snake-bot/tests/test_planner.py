"""The planner, checked on small boards and on whole practice games. Run with:  pytest"""

from snakebot.planner import LEFT, RIGHT, Planner
from snakebot.practice import PracticeGame, play


def test_it_goes_straight_for_an_apple_in_the_open():
    planner = Planner(6, 6)
    assert planner.next_move([(2, 2), (1, 2), (0, 2)], (5, 2)) == RIGHT


def test_it_never_turns_back_onto_its_own_neck():
    planner = Planner(6, 6)
    assert planner.next_move([(2, 2), (1, 2), (0, 2)], (0, 2)) != LEFT


def test_it_may_step_onto_the_square_the_tail_is_leaving():
    # A snake curled in a 2 by 2 ring: the only way on is where the tail is now.
    planner = Planner(2, 2)
    assert planner.next_move([(0, 0), (0, 1), (1, 1), (1, 0)], None) == RIGHT


def test_with_a_spare_move_it_waits_one_more_move_for_the_tail():
    planner = Planner(2, 2, spare=1)
    assert planner.next_move([(0, 0), (0, 1), (1, 1), (1, 0)], None) is None


def test_it_refuses_a_shortest_way_that_would_trap_it():
    # The apple is in a dead end one square wide, walled by the snake's own
    # body. The shortest way in is one step, and there is no way back out.
    planner = Planner(4, 3)
    snake = [(1, 1), (1, 2), (2, 2), (3, 2), (3, 1), (3, 0), (2, 0), (1, 0), (0, 0)]
    apple = (2, 1)
    way = planner.shortest_way(snake, apple)
    assert way == [RIGHT]
    assert not planner.can_reach_tail(planner.after_walking(snake, way, eats=True))
    assert planner.next_move(snake, apple) == LEFT


def test_through_a_practice_game_the_tail_stays_in_reach():
    planner = Planner(17, 15)
    game = PracticeGame(17, 15, seed=5)
    for _ in range(600):
        game.move(planner.next_move(game.snake, game.apple))
        assert not game.over
        assert planner.can_reach_tail(game.snake)


def test_no_move_is_reported_when_the_snake_is_boxed_in():
    planner = Planner(3, 1)
    assert planner.next_move([(0, 0), (1, 0), (2, 0)], None) is None


def test_every_move_of_a_practice_game_is_legal():
    planner = Planner(8, 7)
    game = PracticeGame(8, 7, seed=3)
    for _ in range(400):
        direction = planner.next_move(game.snake, game.apple)
        if direction is None or game.over:
            break
        game.move(direction)
        assert not game.over or game.apple is None


def test_on_the_real_board_it_eats_most_of_the_apples_there_are():
    # 17 by 15 has 255 squares and the snake starts 4 long, so 251 apples fill it.
    scores = [play(Planner(17, 15), seed=seed, most_moves=20_000) for seed in range(3)]
    assert sum(scores) / len(scores) >= 150
