// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { group, split } from './model'
import { $layoutTree, declareDefaultTree } from './store'

describe('repairStrandedSessionsPane', () => {
  beforeEach(() => {
    localStorage.clear()
    $layoutTree.set(null)
  })

  afterEach(() => {
    localStorage.clear()
    $layoutTree.set(null)
  })

  it('returns a dragged-out sessions pane back to the left sidebar beside Bots/Topics once', () => {
    const broken = split(
      'row',
      [
        group(['hermes-bots:pane', 'topoi:topics'], { active: 'hermes-bots:pane', id: 'left' }),
        split(
          'row',
          [
            group(['workspace'], { active: 'workspace', id: 'main' }),
            group(['sessions'], { active: 'sessions', id: 'stray' })
          ],
          [1, 0.25],
          'center'
        )
      ],
      [1, 3],
      'root'
    )

    $layoutTree.set(broken)

    declareDefaultTree(
      split(
        'row',
        [
          group(['sessions', 'hermes-bots:pane', 'topoi:topics'], { active: 'sessions', id: 'left' }),
          group(['workspace'], { active: 'workspace', id: 'main' })
        ],
        [1, 3]
      )
    )

    const fixed = $layoutTree.get()
    expect(fixed?.type).toBe('split')
    if (fixed?.type === 'split') {
      const left = fixed.children[0]
      expect(left?.type).toBe('group')
      if (left?.type === 'group') {
        expect(left.panes).toEqual(['sessions', 'hermes-bots:pane', 'topoi:topics'])
        expect(left.active).toBe('sessions')
        expect(left.minimized).toBe(false)
      }
    }
  })
})
