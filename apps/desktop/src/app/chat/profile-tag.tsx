import { useStore } from '@nanostores/react'

import { ProfileGlyph } from '@/components/ui/profile-glyph'
import { Tip } from '@/components/ui/tooltip'
import { useI18n } from '@/i18n'
import { mutedProfileColor, resolveProfileColor } from '@/lib/profile-color'
import { $profileColors, defaultAgentDisplayName, normalizeProfileKey } from '@/store/profile'

import { useResolvedBotIdentity } from './bot-identity'

/** Owning-profile chip: quiet inline dot + name when expanded, else compact glyph. */
export function ProfileTag({
  className,
  profile,
  showName = false
}: {
  className?: string
  profile: null | string | undefined
  showName?: boolean
}) {
  const { t } = useI18n()
  const colors = useStore($profileColors)
  const key = normalizeProfileKey(profile)
  const identity = useResolvedBotIdentity(profile)
  const label = t.sidebar.row.ownedByProfile(defaultAgentDisplayName(key))

  return (
    <Tip label={label}>
      {showName ? (
        <span
          className="inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-normal leading-none text-(--ui-text-quaternary)"
          data-profile-key={key}
          data-slot="profile-tag"
        >
          <span
            aria-label={label}
            className="size-1.5 shrink-0 rounded-full"
            role="img"
            style={{
              backgroundColor:
                key === 'default' ? identity.color || '#a1a1aa' : (mutedProfileColor(identity.color) ?? '#8a8a93')
            }}
          />
          <span className="max-w-18 truncate">{identity.title}</span>
        </span>
      ) : (
        <ProfileGlyph
          aria-label={label}
          className={className}
          color={mutedProfileColor(resolveProfileColor(key, colors))}
          isDefault={key === 'default'}
          name={key}
          role="img"
        />
      )}
    </Tip>
  )
}
