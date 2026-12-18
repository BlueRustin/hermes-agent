import { useStore } from '@nanostores/react'

import { Tip } from '@/components/ui/tooltip'
import { resolveProfileColor } from '@/lib/profile-color'
import {
  $newChatProfile,
  $profileColors,
  $profiles,
  defaultAgentDisplayName,
  normalizeProfileKey,
  profileLabel
} from '@/store/profile'
import { $sessions } from '@/store/session'
import type { ProfileInfo, SessionInfo } from '@/types/hermes'

import { SessionStatusDot } from './session-status-dot'

export interface ResolvedBotIdentity {
  key: string
  isDefault: boolean
  title: string
  color: null | string
  shape: string
}

interface BotsUiMeta {
  title?: string
  color?: string
  shape?: string
}

/** Resolve a profile's display name, color, and Bloub shape from `$profiles` + `$profileColors`. */
export function resolveBotIdentity(
  profile: null | string | undefined,
  profiles: readonly ProfileInfo[],
  colors: Record<string, string>
): ResolvedBotIdentity {
  const key = normalizeProfileKey(profile)
  const isDefault = key === 'default'
  const match = profiles.find(item => normalizeProfileKey(item.name) === key)
  const rawMeta = (match as (ProfileInfo & { ui_meta?: Record<string, unknown> }) | undefined)?.ui_meta?.['hermes-bots']
  const meta = rawMeta && typeof rawMeta === 'object' ? (rawMeta as BotsUiMeta) : undefined
  const title = (meta?.title ?? '').trim() || (match ? profileLabel(match) : defaultAgentDisplayName(key))
  const color =
    (meta?.color ?? '').trim() ||
    resolveProfileColor(key, colors) ||
    (isDefault ? '#a1a1aa' : null)
  const shape = (meta?.shape ?? '').trim() || 'circle'

  return { key, isDefault, title, color, shape }
}

export function useResolvedBotIdentity(profile: null | string | undefined): ResolvedBotIdentity {
  const profiles = useStore($profiles)
  const colors = useStore($profileColors)

  return resolveBotIdentity(profile, profiles, colors)
}

/**
 * Tiny SVG mascot anchor carrying `data-bot-face` so the `bloub-bots` plugin
 * upgrades it into a live Bloub mascot while core still renders a crisp dot fallback.
 */
export function BotFaceSvg({
  identity,
  size = 14
}: {
  identity: ResolvedBotIdentity
  size?: number
}) {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      data-bot-face={identity.key}
      data-hb-math=""
      data-hb-shape={identity.shape}
      height={size}
      viewBox="0 0 16 16"
      width={size}
    >
      <circle cx="8" cy="8" fill={identity.color || '#d4d4d8'} r="6.5" />
    </svg>
  )
}

/** Tab leading indicator: preserves status dot and adds a compact bot color pip when multi-profile. */
export function ClassicTabAgentLead({
  fallbackProfile,
  session,
  storedSessionId
}: {
  fallbackProfile?: null | string
  session?: null | SessionInfo
  storedSessionId?: null | string
}) {
  const profiles = useStore($profiles)
  const colors = useStore($profileColors)
  const draftProfile = useStore($newChatProfile)
  const sessions = useStore($sessions)
  const storedProfile = storedSessionId ? sessions.find(item => item.id === storedSessionId)?.profile : undefined
  const targetProfile = storedSessionId
    ? session?.profile ?? storedProfile ?? fallbackProfile ?? 'default'
    : fallbackProfile ?? draftProfile ?? 'default'
  const identity = resolveBotIdentity(targetProfile, profiles, colors)

  return (
    <span className="inline-flex shrink-0 items-center gap-1" data-slot="classic-tab-lead">
      <SessionStatusDot session={session} storedSessionId={storedSessionId ?? null} />
      {profiles.length > 1 && !identity.isDefault && (
        <Tip label={identity.title}>
          <span
            aria-label={identity.title}
            className="size-1.5 shrink-0 rounded-full"
            data-slot="tab-agent-dot"
            style={{ backgroundColor: identity.color ?? '#a1a1aa' }}
          />
        </Tip>
      )}
    </span>
  )
}
