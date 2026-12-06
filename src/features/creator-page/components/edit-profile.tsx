'use client'

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useMemo,
  useState,
} from 'react'

import { Button } from '@/components/ui/button'
import type {
  CreatorProfile,
  PageCategory,
} from '@/features/creator-page/types/creator-page'

import {
  EditProfileDialog,
  type EditProfileSection,
} from './edit-profile-dialog'

type EditProfileState = { open: (section: EditProfileSection) => void }

const EditProfileContext = createContext<EditProfileState | null>(null)

/**
 * The owner's one edit-profile dialog on `/me` (FE-PAGE-07; presentation
 * `CreatorProfileView` :171-365, 2132-2365 @ af4966f), shared by every
 * trigger on the page: each opens it on its own section. Each opening mounts
 * a fresh form from the page as the server last rendered it.
 */
export function EditProfileProvider({
  viewerId,
  profile,
  categories,
  children,
}: {
  viewerId: number
  profile: CreatorProfile
  /** The public categories for the picker; `[]` when they could not be read. */
  categories: PageCategory[]
  children: ReactNode
}) {
  const [section, setSection] = useState<EditProfileSection>('top')
  const [open, setOpen] = useState(false)
  // A counter, so each opening mounts a fresh form.
  const [opened, setOpened] = useState(0)
  const value = useMemo<EditProfileState>(
    () => ({
      open: (next) => {
        setSection(next)
        setOpened((count) => count + 1)
        setOpen(true)
      },
    }),
    []
  )

  return (
    <EditProfileContext value={value}>
      {children}
      {/* Mounted only while open: staged previews are released on close. */}
      {open ? (
        <EditProfileDialog
          key={opened}
          viewerId={viewerId}
          profile={profile}
          categories={categories}
          section={section}
          open={open}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </EditProfileContext>
  )
}

/**
 * A button that opens the edit-profile dialog on `section`. Renders nothing
 * outside {@link EditProfileProvider} (anyone's page but the owner's `/me`).
 */
export function EditProfileButton({
  section,
  ...props
}: Omit<ComponentProps<typeof Button>, 'onClick' | 'type' | 'asChild'> & {
  section: EditProfileSection
}) {
  const state = use(EditProfileContext)
  if (!state) return null
  return <Button {...props} type="button" onClick={() => state.open(section)} />
}
