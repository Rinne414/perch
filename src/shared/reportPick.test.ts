import { describe, expect, test } from 'vitest'
import { pickReportTurn, reportText, type TurnShape } from './reportPick'

const MIN = 60_000
/** Turns a minute apart unless a time is given. */
const t = (id: number, typed: boolean, replyLength: number, endedAt: number | null = id * MIN): TurnShape => ({ id, typed, replyLength, endedAt })

describe('pickReportTurn', () => {
  test('a one-line answer after the real report does not hide it', () => {
    expect(pickReportTurn([t(1, true, 40), t(2, true, 3200), t(3, false, 12)])).toBe(2)
  })

  test('only the round since the last typed prompt counts, longest first', () => {
    expect(pickReportTurn([t(1, true, 9000), t(2, true, 300), t(3, false, 200)])).toBe(2)
  })

  test('a longer reply from hours before does not stand in for the latest one', () => {
    const day = [t(1, true, 110, 0), t(2, false, 580, 60 * MIN), t(3, false, 478, 180 * MIN), t(4, false, 74, 181 * MIN), t(5, false, 288, 450 * MIN), t(6, false, 231, 600 * MIN)]
    expect(pickReportTurn(day)).toBe(6)
  })

  test('a one-liner hours after the report still does not hide it', () => {
    expect(pickReportTurn([t(1, true, 3200, 0), t(2, false, 12, 300 * MIN)])).toBe(1)
    expect(pickReportTurn([t(1, true, 3200, 0), t(2, false, 180, 300 * MIN)])).toBe(1)
  })

  test('a short notice after a report of a page does not hide it', () => {
    expect(pickReportTurn([t(1, true, 1000, 0), t(2, false, 110, 45 * MIN)])).toBe(1)
  })

  test('a round of only short replies ends on its last one', () => {
    expect(pickReportTurn([t(1, true, 30, 0), t(2, false, 9, 300 * MIN)])).toBe(1)
    expect(pickReportTurn([t(1, true, 30, 0), t(2, false, 25, 300 * MIN)])).toBe(2)
  })

  test('a tie goes to the later reply', () => {
    expect(pickReportTurn([t(1, true, 100), t(2, false, 100)])).toBe(2)
  })

  test('a round still at work falls back to the report of the round before', () => {
    expect(pickReportTurn([t(1, true, 500), t(2, false, 20), t(3, true, 0)])).toBe(1)
  })

  test('without typed prompts the last 8 turns are looked at', () => {
    const turns = [t(1, false, 9999), ...Array.from({ length: 8 }, (_, i) => t(i + 2, false, 10 + i))]
    expect(pickReportTurn(turns)).toBe(9)
  })

  test('no reply at all is null', () => {
    expect(pickReportTurn([])).toBeNull()
    expect(pickReportTurn([t(1, true, 0)])).toBeNull()
  })
})

describe('reportText', () => {
  test('the report among whole turns, not the one-liner after it', () => {
    const turns = [
      { id: 1, prompt: 'write it', reply: '## 結論 a long report ', replyLen: 20, endedAt: MIN },
      { id: 2, prompt: null, reply: 'ok', replyLen: 2, endedAt: 2 * MIN },
    ]
    expect(reportText(turns)).toBe('## 結論 a long report')
    expect(reportText([{ id: 1, prompt: 'p', reply: '   ', replyLen: 0, endedAt: MIN }])).toBeNull()
  })
})
