import { useStore } from '@nanostores/react'

import { sessionTabScope } from '@/components/chat-agent-tab'
import { useChatHeaderIdentity } from '@/components/chat-header-identity-slot'
import { Tip } from '@/components/ui/tooltip'
import { mutedProfileColor, resolveProfileColor } from '@/lib/profile-color'
import { useStoreSelector } from '@/lib/use-session-slice'
import {
  $activeGatewayProfile,
  $newChatProfile,
  $profileColors,
  $profiles,
  defaultAgentDisplayName,
  normalizeProfileKey,
  profileLabel
} from '@/store/profile'
import {
  $sessionOwnerHintsVersion,
  $sessions,
  getSessionOwnerHints,
  sessionMatchesStoredId
} from '@/store/session'
import { $sessionDotStateById } from '@/store/session-dot-state'
import { $botChatScopes, $sessionTiles } from '@/store/session-states'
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

function parseScopeOwnerProfile(ownerKey: null | string | undefined): string | undefined {
  const raw = (ownerKey ?? '').trim()

  if (!raw) {
    return undefined
  }

  const idx = raw.lastIndexOf('::')

  return idx >= 0 ? raw.slice(idx + 2).trim() || undefined : raw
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
  const title =
    (meta?.title ?? '').trim() ||
    (match?.bot_title ?? '').trim() ||
    (match ? profileLabel(match) : defaultAgentDisplayName(key))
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
 * Authoritative owning bot for any session (`canonical bot chat`, `tile`,
 * `sidebar row`, or unsaved draft) using plugin identity, owner hints,
 * bot-chat scopes, and stored rows before falling back to window defaults.
 */
export function useResolvedSessionBotIdentity({
  fallbackProfile,
  profile,
  session,
  sessionId
}: {
  fallbackProfile?: null | string
  profile?: null | string
  session?: null | SessionInfo
  sessionId?: null | string
}): ResolvedBotIdentity {
  const profiles = useStore($profiles)
  const colors = useStore($profileColors)
  const draftProfile = useStore($newChatProfile)
  const activeGatewayProfile = useStore($activeGatewayProfile)
  const sessions = useStore($sessions)
  const tiles = useStore($sessionTiles)
  const botChatScopes = useStore($botChatScopes)
  useStore($sessionOwnerHintsVersion)
  const headerIdentity = useChatHeaderIdentity({ sessionId: sessionId || '', title: '' })

  let targetProfile: null | string | undefined

  if (sessionId) {
    const hints = getSessionOwnerHints(sessionId)
    const hintProfile = hints.length === 1 ? hints[0].profile : undefined
    const scope = sessionTabScope(sessionId, tiles, botChatScopes)
    const scopeProfile = parseScopeOwnerProfile(scope?.workspaceOwnerKey)
    const rowProfile = session?.profile ?? sessions.find(item => sessionMatchesStoredId(item, sessionId))?.profile

    targetProfile =
      headerIdentity?.profile ||
      hintProfile ||
      scopeProfile ||
      rowProfile ||
      fallbackProfile ||
      profile ||
      'default'
  } else {
    targetProfile = profile || fallbackProfile || draftProfile || activeGatewayProfile || 'default'
  }

  return resolveBotIdentity(targetProfile, profiles, colors)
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
      <circle
        cx="8"
        cy="8"
        fill={identity.isDefault ? identity.color || '#d4d4d8' : (mutedProfileColor(identity.color) ?? '#8a8a93')}
        r="6.5"
      />
    </svg>
  )
}

/** Single-dot tab indicator: shows bot color for quiet named-bot tabs, or live status dot otherwise. */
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
  const identity = useResolvedSessionBotIdentity({ fallbackProfile, session, sessionId: storedSessionId })
  const dotState = useStoreSelector($sessionDotStateById, states =>
    storedSessionId ? (states[storedSessionId] ?? 'idle') : 'draft'
  )

  if (profiles.length > 1 && !identity.isDefault && (dotState === 'idle' || dotState === 'draft')) {
    return (
      <span className="inline-flex shrink-0 items-center" data-slot="classic-tab-lead">
        <Tip label={identity.title}>
          <span
            aria-label={identity.title}
            className="size-1.5 shrink-0 rounded-full"
            data-slot="tab-agent-dot"
            style={{ backgroundColor: mutedProfileColor(identity.color) ?? '#8a8a93' }}
          />
        </Tip>
      </span>
    )
  }

  return (
    <span className="inline-flex shrink-0 items-center" data-slot="classic-tab-lead">
      <SessionStatusDot session={session} storedSessionId={storedSessionId ?? null} />
    </span>
  )
}
