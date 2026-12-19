import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { registry } from '@/contrib/registry'
import { CHAT_HEADER_IDENTITY_AREA } from '@/lib/chat-header-identity'
import { createClientSessionState } from '@/lib/chat-runtime'
import {
  $activeGatewayProfile,
  $freshSessionRequestOptions,
  $newChatProfile,
  $profileColors,
  $profiles,
  newSessionInProfile
} from '@/store/profile'
import {
  $sessions,
  forgetSessionOwnerHintsForSession,
  setSessionOwnerHint
} from '@/store/session'
import {
  $botChatScopes,
  $sessionTiles,
  clearAllSessionStates,
  publishSessionState
} from '@/store/session-states'
import type { ProfileInfo, SessionInfo } from '@/types/hermes'

import { ClassicTabAgentLead } from './bot-identity'
import { ComposerAgentPill } from './composer/agent-pill'

const PROFILES: ProfileInfo[] = [
  {
    bot_title: 'Rustin',
    has_env: false,
    is_default: true,
    model: 'subq-savant-1.4',
    name: 'default',
    path: 'C:/hermes',
    provider: 'custom:subq',
    skill_count: 0
  },
  {
    bot_title: 'Researcher',
    has_env: false,
    is_default: false,
    model: 'subq-savant-1.4',
    name: 'hermes-researcher-agent',
    path: 'C:/hermes/profiles/hermes-researcher-agent',
    provider: 'custom:subq',
    skill_count: 0
  }
]

function makeSession(overrides: Partial<SessionInfo>): SessionInfo {
  return {
    id: 's-1',
    input_tokens: 0,
    last_active: 100,
    message_count: 2,
    model: 'subq-savant-1.4',
    output_tokens: 0,
    profile: 'default',
    source: 'desktop',
    started_at: 90,
    title: 'Test chat',
    tool_call_count: 0,
    ...overrides
  } as unknown as SessionInfo
}

describe('ComposerAgentPill & ClassicTabAgentLead', () => {
  const disposers: Array<() => void> = []

  beforeEach(() => {
    $profiles.set(PROFILES)
    $profileColors.set({ default: '#ffffff', 'hermes-researcher-agent': '#ec4899' })
    $activeGatewayProfile.set('default')
    $newChatProfile.set(null)
    $sessions.set([])
    $botChatScopes.set({})
    $sessionTiles.set([])
    clearAllSessionStates()
  })

  afterEach(() => {
    while (disposers.length) {
      disposers.pop()?.()
    }
    forgetSessionOwnerHintsForSession('canon-researcher')
    forgetSessionOwnerHintsForSession('rustin-chat')
    clearAllSessionStates()
    cleanup()
    vi.restoreAllMocks()
  })

  it('shows Researcher on a canonical bot chat even when default profile prop is passed', () => {
    const dispose = registry.register({
      area: CHAT_HEADER_IDENTITY_AREA,
      data: {
        resolve: ({ sessionId }: { sessionId: string }) =>
          sessionId === 'canon-researcher'
            ? { connectionId: 'local', profile: 'hermes-researcher-agent', title: 'Researcher' }
            : null
      },
      id: 'test-bot-header-identity'
    })
    disposers.push(dispose)
    $botChatScopes.set({
      'canon-researcher': {
        workspaceMode: 'bots',
        workspaceOwnerKey: 'local::hermes-researcher-agent',
        workspaceTabTitle: 'Researcher'
      }
    })

    render(<ComposerAgentPill profile="default" sessionId="canon-researcher" />)

    expect(screen.getByTestId('composer-agent-pill').textContent).toContain('Researcher')
  })

  it('resolves Researcher via session owner hint even without header contribution', () => {
    setSessionOwnerHint('canon-researcher', { connectionId: 'local', profile: 'hermes-researcher-agent' })

    render(<ComposerAgentPill profile="default" sessionId="canon-researcher" />)

    expect(screen.getByTestId('composer-agent-pill').textContent).toContain('Researcher')
  })

  it('keeps an opened Rustin session on Rustin even when new-chat or gateway profile is Researcher', () => {
    $newChatProfile.set('hermes-researcher-agent')
    $activeGatewayProfile.set('hermes-researcher-agent')
    $sessions.set([makeSession({ id: 'rustin-chat', profile: null as unknown as string })])

    render(<ComposerAgentPill sessionId="rustin-chat" />)

    expect(screen.getByTestId('composer-agent-pill').textContent).toContain('Rustin')
  })

  it('follows $newChatProfile on unsaved drafts', () => {
    $newChatProfile.set('hermes-researcher-agent')

    render(<ComposerAgentPill sessionId={null} />)

    expect(screen.getByTestId('composer-agent-pill').textContent).toContain('Researcher')
  })

  it('renders a single bot dot on quiet Researcher tabs and single status dot when working', () => {
    setSessionOwnerHint('canon-researcher', { connectionId: 'local', profile: 'hermes-researcher-agent' })
    clearAllSessionStates()

    const { container, rerender } = render(<ClassicTabAgentLead storedSessionId="canon-researcher" />)

    expect(container.querySelectorAll('[data-slot="tab-agent-dot"]')).toHaveLength(1)
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(0)

    publishSessionState('canon-researcher', { ...createClientSessionState('canon-researcher'), busy: true })
    rerender(<ClassicTabAgentLead storedSessionId="canon-researcher" />)

    expect(container.querySelectorAll('[data-slot="tab-agent-dot"]')).toHaveLength(0)
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
  })

  it('preserves fresh draft key when switching bot with preserveDraft', () => {
    newSessionInProfile('hermes-researcher-agent', { preserveDraft: true })

    expect($newChatProfile.get()).toBe('hermes-researcher-agent')
    expect($freshSessionRequestOptions.get().rotateFreshDraftKey).toBe(false)
  })
})
