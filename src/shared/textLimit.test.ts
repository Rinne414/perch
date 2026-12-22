import { describe, expect, test } from 'vitest'
import { failureText, MAX_TEXT, TOO_LONG, tooLong } from './textLimit'

describe('text that is too long', () => {
  test('says how long it is and where long text can go; within the limit there is nothing to say', () => {
    expect(tooLong('字'.repeat(MAX_TEXT))).toBeNull()
    expect(tooLong('字'.repeat(MAX_TEXT + 345))).toBe('太長了：2345 字，最多 2000 字。長文可以放「暫存」')
  })

  test('a failure for that reason says so instead of asking to try again', () => {
    const remote = new Error(`Error invoking remote method 'x': Error: ${TOO_LONG}`)
    expect(failureText(remote, '再試一次看看')).toBe('太長了，最多 2000 字。長文可以放「暫存」')
    expect(failureText(new Error('disk'), '再試一次看看')).toBe('再試一次看看')
  })
})
