import { describe, expect, test } from 'vitest'
import { safeInline, safeQuote } from './noteSafety'

const BT = '```'

describe('safeQuote', () => {
  test('an ordinary reply with headings, lists, a table and a bash fence comes through unchanged', () => {
    const reply = [
      '## 結論',
      '做好了，**全部通過**，跑 `pnpm test`。',
      '',
      '- 第一點',
      '  - 細節',
      '1. 先做',
      '',
      '| 項目 | 秒 |',
      '|---|---|',
      '| 文生圖 | 78 |',
      '',
      `${BT}bash`,
      'pnpm test && pnpm run build',
      BT,
      '',
      'a < b，而且 5 > 3。',
    ].join('\n')

    expect(safeQuote(reply)).toBe(reply)
  })

  test('closes a fence left open, so it cannot swallow the rest of the note', () => {
    expect(safeQuote(`前面\n${BT}python\nprint(1)`)).toBe(`前面\n${BT}python\nprint(1)\n${BT}`)
    expect(safeQuote('~~~~\nx')).toBe('~~~~\nx\n~~~~')
  })

  test('only a fence of the same kind and at least as long closes one', () => {
    const text = `${'`'.repeat(4)}\n${BT}\nstill code\n~~~\n${'`'.repeat(4)}\nafter`
    expect(safeQuote(text)).toBe(text)
  })

  test('renames a fence language outside the allow-list to text; plain languages stay', () => {
    expect(safeQuote(`${BT}dataviewjs\ndv.list()\n${BT}`)).toBe(`${BT}text\ndv.list()\n${BT}`)
    expect(safeQuote(`${BT}DataView\nLIST\n${BT}`)).toBe(`${BT}text\nLIST\n${BT}`)
    expect(safeQuote(`~~~tasks\nnot done\n~~~`)).toBe(`~~~text\nnot done\n~~~`)
    expect(safeQuote(`${BT}python title="run.py"\nx\n${BT}`)).toBe(`${BT}python title="run.py"\nx\n${BT}`)
    expect(safeQuote(`${BT}\nno language\n${BT}`)).toBe(`${BT}\nno language\n${BT}`)
  })

  test('outside fences, images, embeds and HTML tags are escaped so they read the same but are not live', () => {
    expect(safeQuote('看 ![圖](C:/x.png) 和 ![[秘密筆記]]')).toBe('看 \\![圖](C:/x.png) 和 \\![[秘密筆記]]')
    expect(safeQuote('<img src=x onerror=alert(1)> 和 <div>x</div> 和 <!-- 藏起來 -->')).toBe(
      '\\<img src=x onerror=alert(1)> 和 \\<div>x\\</div> 和 \\<!-- 藏起來 -->',
    )
  })

  test('inside fences and inline code nothing is escaped, and an escape already there is left alone', () => {
    const fenced = `${BT}html\n<div>![x](y)</div>\n${BT}`
    expect(safeQuote(fenced)).toBe(fenced)
    expect(safeQuote('用 `<div>` 和 `![x](y)`')).toBe('用 `<div>` 和 `![x](y)`')
    expect(safeQuote('已經跳脫 \\![x] 和 \\<b>')).toBe('已經跳脫 \\![x] 和 \\<b>')
  })

  test('an unclosed backtick does not hide what follows it', () => {
    expect(safeQuote('a ` b ![x](y)')).toBe('a \\` b \\![x](y)')
  })

  test('Windows line ends are read as line ends', () => {
    expect(safeQuote(`${BT}dataviewjs\r\nx\r\n${BT}`)).toBe(`${BT}text\nx\n${BT}`)
  })
})

describe('safeInline', () => {
  test('makes one line safe without treating it as a fence', () => {
    expect(safeInline(`${BT}dataviewjs ![[x]] <b>`)).toBe('\\`\\`\\`dataviewjs \\![[x]] \\<b>')
  })
})

describe('marks that only look escaped or quoted', () => {
  test('an even number of backslashes escapes nothing, so the tag still gets one', () => {
    expect(safeInline('a \\\\<img src=x>')).toBe('a \\\\\\<img src=x>')
    expect(safeInline('a \\<img src=x>')).toBe('a \\<img src=x>')
  })

  test('an escaped backtick opens no code, so what follows it is escaped', () => {
    expect(safeInline('\\` <img src=x> `')).toBe('\\` \\<img src=x> \\`')
  })

  test('a code span closes only at as many backticks as opened it', () => {
    expect(safeInline('``a ` <b>`` <b>')).toBe('``a ` <b>`` \\<b>')
    expect(safeInline('`` <b> `')).toBe('\\`\\` \\<b> \\`')
  })
})

describe('code spans that would not stay code', () => {
  test('an unclosed backtick cannot pair with one on the next line and free what follows', () => {
    expect(safeQuote('a ` b\n` <img src=x> `')).toBe('a \\` b\n` <img src=x> `')
  })

  test('an inline plugin query is shown as text, not run', () => {
    expect(safeInline('see `$= dv.pages()` and ` = this.file`')).toBe('see \\`\\$= dv.pages()\\` and \\` = this.file\\`')
    expect(safeInline('``= "<img src=x>"``')).toBe('\\`\\`= "\\<img src=x>"\\`\\`')
    expect(safeInline('run `a = 1`')).toBe('run `a = 1`')
  })
})

describe('text that two parsers could read differently', () => {
  test('a backslash inside a query span cannot free the backtick after it', () => {
    expect(safeInline('x ``= \\`$= evil() //` ``')).toBe('x \\`\\`= \\\\\\`\\$= evil() //\\` \\`\\`')
  })

  test('in a table a cell ends at the pipe, inside code too, so such a span is text', () => {
    const table = '| a | b |\n|---|---|\n'
    expect(safeQuote(`${table}| \`a | \`= x\` |`)).toBe(`${table}| \\\`a | \\\`= x\\\` |`)
    expect(safeQuote(`${table}| \`a \\| b\` | \`c\` |`)).toBe(`${table}| \`a \\| b\` | \`c\` |`)
    expect(safeQuote('run `ls | wc`')).toBe('run `ls | wc`')
  })

  test('a fence in a list item ends with the item, so the line after it is not code', () => {
    expect(safeQuote(`- x\n  ${BT}\n  code\n<img src=x>`)).toBe(`- x\n${BT}\ncode\n${BT}\n\\<img src=x>`)
  })

  test('backticks after the opening ones make it no fence', () => {
    expect(safeQuote(`${BT}js \`\n<img src=x>`)).toBe('\\`\\`\\`js \\`\n\\<img src=x>')
  })

  test('a tilde fence inside a quote or list is text, so its language cannot run', () => {
    expect(safeQuote('> ~~~dataviewjs')).toBe('> \\~~~dataviewjs')
    expect(safeQuote('- ~~~dataviewjs')).toBe('- \\~~~dataviewjs')
    expect(safeQuote('~~old~~')).toBe('~~old~~')
  })

  test('an opening line with a pipe can be a table header, so it is no fence', () => {
    expect(safeQuote('~~~js | b\n---|---\n![x](y)')).toBe('\\~~~js | b\n---|---\n\\![x](y)')
  })

  test('a closing line the reader may see earlier than Perch does frees nothing', () => {
    expect(safeQuote(`- x\n  ${BT}\n     ${BT}\n  <img src=x>\n  ${BT}`)).toBe(`- x\n${BT}\n${BT}\n  \\<img src=x>\n${BT}\n${BT}`)
  })

  test.each(['\u00a0', '\u3000'])('a line of only %j is not blank to Markdown, in a fence or a table', (space) => {
    expect(safeQuote(`${BT}\n${BT}${space}\n<img src=x>\n${BT}`)).toBe(`${BT}\`\n${BT}${space}\n<img src=x>\n${BT}\``)
    expect(safeQuote(`| a | b |\n|---|---|\n${space}\n| \`a | \`= x\` |`)).toContain('\\`= x\\`')
  })

  test('math marks are text, since a formula could swallow the start of code, even in the next reply', () => {
    expect(safeQuote(`$$\n${BT}\n$$\n${BT}`)).toBe(`\\$\\$\n${BT}\n$$\n${BT}`)
    expect(safeQuote('$$\nx^2\n$$')).toBe('\\$\\$\nx^2\n\\$\\$')
    expect(safeInline('costs $5')).toBe('costs \\$5')
    expect(safeInline('$a `x$ <img src=x>`')).toBe('\\$a `x$ <img src=x>`')
    expect(safeQuote('%% hidden %%')).toBe('\\%\\% hidden \\%\\%')
  })
})

describe('what other plugins and line breaks would let through', () => {
  test('a title with line breaks stays one line, so no code block can start in it', () => {
    expect(safeInline('a\n```dataviewjs\r\nx()\n```')).toBe('a ```dataviewjs x() ```')
    expect(safeInline('a `x\n<img src=x>` b')).toBe('a `x <img src=x>` b')
  })

  test('a Templater command is broken up in text, inline code and code blocks', () => {
    expect(safeInline('<% a %> `<%* b %>`')).toBe('< % a %> `< %* b %>`')
    expect(safeQuote(`${BT}js\n<%* c %>\n${BT}`)).toBe(`${BT}js\n< %* c %>\n${BT}`)
    expect(safeQuote('<%% d')).not.toContain('<%')
  })
})
