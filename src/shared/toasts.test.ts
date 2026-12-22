import { describe, expect, test } from 'vitest'
import { addToast, FRESH_MS, liveToasts, nextChange, splitToasts, UNDO_SHOWN_MS, type Toast } from './toasts'

const toast = (id: number, at: number, undo = false): Toast => ({ id, at, text: `t${id}`, undo })
const ids = (list: readonly Toast[]): number[] => list.map((t) => t.id)

describe('toasts', () => {
  test('a second delete does not take away the first undo', () => {
    const list = addToast(addToast([], toast(1, 0, true)), toast(2, 1000, true))
    expect(ids(liveToasts(list, 2000))).toEqual([1, 2])
  })

  test('a plain message replaces the last plain one and leaves the undos', () => {
    const list = addToast(addToast(addToast([], toast(1, 0, true)), toast(2, 0)), toast(3, 0))
    expect(ids(list)).toEqual([1, 3])
  })

  test('an undo stays reachable for nearly the minute it works, a plain message only while fresh', () => {
    const list = [toast(1, 0, true), toast(2, 0)]
    expect(ids(liveToasts(list, FRESH_MS))).toEqual([1])
    expect(ids(liveToasts(list, UNDO_SHOWN_MS - 1))).toEqual([1])
    expect(liveToasts(list, UNDO_SHOWN_MS)).toEqual([])
    expect(UNDO_SHOWN_MS).toBeGreaterThan(50_000)
    expect(UNDO_SHOWN_MS).toBeLessThan(60_000)
  })

  test('older undos step back once they are no longer fresh', () => {
    const { fresh, older } = splitToasts([toast(1, 0, true), toast(2, FRESH_MS, true)], FRESH_MS + 1)
    expect([ids(fresh), ids(older)]).toEqual([[2], [1]])
  })

  test('says when the screen has to change next', () => {
    expect(nextChange([toast(1, 0, true)], 0)).toBe(FRESH_MS)
    expect(nextChange([toast(1, 0, true)], FRESH_MS)).toBe(UNDO_SHOWN_MS)
    expect(nextChange([], 0)).toBeNull()
  })
})
