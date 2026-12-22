import { describe, expect, test } from 'vitest'
import { parseCapture, parsePast } from './capture'

const at = (d: number, h: number, m = 0): number => new Date(2026, 8, d, h, m).getTime()
const TUE_EVENING = at(29, 18)

describe('parseCapture', () => {
  test('pulls a Chinese date and time out and keeps the rest as the title', () => {
    const r = parseCapture('明天下午3點交報告', TUE_EVENING, 4)

    expect(r.title).toBe('交報告')
    expect(r.dueAt).toBe(at(30, 15))
    expect(r.dueHasTime).toBe(true)
    expect(r.matchedText).toBe('明天下午3點')
  })

  test('a weekday without a time is a date-only due', () => {
    const r = parseCapture('週五 回信', TUE_EVENING, 4)

    expect(r.title).toBe('回信')
    expect(new Date(r.dueAt!).getDate()).toBe(2)
    expect(r.dueHasTime).toBe(false)
  })

  test('English works too', () => {
    const r = parseCapture('call Lena tomorrow 3pm', TUE_EVENING, 4)

    expect(r.title).toBe('call Lena')
    expect(r.dueAt).toBe(at(30, 15))
  })

  test('text with no date is kept whole', () => {
    expect(parseCapture('  買牛奶 ', TUE_EVENING, 4)).toEqual({
      title: '買牛奶',
      dueAt: null,
      dueHasTime: false,
      dueNamesDay: false,
      matchedText: null,
    })
  })

  test('a line that is only a date keeps the date words as its title', () => {
    expect(parseCapture('明天', TUE_EVENING, 4).title).toBe('明天')
  })

  test('"明天" typed after midnight but before the day start means the next waking day', () => {
    const oneAmWednesday = at(30, 1)

    const r = parseCapture('明天 看牙醫', oneAmWednesday, 4)

    expect(new Date(r.dueAt!).getDate()).toBe(30)
  })

  test('a numeric month/day next to Chinese words keeps its day and time', () => {
    const r = parseCapture('10/2 下午5點 交季報', TUE_EVENING, 4)

    expect(r.title).toBe('交季報')
    expect(r.dueAt).toBe(new Date(2026, 9, 2, 17).getTime())
    expect(r.dueHasTime).toBe(true)
  })

  test('a numeric date with a 24-hour time after a Chinese title', () => {
    const r = parseCapture('交季報 10/2 17:00', TUE_EVENING, 4)

    expect(r.title).toBe('交季報')
    expect(r.dueAt).toBe(new Date(2026, 9, 2, 17).getTime())
  })

  test('a weekday with only a part of day ("週六下午") lands on that weekday', () => {
    const afternoon = parseCapture('週六下午 大掃除', TUE_EVENING, 4)
    const evening = parseCapture('星期六晚上', TUE_EVENING, 4)

    expect(new Date(afternoon.dueAt!).getDate()).toBe(3)
    expect(afternoon.title).toBe('大掃除')
    expect(afternoon.dueHasTime).toBe(false)
    expect(new Date(evening.dueAt!).getDate()).toBe(3)
  })

  test('purely English numeric dates still go through the English parser', () => {
    expect(parseCapture('10/2 5pm', TUE_EVENING, 4).dueAt).toBe(new Date(2026, 9, 2, 17).getTime())
  })

  test('relative times typed after midnight count from the real clock', () => {
    const oneAm = at(30, 1)

    expect(parseCapture('30分鐘後 關火', oneAm, 4).dueAt).toBe(at(30, 1, 30))
    expect(parseCapture('in 30 minutes call', oneAm, 4).dueAt).toBe(at(30, 1, 30))
    expect(parseCapture('今天下午3點 開會', oneAm, 4).dueAt).toBe(at(30, 15))
  })

  test('a plain "今天" after midnight is still the day being lived', () => {
    expect(new Date(parseCapture('今天 繳費', at(30, 1), 4).dueAt!).getDate()).toBe(29)
  })
})

describe('a month without a day', () => {
  const DEC_22 = new Date(2026, 11, 22, 19, 20).getTime()
  const read = (text: string): [string, string | null] => {
    const r = parseCapture(text, DEC_22, 4)
    return [r.title, r.dueAt === null ? null : new Date(r.dueAt).toLocaleDateString('sv')]
  }

  test('月底, 月中 and 月初 are read as the end, the middle and the start', () => {
    expect(read('12月底 結帳')).toEqual(['結帳', '2026-12-31'])
    expect(read('12月底前 結帳')).toEqual(['結帳', '2026-12-31'])
    expect(read('十二月底結帳')).toEqual(['結帳', '2026-12-31'])
    expect(read('二月底 報稅')).toEqual(['報稅', '2027-02-28'])
    expect(read('3月中 體檢')).toEqual(['體檢', '2027-03-15'])
    expect(read('10月初 旅行')).toEqual(['旅行', '2027-10-01'])
    expect(read('2028年2月底 換約')).toEqual(['換約', '2028-02-29'])
    expect(read('12月初 回顧')).toEqual(['回顧', '2027-12-01'])
  })

  test('a bare month is not a date: the line stays whole', () => {
    expect(read('看 3月 的報表')).toEqual(['看 3月 的報表', null])
    expect(read('3月中國行程')).toEqual(['3月中國行程', null])
    expect(read('March 報表')).toEqual(['March 報表', null])
    expect(read('看 3月 的報表 明天交')).toEqual(['看 3月 的報表 交', '2026-12-23'])
  })

  test('a longer word that begins like 初, 中 or 底 is left alone', () => {
    const lines = ['5月初版發布', '12月初稿', '9月初步規劃', '12月底片沖洗', '3月底薪調整', '3月下午茶', '12月中午聚餐', '9月中秋烤肉']
    for (const line of lines) expect(read(line)).toEqual([line, null])
  })

  test('3月中 runs straight into the words after it', () => {
    expect(read('3月中交稿')).toEqual(['交稿', '2027-03-15'])
    expect(read('3月中要交稿')).toEqual(['要交稿', '2027-03-15'])
  })

  test('明年 and 今年 before the month decide the year', () => {
    expect(read('明年3月底交')).toEqual(['交', '2027-03-31'])
    expect(read('明年12月底 結帳')).toEqual(['結帳', '2027-12-31'])
    expect(read('明年12月25日 聚會')).toEqual(['聚會', '2027-12-25'])
    expect(read('今年12月底 結帳')).toEqual(['結帳', '2026-12-31'])
  })

  test('"in 2 months" still names a day', () => {
    expect(read('renew in 2 months')).toEqual(['renew', '2027-02-22'])
    expect(read('兩個月後 續約')).toEqual(['續約', '2027-02-22'])
  })
})

describe('a fraction is not a date', () => {
  const kept = (text: string): void => expect(parseCapture(text, TUE_EVENING, 4)).toMatchObject({ title: text, dueAt: null })

  test('before a unit of measure', () => {
    kept('買 3/4 英吋螺絲')
    kept('買 3/4吋水管')
    kept('麵粉 1/2 杯')
    kept('order 3/4 inch screws')
    kept('買 1/4" 螺絲')
  })

  test('the date in the same line is still read, and the fraction stays in the title', () => {
    const r = parseCapture('明天 買 3/4 英吋螺絲', TUE_EVENING, 4)
    expect(r.title).toBe('買 3/4 英吋螺絲')
    expect(r.dueAt).toBe(at(30, 12))
  })

  test('a date before an ordinary word is still a date', () => {
    expect(parseCapture('10/2 杯子到貨', TUE_EVENING, 4).title).toBe('杯子到貨')
    expect(parseCapture('10/2 交報告', TUE_EVENING, 4).title).toBe('交報告')
  })
})

describe('whether the line names the day', () => {
  const names = (text: string): boolean => parseCapture(text, TUE_EVENING, 4).dueNamesDay

  test('a clock time alone does not; a day or a stretch of time from now does', () => {
    expect(['下午3點 開會', '15:00 開會', '凌晨1點 打包', 'at 3pm call'].map(names)).toEqual([false, false, false, false])
    expect(['明天下午3點 開會', '今晚8點 開會', '10/5 繳費', '週五下午3點 開會', '30分鐘後 關火', 'in 30 minutes call'].map(names)).toEqual(Array(6).fill(true))
  })
})

describe('parsePast', () => {
  const WED_MORNING = at(30, 10)

  test('reads moments that already happened', () => {
    expect(new Date(parsePast('昨天', WED_MORNING, 4)!).getDate()).toBe(29)
    expect(parsePast('前天晚上', WED_MORNING, 4)).toBe(at(28, 22))
    expect(parsePast('9/27 下午3點', WED_MORNING, 4)).toBe(at(27, 15))
    expect(new Date(parsePast('上週五', WED_MORNING, 4)!).getDate()).toBe(25)
  })

  test('refuses the future and text without a date', () => {
    expect(parsePast('明天', WED_MORNING, 4)).toBeNull()
    expect(parsePast('今天晚上8點', WED_MORNING, 4)).toBeNull()
    expect(parsePast('隨便', WED_MORNING, 4)).toBeNull()
  })

  test('"今天" without a time means earlier today, not later', () => {
    expect(parsePast('今天', WED_MORNING, 4)).toBe(WED_MORNING)
  })

  test('"昨天" typed after midnight is the day before the one being lived', () => {
    expect(new Date(parsePast('昨天', at(30, 1), 4)!).getDate()).toBe(28)
  })
})
