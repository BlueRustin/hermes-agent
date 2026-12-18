import { useStore } from '@nanostores/react'

import { ProfileGlyph } from '@/components/ui/profile-glyph'
import { Tip } from '@/components/ui/tooltip'
import { useI18n } from '@/i18n'
import { resolveProfileColor } from '@/lib/profile-color'
import { $profileColors, defaultAgentDisplayName, normalizeProfileKey } from '@/store/profile'

/** Owning-profile chip: the shared {@link ProfileGlyph}, resolved against the
 *  live profile colors and labelled with the full name. Identity, not status —
 *  session state dots keep their own semantics (#66003). */
import { useResolvedBotIdentity } from './bot-identity'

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
  const glyph = (
    <ProfileGlyph
      aria-label={label}
      className={className}
      color={resolveProfileColor(key, colors)}
      isDefault={key === 'default'}
      name={key}
      role="img"
    />
  )

  return (
    <Tip label={label}>
      {showName ? (
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-(--ui-stroke-tertiary) px-1.5 py-0.5 text-[0.625rem] font-medium leading-none text-(--ui-text-secondary)"
          data-profile-key={key}
          data-slot="profile-tag"
        >
          {glyph}
          <span className="max-w-18 truncate">{identity.title}</span>
        </span>
      ) : (
        glyph
      )}
    </Tip>
  )
}
