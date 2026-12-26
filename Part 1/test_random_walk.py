"""Boundary cases for the Part 1 random walk."""

import unittest
from unittest.mock import patch

from RubiksCube import Cube, random_walk_solve


class RandomWalkTest(unittest.TestCase):
    def test_solved_start_needs_no_random_turns(self):
        cube = Cube()
        for depth, attempts in [(0, 1), (1, 1), (15, 0)]:
            with self.subTest(depth=depth, attempts=attempts):
                with patch("RubiksCube.random.choice", return_value="R") as choose:
                    self.assertEqual(random_walk_solve(cube.state, depth, attempts), [])
                    choose.assert_not_called()

    def test_unsolved_start_needs_at_least_one_move(self):
        cube = Cube().apply_move("R")
        self.assertIsNone(random_walk_solve(cube.state, max_length=0, max_attempts=1))

    def test_each_attempt_starts_from_the_original_scramble(self):
        cube = Cube().apply_move("R")
        with patch("RubiksCube.random.choice", side_effect=["F", "R'"]):
            solution = random_walk_solve(cube.state, max_length=1, max_attempts=2)
        self.assertEqual(solution, ["R'"])
        self.assertTrue(cube.apply_moves(solution).is_solved())
