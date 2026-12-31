"""`python -m snakebot` plays the Snake game that is open in your own browser."""

import sys

from .bot import main

if len(sys.argv) == 1:
    sys.argv += ["--screen", "--games", "100"]
main()
