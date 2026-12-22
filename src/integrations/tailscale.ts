import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { TailscaleState } from '@shared/phone'

const TIMEOUT_MS = 10_000

/** The Windows installer's CLI by full path; elsewhere the one on PATH. Null when not installed. */
export function findTailscale(): string | null {
  if (process.platform !== 'win32') return 'tailscale'
  const exe = join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Tailscale', 'tailscale.exe')
  return existsSync(exe) ? exe : null
}

interface Run {
  readonly ok: boolean
  /** What it printed: the JSON, when asked for it. */
  readonly stdout: string
  /** Everything it said, warnings included, for showing to the person. */
  readonly out: string
}

function run(exe: string, args: readonly string[]): Promise<Run> {
  return new Promise((resolve) => {
    execFile(exe, [...args], { timeout: TIMEOUT_MS, windowsHide: true }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout), out: `${String(stdout)}${String(stderr)}`.trim() })
    })
  })
}

const BACKEND_LABEL: Readonly<Record<string, string>> = {
  NeedsLogin: '還沒登入：點系統匣的 Tailscale 圖示登入',
  NeedsMachineAuth: '等 Tailscale 後台核准這台電腦',
  Stopped: 'Tailscale 關著：從系統匣打開它',
  Starting: 'Tailscale 正在連線…',
}

interface Handler {
  readonly Proxy?: unknown
  readonly Path?: unknown
  readonly Text?: unknown
}

interface ServeConfig {
  readonly TCP?: Record<string, { readonly HTTP?: boolean; readonly HTTPS?: boolean; readonly TCPForward?: unknown }>
  readonly Web?: Record<string, { readonly Handlers?: Record<string, Handler> }>
  readonly AllowFunnel?: Record<string, boolean>
}

/** The port Perch's forward is put on, which leaves the phone's address without a port. */
const HTTPS_PORT = '443'
const portOf = (site: string): string => site.slice(site.lastIndexOf(':') + 1)

function leadsToPerch(handler: Handler | undefined, port: number): boolean {
  return typeof handler?.Proxy === 'string' && new RegExp(`^(https?://)?(127\\.0\\.0\\.1|localhost):${port}/?$`).test(handler.Proxy)
}

/** Every site (`<name>:443`) and path of a serve config that forwards to Perch's port. */
function perchForwards(config: unknown, port: number): { readonly site: string; readonly path: string }[] {
  return Object.entries((config as ServeConfig | null)?.Web ?? {}).flatMap(([site, web]) =>
    Object.entries(web?.Handlers ?? {})
      .filter(([, handler]) => leadsToPerch(handler, port))
      .map(([path]) => ({ site, path })),
  )
}

/** The commands that stop only what leads to Perch; other services on the same port keep theirs. */
export function offCommands(config: unknown, port: number): string[][] {
  const tcp = (config as ServeConfig | null)?.TCP
  return perchForwards(config, port).map(({ site, path }) => {
    const at = portOf(site)
    return ['serve', `--${tcp?.[at]?.HTTP ? 'http' : 'https'}=${at}`, `--set-path=${path}`, 'off']
  })
}

/** What already answers where Perch's forward would go, and would be replaced by it; null when it is free. */
export function takenBy(config: unknown, port: number): string | null {
  const { TCP, Web } = (config as ServeConfig | null) ?? {}
  const raw = TCP?.[HTTPS_PORT]?.TCPForward
  if (typeof raw === 'string' && raw) return raw
  for (const [site, web] of Object.entries(Web ?? {})) {
    const root = web?.Handlers?.['/']
    if (portOf(site) !== HTTPS_PORT || !root || leadsToPerch(root, port)) continue
    return String(root.Proxy ?? root.Path ?? root.Text ?? '別的服務')
  }
  return null
}

/**
 * Whether the serve config (`tailscale serve status --json`) forwards HTTPS to Perch's port:
 * `{ "Web": { "<name>:443": { "Handlers": { "/": { "Proxy": "http://127.0.0.1:47817" } } } } }`.
 */
export const servesPort = (config: unknown, port: number): boolean => perchForwards(config, port).length > 0

/** Whether Funnel puts Perch's site on the public internet (`"AllowFunnel": { "<name>:443": true }`). */
export function funnelsPort(config: unknown, port: number): boolean {
  const funnel = (config as ServeConfig | null)?.AllowFunnel ?? {}
  return perchForwards(config, port).some(({ site }) => funnel[site] === true)
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/** What 設定 → 手機 says about Tailscale on this computer. */
export async function tailscaleState(port: number): Promise<TailscaleState> {
  const exe = findTailscale()
  if (!exe) return { kind: 'missing' }
  const status = await run(exe, ['status', '--json'])
  const json = parse(status.stdout) as { BackendState?: string; Self?: { DNSName?: string } } | null
  if (!json?.BackendState) return { kind: 'stopped', detail: 'Tailscale 沒有在執行：從開始選單打開它' }
  if (json.BackendState !== 'Running') {
    return { kind: 'stopped', detail: BACKEND_LABEL[json.BackendState] ?? `Tailscale 狀態：${json.BackendState}` }
  }
  const dnsName = (json.Self?.DNSName ?? '').replace(/\.$/, '')
  if (!dnsName) return { kind: 'stopped', detail: '這台電腦還沒有名字：請在 Tailscale 後台打開 MagicDNS' }
  const config = parse((await run(exe, ['serve', 'status', '--json'])).stdout)
  return { kind: 'running', dnsName, serving: servesPort(config, port), funnel: funnelsPort(config, port) }
}

/**
 * Forwards https://<this computer>.<tailnet>.ts.net to Perch on 127.0.0.1:<port>, or stops it.
 * Returns null on success, else what Tailscale said (for example the link to turn on HTTPS).
 */
export async function setTailscaleServe(port: number, on: boolean): Promise<string | null> {
  const exe = findTailscale()
  if (!exe) return '找不到 Tailscale'
  const status = await run(exe, ['serve', 'status', '--json'])
  const config = parse(status.stdout)
  // Without knowing what is there, changing it could cut off someone else's service.
  if (!status.ok || config === null) return status.out || '讀不到 Tailscale 目前的轉送設定'
  const other = on ? takenBy(config, port) : null
  if (other) return `Tailscale 的 443 已經轉給 ${other}，打開會把它換掉，所以沒有動。先關掉那個轉送再試`
  const commands = on ? [['serve', '--bg', '--yes', String(port)]] : offCommands(config, port)
  for (const args of commands) {
    const result = await run(exe, args)
    if (!result.ok) return result.out || 'Tailscale 沒有接受這個設定'
  }
  return null
}
