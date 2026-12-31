/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: PartitionSolver.cpp, PartitionSolver.h.
//
// Left out: the sums of all sizes and of all spaces, which solve() computes and nobody reads.

import { type ObjectID, SolutionType } from './all.ts'

/** std::pair: the identifying nugget, and its size or the size of the hole we get to fill. */
type PairObjectIDAndUInt = [first: ObjectID, second: number]
/** The id of the entry, and the id of the hole. */
type PairObjectID = [first: ObjectID, second: ObjectID]

const greater_than = (a: PairObjectIDAndUInt, b: PairObjectIDAndUInt): number => b[1] - a[1]

const copy = (pairs: PairObjectIDAndUInt[]): PairObjectIDAndUInt[] => pairs.map(([first, second]) => [first, second])

export class PartitionSolver {
  declare m_howToSolve: SolutionType
  declare m_data: PairObjectIDAndUInt[]
  declare m_spacesForData: PairObjectIDAndUInt[]
  m_currentSolution: PairObjectID[] = []
  m_currentSolutionLeftovers: number = 0
  m_bestSolution: PairObjectID[] = []

  constructor(elements: PairObjectIDAndUInt[], spaces: PairObjectIDAndUInt[], solveHow: SolutionType) {
    this.m_data = copy(elements)
    this.m_spacesForData = copy(spaces)
    this.m_howToSolve = solveHow
  }

  solve(): void {
    this.m_bestSolution = []
    this.m_currentSolution = []
    this.m_currentSolutionLeftovers = 0x7fffffff

    // we want to attempt to place the largest things first. This allows us to throw
    // out whole classes of solutions. What is equal stays in its order, see docs/order.md.
    this.m_data.sort(greater_than)

    // Also make the largest partition first.
    this.m_spacesForData.sort(greater_than)

    // work in our temporary vector.
    const spacesStillAvailable = copy(this.m_spacesForData)

    // PREFER_CORRECT_SOLUTION was never written.
    if (this.m_howToSolve === SolutionType.PREFER_FAST_SOLUTION) {
      // we prefer the fast, but not necessarily correct solution
      // simply start placing the stuff. Skip things you can't place.
      for (const data of this.m_data) {
        for (const space of spacesStillAvailable) {
          if (data[1] <= space[1]) {
            space[1] -= data[1]
            this.m_bestSolution.push([data[0], space[0]])
            break
          }
        }
      }
    }
  }

  getSolution(): PairObjectID[] { return this.m_bestSolution }
}
