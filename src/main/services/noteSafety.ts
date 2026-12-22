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

const runAt = (line: string, from: number, char: string): number => {
  let end = from
  while (line[end] === char) end++
  return end - from
}

/** Where the code span opened by `size` backticks closes (just past it), or -1. */
function spanEnd(line: string, from: number, size: number): number {
  for (let i = from; i < line.length; i++) {
    const run = runAt(line, i, '`')
    if (run === size) return i + run
    if (run > 0) i += run - 1
  }
  return -1
}

/** Dataview runs inline code that starts with one of these. */
const INLINE_QUERY = /^\s*\$?=/

/** A pipe that ends a table cell, even inside inline code. */
const CELL_END = /(?<!\\)\|/

/** Inline code turned into plain text that reads the same. */
const asText = (span: string): string => escapeLive(span.replace(/[\\`]/g, '\\$&'))

/**
 * One line made safe: escaped outside inline code. Backticks that close nothing on this line are
 * escaped too, since Markdown would pair them with one on the next line; so are those of a plugin query, and in a
 * table those of code with a pipe in it, which would be cut in two there.
 */
export function safeInline(line: string, inTable = false): string {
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
    out += escapeLive(line.slice(plain, i))
    if (end === -1) out += asText(line.slice(i, i + size))
    else out += INLINE_QUERY.test(code) || (inTable && CELL_END.test(code)) ? asText(line.slice(i, end)) : line.slice(i, end)
    plain = end === -1 ? i + size : end
    i = plain - 1
  }
  return out + escapeLive(line.slice(plain))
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
  for (let i = 1; i < lines.length; i++) if (marks[i - 1] && lines[i].trim()) marks[i] = true
  for (let i = lines.length - 2; i >= 0; i--) if (marks[i + 1] && lines[i].trim()) marks[i] = true
  return marks
}

interface Fence {
  readonly indent: string
  readonly char: string
  readonly size: number
}

/** The fence a line opens. Backticks after the opening ones make it ordinary text, and a pipe perhaps a table's header. */
function fenceOf(line: string): (Fence & { readonly info: string }) | null {
  const m = FENCE.exec(line)
  if (!m || m[3].includes('|') || (m[2][0] === '`' && m[3].includes('`'))) return null
  return { indent: m[1], char: m[2][0], size: m[2].length, info: m[3] }
}

/** A line further left than an indented fence ends the list item the fence may be in, and the fence with it. */
const leaves = (line: string, open: Fence): boolean => line.trim() !== '' && !line.startsWith(open.indent)

const closing = (f: Fence): string => f.indent + f.char.repeat(f.size)

/** A reply or prompt made safe to quote in a note; ordinary Markdown comes through unchanged. */
export function safeQuote(text: string): string {
  const out: string[] = []
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const inTable = tableLines(lines)
  let open: Fence | null = null
  lines.forEach((line, i) => {
    if (open && leaves(line, open)) {
      out.push(closing(open))
      open = null
    }
    const fence = fenceOf(line)
    if (open) {
      if (fence && fence.char === open.char && fence.size >= open.size && fence.info.trim() === '') open = null
      out.push(line)
    } else if (fence) {
      open = fence
      out.push(`${closing(fence)}${safeFenceInfo(fence.info)}`)
    } else {
      out.push(safeInline(line, inTable[i]))
    }
  })
  if (open) out.push(closing(open))
  return out.join('\n')
}
