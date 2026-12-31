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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/PartitionSolver.h. Take this line away when the file is translated.

import { ObjectID, SolutionType, untranslated } from './all.ts'

export class PartitionSolver {
  m_howToSolve: SolutionType = 0 as SolutionType
  m_data: ([ObjectID, number])[] = []
  m_spacesForData: ([ObjectID, number])[] = []
  m_currentSolution: ([ObjectID, ObjectID])[] = []
  m_currentSolutionLeftovers: number = 0
  m_bestSolution: ([ObjectID, ObjectID])[] = []
  constructor(elements: ([ObjectID, number])[], spaces: ([ObjectID, number])[], solveHow: SolutionType) { untranslated('PartitionSolver::PartitionSolver') }
  solve(): void { return untranslated('PartitionSolver::solve') }
  getSolution(): ([ObjectID, ObjectID])[] { return untranslated('PartitionSolver::getSolution') }
}
