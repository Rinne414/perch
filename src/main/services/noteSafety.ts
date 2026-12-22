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

/** Escapes images, embeds and HTML tags in text that is not code. An even run of backslashes escapes nothing. */
const escapeLive = (text: string): string =>
  text.replace(LIVE, (whole, slashes: string) => (slashes.length % 2 === 0 ? `${slashes}\\${whole.slice(slashes.length)}` : whole))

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

const escapeTicks = (ticks: string): string => ticks.replaceAll('`', '\\`')

/**
 * One line made safe: escaped outside inline code. Backticks that close nothing on this line are
 * escaped too, since Markdown would pair them with one on the next line; so are those of a plugin query.
 */
export function safeInline(line: string): string {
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
    const ticks = line.slice(i, i + size)
    if (end === -1) out += escapeTicks(ticks)
    else if (INLINE_QUERY.test(code)) out += escapeTicks(ticks) + escapeLive(escapeTicks(code)) + escapeTicks(ticks)
    else out += line.slice(i, end)
    plain = end === -1 ? i + size : end
    i = plain - 1
  }
  return out + escapeLive(line.slice(plain))
}

function safeFenceInfo(info: string): string {
  const language = info.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
  return language === '' || PLAIN_LANGUAGES.has(language) ? info : 'text'
}

/** A reply or prompt made safe to quote in a note; ordinary Markdown comes through unchanged. */
export function safeQuote(text: string): string {
  const out: string[] = []
  let open: { readonly char: string; readonly size: number } | null = null
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const fence = FENCE.exec(line)
    if (open) {
      if (fence && fence[2][0] === open.char && fence[2].length >= open.size && fence[3].trim() === '') open = null
      out.push(line)
    } else if (fence) {
      open = { char: fence[2][0], size: fence[2].length }
      out.push(`${fence[1]}${fence[2]}${safeFenceInfo(fence[3])}`)
    } else {
      out.push(safeInline(line))
    }
  }
  if (open) out.push(open.char.repeat(open.size))
  return out.join('\n')
}
