import { describe, expect, test } from 'vitest'
import { funnelsPort, offCommands, servesPort, takenBy } from '../../integrations/tailscale'
import { allowedHost } from './server'

describe('phone server hosts', () => {
  test('this computer and Tailscale names are let in', () => {
    for (const host of ['127.0.0.1:47817', 'localhost:47817', 'desktop-perch.tail3c9a.ts.net', 'DESKTOP-PERCH.tail3c9a.ts.net:443']) {
      expect(allowedHost(host)).toBe(true)
    }
  })

  test('any other name is refused, so a page cannot rebind its own domain onto 127.0.0.1', () => {
    for (const host of [undefined, '', 'evil.example', '127.0.0.1.evil.example', 'ts.net', 'x.ts.net.evil.example', 'a..ts.net', '192.168.1.20:47817']) {
      expect(allowedHost(host)).toBe(false)
    }
  })
})

describe('tailscale serve config', () => {
  const config = (proxy: string): unknown => ({
    TCP: { '443': { HTTPS: true } },
    Web: { 'desktop-perch.tail3c9a.ts.net:443': { Handlers: { '/': { Proxy: proxy } } } },
  })

  test('finds a forward to Perch on its port', () => {
    expect(servesPort(config('http://127.0.0.1:47817'), 47817)).toBe(true)
    expect(servesPort(config('http://localhost:47817/'), 47817)).toBe(true)
  })

  test('another port, another host or no config is not a forward to Perch', () => {
    expect(servesPort(config('http://127.0.0.1:3000'), 47817)).toBe(false)
    expect(servesPort(config('http://192.168.0.5:47817'), 47817)).toBe(false)
    expect(servesPort({}, 47817)).toBe(false)
    expect(servesPort(null, 47817)).toBe(false)
  })

  test('notices when Funnel puts Perch on the public internet', () => {
    const site = 'desktop-perch.tail3c9a.ts.net:443'
    const withFunnel = { ...(config('http://127.0.0.1:47817') as object), AllowFunnel: { [site]: true } }
    expect(funnelsPort(withFunnel, 47817)).toBe(true)
    expect(funnelsPort(config('http://127.0.0.1:47817'), 47817)).toBe(false)
    expect(funnelsPort({ ...(config('http://127.0.0.1:3000') as object), AllowFunnel: { [site]: true } }, 47817)).toBe(false)
  })
})

describe('turning the Tailscale forward on and off', () => {
  const NAME = 'desktop-perch.tail3c9a.ts.net'
  const PERCH = 'http://127.0.0.1:47817'

  test('off names only the paths that lead to Perch, so another service on 443 stays', () => {
    const config = {
      TCP: { '443': { HTTPS: true } },
      Web: { [`${NAME}:443`]: { Handlers: { '/': { Proxy: PERCH }, '/photos': { Proxy: 'http://127.0.0.1:3000' } } } },
    }
    expect(offCommands(config, 47817)).toEqual([['serve', '--https=443', '--set-path=/', 'off']])
  })

  test('off follows a forward to where it really is, and is nothing when there is none', () => {
    const config = {
      TCP: { '8080': { HTTP: true } },
      Web: { [`${NAME}:8080`]: { Handlers: { '/perch': { Proxy: PERCH } } } },
    }
    expect(offCommands(config, 47817)).toEqual([['serve', '--http=8080', '--set-path=/perch', 'off']])
    expect(offCommands(null, 47817)).toEqual([])
  })

  test('on is refused when 443 already leads somewhere else, which it would replace', () => {
    const web = (handlers: object): unknown => ({ TCP: { '443': { HTTPS: true } }, Web: { [`${NAME}:443`]: { Handlers: handlers } } })
    expect(takenBy(web({ '/': { Proxy: 'http://127.0.0.1:3000' } }), 47817)).toBe('http://127.0.0.1:3000')
    expect(takenBy(web({ '/': { Path: 'C:\\site' } }), 47817)).toBe('C:\\site')
    expect(takenBy({ TCP: { '443': { TCPForward: '127.0.0.1:22' } } }, 47817)).toBe('127.0.0.1:22')
    expect(takenBy(web({ '/': { Proxy: PERCH } }), 47817)).toBeNull()
    expect(takenBy(web({ '/photos': { Proxy: 'http://127.0.0.1:3000' } }), 47817)).toBeNull()
    expect(takenBy({}, 47817)).toBeNull()
  })
})
