/**
 * Replies and prompts go into a vault word for word, where Obsidian renders them and plugins may
 * run them. Before they do: a code fence left open is closed (else it swallows the rest of the
 * note); outside fences and inline code, images, embeds and HTML tags are escaped, so they read
 * the same but are not live; a fence's language outside a short list of plain programming and
 * config languages becomes `text` (a plugin can run `dataviewjs` and similar blocks).
 */

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/
/** An image, an embed or an HTML tag, with the backslashes in front of it. */
const LIVE = /(\\*)(?:!\[|<(?=[A-Za-z/!?]))/g

const PLAIN_LANGUAGES: ReadonlySet<string> = new Set([
  'text', 'txt', 'plain', 'plaintext', 'log', 'console', 'output',
  'bash', 'sh', 'shell', 'zsh', 'fish', 'powershell', 'ps1', 'pwsh', 'cmd', 'bat', 'batch',
  'python', 'py', 'javascript', 'js', 'mjs', 'cjs', 'typescript', 'ts', 'tsx', 'jsx',
  'json', 'jsonc', 'json5', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env', 'xml', 'csv', 'tsv',
  'html', 'css', 'scss', 'less', 'sql', 'graphql', 'proto',
  'go', 'rust', 'rs', 'java', 'kotlin', 'kt', 'c', 'h', 'cpp', 'c++', 'hpp', 'cs', 'csharp',
  'ruby', 'rb', 'php', 'swift', 'lua', 'r', 'dart', 'scala',
  'diff', 'patch', 'markdown', 'md', 'dockerfile', 'makefile', 'cmake', 'nginx', 'vue', 'svelte',
])

/** Opens a code block inside a quote or a list item, where the line is not read as a fence here. */
const TILDES = /~{3,}/g

/** Escapes images, embeds and HTML tags in text that is not code. An even run of backslashes escapes nothing. */
const escapeLive = (text: string): string =>
  text
    .replace(LIVE, (whole, slashes: string) => (slashes.length % 2 === 0 ? `${slashes}\\${whole.slice(slashes.length)}` : whole))
    .replace(TILDES, '\\$&')
    .replaceAll('%%', '\\%\\%')

const runAt = (line: string, from: number, char: string): number => {
  let end = from
  while (line[end] === char) end++
  return end - from
}

const DOLLAR = /(\\*)\$/g

/**
 * A formula could swallow the start of code further on, even in the next reply of the same note,
 * and free its end. So dollar signs are only dollar signs.
 */
const withoutMath = (text: string): string => text.replace(DOLLAR, (whole, slashes: string) => (slashes.length % 2 === 0 ? `${slashes}\\$` : whole))

/** Where the code span opened by `size` backticks closes (just past it), or -1. */
function spanEnd(line: string, from: number, size: number): number {
  for (let i = from; i < line.length; i++) {
    const run = runAt(line, i, '`')
    if (run === size) return i + run
    if (run > 0) i += run - 1
  }
  return -1
}

/** Templater runs `<% … %>` wherever it stands in a file, code blocks and front matter included, so the mark itself is broken up. */
export const breakTemplates = (text: string): string => text.replaceAll('<%', '< %')

/** Text from elsewhere on one line: a line break in a title could start a code block. */
const onOneLine = (text: string): string => (/[\r\n]/.test(text) ? text.split(/[\r\n]+/).map((part) => part.trim()).join(' ') : text)

/** Dataview runs inline code that starts with one of these. */
const INLINE_QUERY = /^\s*\$?=/

/** A pipe that ends a table cell, even inside inline code. */
const CELL_END = /(?<!\\)\|/

/** Inline code turned into plain text that reads the same. */
const asText = (span: string): string => escapeLive(span.replace(/[\\`$]/g, '\\$&'))

/**
 * One line made safe: escaped outside inline code. Backticks that close nothing on this line are
 * escaped too, since Markdown would pair them with one on the next line; so are those of a plugin query, and in a
 * table those of code with a pipe in it, which would be cut in two there.
 */
export function safeInline(text: string, inTable = false): string {
  const line = breakTemplates(onOneLine(text))
  const prose = (part: string): string => escapeLive(withoutMath(part))
  let out = ''
  let plain = 0
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\') {
      i++ // The next character is taken as written, a backtick included.
      continue
    }
    const size = runAt(line, i, '`')
    if (size === 0) continue
    const end = spanEnd(line, i + size, size)
    const code = end === -1 ? '' : line.slice(i + size, end - size)
    out += prose(line.slice(plain, i))
    if (end === -1) out += asText(line.slice(i, i + size))
    else out += INLINE_QUERY.test(code) || (inTable && CELL_END.test(code)) ? asText(line.slice(i, end)) : line.slice(i, end)
    plain = end === -1 ? i + size : end
    i = plain - 1
  }
  return out + prose(line.slice(plain))
}

function safeFenceInfo(info: string): string {
  const language = info.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
  return language === '' || PLAIN_LANGUAGES.has(language) ? info : 'text'
}

/** The row of dashes under a table's header; read loosely, since a miss would matter and a false hit only shows backticks. */
const TABLE_RULE = /^[\s>|:+*.\d-]*-[\s|:-]*$/

/** For each line, whether a table could be in its paragraph. */
function tableLines(lines: readonly string[]): boolean[] {
  const marks = lines.map((line) => TABLE_RULE.test(line))
  for (let i = 1; i < lines.length; i++) if (marks[i - 1] && !isBlank(lines[i])) marks[i] = true
  for (let i = lines.length - 2; i >= 0; i--) if (marks[i + 1] && !isBlank(lines[i])) marks[i] = true
  return marks
}

interface Fence {
  readonly indent: number
  readonly char: string
  readonly size: number
  readonly info: string
}

/** Markdown's own idea of a blank line: a no-break or full-width space is not one. */
const isBlank = (line: string): boolean => /^[ \t]*$/.test(line)

/** The fence a line opens. Backticks after the opening ones make it ordinary text, and a pipe perhaps a table's header. */
function fenceOf(line: string): Fence | null {
  const m = FENCE.exec(line)
  if (!m || m[3].includes('|') || (m[2][0] === '`' && m[3].includes('`'))) return null
  return { indent: m[1].length, char: m[2][0], size: m[2].length, info: m[3] }
}

/** Whether a line, without the fence's own indent, closes it. */
function closes(line: string, open: Fence): boolean {
  const fence = fenceOf(line)
  return fence !== null && fence.char === open.char && fence.size >= open.size && isBlank(fence.info)
}

const withoutIndent = (line: string, indent: number): string => line.replace(new RegExp(`^ {0,${indent}}`), '')

/**
 * A code block written anew: at the left edge, so no list item or quote can end it, and with a fence
 * longer than any inside it. Every reader then ends it in the same place, wherever Perch cut the reply.
 */
function codeBlock(open: Fence, body: readonly string[]): string[] {
  const runs = body.flatMap((line) => line.match(open.char === '`' ? /`{3,}/g : /~{3,}/g) ?? [])
  const fence = open.char.repeat(Math.max(open.size, ...runs.map((run) => run.length + 1)))
  return [`${fence}${safeFenceInfo(open.info)}`, ...body, fence]
}

/** A reply or prompt made safe to quote in a note; ordinary Markdown comes through unchanged. */
export function safeQuote(text: string): string {
  const lines = breakTemplates(text).replace(/\r\n?/g, '\n').split('\n')
  const inTable = tableLines(lines)
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const open = fenceOf(lines[i])
    if (!open) {
      out.push(safeInline(lines[i], inTable[i]))
      continue
    }
    const body: string[] = []
    for (i++; i < lines.length; i++) {
      // Further left than the fence: the list item it was in is over, and this line is not code.
      const isOutside = !isBlank(lines[i]) && !lines[i].startsWith(' '.repeat(open.indent))
      if (isOutside) i--
      const line = withoutIndent(lines[i], open.indent)
      if (isOutside || closes(line, open)) break
      body.push(line)
    }
    out.push(...codeBlock(open, body))
  }
  return out.join('\n')
}
