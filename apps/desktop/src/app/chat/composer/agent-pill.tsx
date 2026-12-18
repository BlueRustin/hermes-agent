import { useStore } from '@nanostores/react'
import { useState } from 'react'
import { useInRouterContext, useNavigate } from 'react-router'

import { agentPageHref } from '@/app/agent-settings/landing'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tip } from '@/components/ui/tooltip'
import { Check, ChevronDown, Settings } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { $activeConnectionId } from '@/store/connections'
import {
  $activeGatewayProfile,
  $newChatProfile,
  $profileColors,
  $profiles,
  newSessionInProfile,
  normalizeProfileKey
} from '@/store/profile'
import { $sessions } from '@/store/session'

import { BotFaceSvg, resolveBotIdentity } from '../bot-identity'

export interface ComposerAgentPillProps {
  disabled?: boolean
  profile?: null | string
  sessionId?: null | string
}

function AgentSettingsMenuItem({
  connectionId,
  profile,
  title
}: {
  connectionId: string
  profile: string
  title: string
}) {
  const navigate = useNavigate()

  return (
    <DropdownMenuItem
      onSelect={() => {
        void navigate(agentPageHref({ connectionId, profile }))
      }}
    >
      <Settings className="size-3.5 opacity-70" />
      <span>{title} settings</span>
    </DropdownMenuItem>
  )
}

/**
 * In-composer bot identity pill + 1-click switcher when multiple bots exist.
 * Replaces transcript-overlapping floating pills and lets `Ctrl+N` drafts pick a bot inline.
 */
export function ComposerAgentPill({ disabled = false, profile, sessionId }: ComposerAgentPillProps) {
  const inRouter = useInRouterContext()
  const profiles = useStore($profiles)
  const colors = useStore($profileColors)
  const draftProfile = useStore($newChatProfile)
  const activeGatewayProfile = useStore($activeGatewayProfile)
  const sessions = useStore($sessions)
  const connectionId = useStore($activeConnectionId)
  const [open, setOpen] = useState(false)

  if (profiles.length <= 1) {
    return null
  }

  const storedProfile = sessionId ? sessions.find(item => item.id === sessionId)?.profile : undefined
  const effectiveProfile = sessionId
    ? profile || storedProfile || 'default'
    : profile || draftProfile || activeGatewayProfile || 'default'
  const active = resolveBotIdentity(effectiveProfile, profiles, colors)
  const isDraft = !sessionId

  return (
    <DropdownMenu onOpenChange={setOpen} open={open}>
      <Tip label={isDraft ? `New chat with ${active.title}` : `Chatting with ${active.title}`} side="top">
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={isDraft ? `Agent · ${active.title}` : `Bot · ${active.title}`}
            className={cn(
              'h-6.5 shrink-0 gap-1.5 rounded-md border-0 bg-transparent px-1.5 text-xs font-medium text-(--ui-text-secondary) hover:bg-(--ui-control-hover-background) hover:text-foreground'
            )}
            data-slot="composer-agent-pill"
            data-testid="composer-agent-pill"
            disabled={disabled}
            type="button"
            variant="ghost"
          >
            <BotFaceSvg identity={active} size={16} />
            <span className="max-w-28 truncate">{active.title}</span>
            <ChevronDown className="size-2.5 shrink-0 opacity-45" />
          </Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" side="top">
        <DropdownMenuLabel className="text-xs text-(--ui-text-tertiary)">
          {isDraft ? 'Start this chat with' : 'New chat with bot'}
        </DropdownMenuLabel>
        {profiles.map(item => {
          const id = resolveBotIdentity(item.name, profiles, colors)
          const selected = id.key === active.key

          return (
            <DropdownMenuItem
              key={normalizeProfileKey(item.name)}
              onSelect={() => {
                if (isDraft && selected) {
                  return
                }
                newSessionInProfile(id.key)
              }}
            >
              <BotFaceSvg identity={id} size={15} />
              <span className="min-w-0 flex-1 truncate">{id.title}</span>
              {selected && <Check className="ml-2 size-3.5 opacity-70" />}
            </DropdownMenuItem>
          )
        })}
        {!isDraft && inRouter && connectionId && (
          <>
            <DropdownMenuSeparator />
            <AgentSettingsMenuItem connectionId={connectionId} profile={active.key} title={active.title} />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
