import { describe, expect, test } from 'vitest'
import { resumeArgs, resumeCommand } from './agents'

const session = (agent: string, sessionId: string, cwd: string | null = 'L:\\code\\my app') => ({ agent, sessionId, cwd })

describe('resumeCommand', () => {
  test('goes to the project folder, then resumes with each agent’s own flag', () => {
    expect(resumeCommand(session('claude-code', '4f1c9a2e-0b7d-4c1e-9f7a-1234567890ab'))).toBe(
      "cd 'L:\\code\\my app'; claude --resume 4f1c9a2e-0b7d-4c1e-9f7a-1234567890ab",
    )
    expect(resumeCommand(session('codex', 'abc-123'))).toBe("cd 'L:\\code\\my app'; codex resume abc-123")
    expect(resumeCommand(session('opencode', 'ses_9Xk2'))).toBe("cd 'L:\\code\\my app'; opencode --session ses_9Xk2")
    expect(resumeCommand(session('grok-build', 'g-1'))).toBe("cd 'L:\\code\\my app'; grok --resume g-1")
  })

  test('without a folder it is only the resume part', () => {
    expect(resumeCommand(session('codex', 'abc', null))).toBe('codex resume abc')
  })

  test('refuses anything that could turn into a different command when pasted', () => {
    expect(resumeCommand(session('claude-code', 'x; rm -rf ~'))).toBeNull()
    expect(resumeCommand(session('claude-code', 'ok', "C:\\a'; calc; '"))).toBe('claude --resume ok')
    expect(resumeCommand(session('kiro', 'abc'))).toBeNull()
  })

  test.each(['\u2018', '\u2019', '\u201a', '\u201b', '\n'])('a folder with %j, which PowerShell also reads as a quote or an Enter, is left out', (mark) => {
    expect(resumeCommand(session('claude-code', 'ok', `C:\\a${mark}; calc; ${mark}`))).toBe('claude --resume ok')
  })
})

describe('resumeArgs', () => {
  test('the program and its arguments, ready for a terminal without a shell', () => {
    expect(resumeArgs({ agent: 'claude-code', sessionId: 'abc-1' })).toEqual(['claude', '--resume', 'abc-1'])
    expect(resumeArgs({ agent: 'codex', sessionId: 'abc' })).toEqual(['codex', 'resume', 'abc'])
  })

  test('an id that could read as an option, or an agent name from Object, gets nothing', () => {
    expect(resumeArgs({ agent: 'claude-code', sessionId: '--dangerously-skip-permissions' })).toBeNull()
    expect(resumeArgs({ agent: 'claude-code', sessionId: '.hidden' })).toBeNull()
    expect(resumeArgs({ agent: 'constructor', sessionId: 'abc' })).toBeNull()
    expect(resumeArgs({ agent: 'toString', sessionId: 'abc' })).toBeNull()
  })
})
