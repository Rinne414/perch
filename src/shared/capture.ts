import * as chrono from 'chrono-node'
import { dayKey } from './day'

export interface ParsedCapture {
  readonly title: string
  readonly dueAt: number | null
  readonly dueHasTime: boolean
  /** False when the line gave only a clock time ("下午3點"), so the day in `dueAt` is a guess. */
  readonly dueNamesDay: boolean
  /** The words that were read as a date, for showing "→ 9/30 15:00" while typing. */
  readonly matchedText: string | null
}

const HOUR = 3_600_000
const CJK = /[㐀-鿿]/
/** "10/2" on its own, not part of a longer number or a full date like 2026/10/2. */
const MONTH_DAY = /(?<![\d/])(1[0-2]|0?[1-9])\/(3[01]|[12]\d|0?[1-9])(?![\d/])/g
/** "3/4 英吋": a fraction before a unit of measure, not the fourth of March. */
const FRACTION =
  /(?<![\d/])(\d{1,2})\/(\d{1,2})(?=["″]|\s*(?:英?[吋寸]|英?磅(?!秤)|加侖|盎司|英里|哩|[大小茶湯]匙|杯(?![子墊具])|(?:inch(?:es)?|cups?|tsp|tbsp|lbs?|oz|gallons?|miles?)\b))/gi
/** Stands in for "/" where the parser must not see a date. */
const FRACTION_SLASH = '\u2044'
/**
 * What may follow a month: its end, middle or start, and "前". Not when it begins a longer word:
 * "3月中國行", "12月初稿", "12月底片沖洗".
 */
const MONTH_PART =
  /^(?:(底(?![片薪部層下特板盤線色稿價氣妝圖])|末|下旬)|(中旬|中(?![國午華文秋心部獎餐間途風東學油式階級正壢山英日西醫韓美港期古介央共元南北]))|(上旬|初(?![一二三四五六七八九十版稿步始期衷中高次級戀選審賽春夏秋冬學雪診試])))(?:以前|之前|前(?![端往後台]))?/
/** "明年" right before a month; the parser only knows a year in digits. */
const NAMED_YEAR = /(去年|今年|明年|後年)(?=\s*(?:\d{1,2}|[一二三四五六七八九十]{1,2})月)/g
const YEARS_AHEAD: Readonly<Record<string, number>> = { 去年: -1, 今年: 0, 明年: 1, 後年: 2 }
const PART_OF_DAY = /凌晨|清晨|早上|上午|中午|下午|傍晚|晚上/g

/**
 * The Chinese parser does not know "10/2", so in a line that mixes it with
 * Chinese ("10/2 下午5點") it reads only the time and lands on today.
 * Rewriting it as "10月2日" lets one parser see the whole date.
 */
const withChineseMonthDay = (line: string): string =>
  CJK.test(line) ? line.replace(MONTH_DAY, (_m, month: string, day: string) => `${Number(month)}月${Number(day)}日`) : line

/**
 * chrono's Chinese parser turns "週六下午" (a weekday plus a part of day, no
 * hour) into this afternoon. When the weekday it read does not match the date
 * it produced, the weekday alone decides the day.
 */
function correctedDate(result: chrono.ParsedResult, ref: Date, forwardDate: boolean): Date {
  const date = result.start.date()
  const weekday = result.start.get('weekday')
  if (!result.start.isCertain('weekday') || weekday === null || date.getDay() === weekday) return date
  const dayOnly = chrono.zh.hant.parse(result.text.replace(PART_OF_DAY, ''), ref, { forwardDate })[0]
  if (!dayOnly) return date
  const day = dayOnly.start.date()
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), date.getHours(), date.getMinutes())
}

interface Reading {
  /** The line the parser saw (month/day may have been rewritten). */
  readonly line: string
  /** Where the date words sit in that line. */
  readonly from: number
  readonly to: number
  readonly at: Date
  readonly hasTime: boolean
  readonly namesDay: boolean
}

/** The day "12月底", "3月中" or "10月初" means: this year's, or the next (last) one when it has passed (lies ahead). */
function monthPartDate(result: chrono.ParsedResult, part: RegExpExecArray, ref: Date, forwardDate: boolean): Date {
  const month = result.start.get('month') ?? 1
  const inYear = (year: number): Date => (part[1] ? new Date(year, month, 0, 12) : new Date(year, month - 1, part[2] ? 15 : 1, 12))
  if (result.start.isCertain('year')) return inYear(result.start.get('year') ?? ref.getFullYear())
  const own = inYear(ref.getFullYear())
  const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12)
  if (forwardDate) return own < today ? inYear(ref.getFullYear() + 1) : own
  return own > today ? inYear(ref.getFullYear() - 1) : own
}

/** What one match of the parser says; null for a bare month ("3月 的報表"), which names no day. */
function readingOf(line: string, result: chrono.ParsedResult, ref: Date, forwardDate: boolean): Reading | null {
  const { start, index, text } = result
  const isRelative = result.tags().has('result/relativeDate')
  const isMonthOnly = start.isCertain('month') && !start.isCertain('day') && !start.isCertain('weekday') && !isRelative
  if (isMonthOnly) {
    const end = index + text.trimEnd().length
    const part = MONTH_PART.exec(line.slice(end))
    if (!part) return null
    return { line, from: index, to: end + part[0].length, at: monthPartDate(result, part, ref, forwardDate), hasTime: false, namesDay: true }
  }
  const hasTime = start.isCertain('hour')
  const isClockOnly = hasTime && !start.isCertain('day') && !start.isCertain('weekday') && !/[後后]/.test(text)
  return { line, from: index, to: index + text.length, at: correctedDate(result, ref, forwardDate), hasTime, namesDay: !isClockOnly }
}

/** `forwardDate` reads "週五" as the coming Friday; without it chrono takes the nearest one. */
function readAt(text: string, ref: Date, forwardDate = true): Reading | null {
  const plain = text.replace(FRACTION, `$1${FRACTION_SLASH}$2`)
  const first = (line: string, results: readonly chrono.ParsedResult[]): Reading | null => {
    // Where the last bare month ended: "下午" straight after it ("3月下午茶") is not this afternoon.
    let monthEnd = -1
    for (const r of results) {
      const isAfterMonth = monthEnd >= 0 && line.slice(monthEnd, r.index).trim() === ''
      const reading = isAfterMonth ? null : readingOf(line, r, ref, forwardDate)
      if (reading) return reading
      monthEnd = r.index + r.text.length
    }
    return null
  }
  const chinese = withChineseMonthDay(plain).replace(NAMED_YEAR, (_m, word: string) => `${ref.getFullYear() + YEARS_AHEAD[word]}年`)
  return first(chinese, chrono.zh.hant.parse(chinese, ref, { forwardDate })) ?? first(plain, chrono.parse(plain, ref, { forwardDate }))
}

/**
 * Before `dayStartHour` the reference time is moved back, so "明天" typed at
 * 1 a.m. still means the day after the one the user is living in. That shift
 * must not push clock times ("今天下午3點", "30分鐘後") into the past, so a
 * reading that lands before now is taken again from the real clock.
 */
function read(text: string, now: number, dayStartHour: number): Reading | null {
  if (new Date(now).getHours() >= dayStartHour) return readAt(text, new Date(now))
  const shifted = readAt(text, new Date(now - dayStartHour * HOUR))
  if (!shifted) return null
  const passed = shifted.hasTime ? shifted.at.getTime() < now : dayKey(shifted.at.getTime(), dayStartHour) < dayKey(now, dayStartHour)
  return passed ? (readAt(text, new Date(now)) ?? shifted) : shifted
}

/**
 * Reads a date out of one line of text. Parsing is a bonus: when nothing
 * matches, the whole line is kept as the title and no date is set.
 */
export function parseCapture(text: string, now: number, dayStartHour: number): ParsedCapture {
  const trimmed = text.trim()
  const reading = read(trimmed, now, dayStartHour)
  if (!reading) return { title: trimmed, dueAt: null, dueHasTime: false, dueNamesDay: false, matchedText: null }

  const { line, from, to, at } = reading
  const title = (line.slice(0, from) + ' ' + line.slice(to))
    .replaceAll(FRACTION_SLASH, '/')
    .replace(/\s+/g, ' ')
    .trim()
  return {
    title: title || trimmed,
    dueAt: at.getTime(),
    dueHasTime: reading.hasTime,
    dueNamesDay: reading.namesDay,
    matchedText: line.slice(from, to).trim(),
  }
}

/**
 * Reads a moment that already happened ("昨天", "前天晚上", "9/27 下午3點"), for
 * recording something done earlier. Null when there is no date or it lies ahead;
 * a bare day that is today counts as now.
 */
export function parsePast(text: string, now: number, dayStartHour: number): number | null {
  const early = new Date(now).getHours() < dayStartHour
  const reading = readAt(text.trim(), new Date(early ? now - dayStartHour * HOUR : now), false)
  if (!reading) return null
  const at = reading.at.getTime()
  if (at <= now) return at
  const sameDay = dayKey(at, dayStartHour) === dayKey(now, dayStartHour)
  return !reading.hasTime && sameDay ? now : null
}
