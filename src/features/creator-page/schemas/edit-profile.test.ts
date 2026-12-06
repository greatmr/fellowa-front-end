import { describe, expect, it } from 'vitest'

import type { CreatorProfile } from '@/features/creator-page/types/creator-page'

import {
  aboutChanges,
  aboutPayloadSchema,
  categoryChange,
  createEditProfileSchema,
  editProfileValues,
  isValidLink,
  normalizeLink,
  normalizePageName,
} from './edit-profile'

const form = createEditProfileSchema({
  pageNameLength: 'length',
  aboutTextLength: 'about',
  link: 'link',
})

const profile: CreatorProfile = {
  id: 4,
  alias: 'dana',
  pageName: 'Dana',
  avatarUrl: null,
  coverUrl: null,
  bio: 'Painter',
  aboutText: null,
  categoryId: 2,
  followerCount: 0,
  showPublicStats: true,
  links: [{ kind: 'telegram', url: 'https://t.me/dana' }],
  viewerFollows: null,
}
const baseline = editProfileValues(profile)

describe('page name (moved from settings, FQ-41; BE-USER-07)', () => {
  it.each([
    [' Dana ', 'Dana'],
    ['', null],
    ['   ', null],
    [null, null],
  ])('stores %j as %j, as the backend does', (input, stored) => {
    expect(normalizePageName(input)).toBe(stored)
  })

  it('takes 2 to 80 characters once trimmed, or empty to clear', () => {
    for (const ok of [
      '',
      '  ',
      'دا',
      ' ab ',
      'x'.repeat(80),
      '🎨'.repeat(80),
    ]) {
      expect(form.safeParse({ ...baseline, pageName: ok }).success).toBe(true)
    }
    for (const bad of ['a', ' a ', 'x'.repeat(81), '🎨'.repeat(81)]) {
      const result = form.safeParse({ ...baseline, pageName: bad })
      expect(result.error?.issues[0]?.message).toBe('length')
    }
  })
})

describe('links (BE-USER-10)', () => {
  it.each([
    ['', null],
    ['  ', null],
    ['t.me/dana', 'https://t.me/dana'],
    [' https://x.com/dana ', 'https://x.com/dana'],
    ['http://dana.example', 'http://dana.example'],
  ])('normalizes %j to %j', (input, output) => {
    expect(normalizeLink(input)).toBe(output)
  })

  it.each(['javascript://x.com', 'ftp://dana.example', 'https://localhost'])(
    'refuses %j',
    (link) => {
      expect(isValidLink(normalizeLink(link))).toBe(false)
    }
  )

  it('refuses a link the backend would not store before sending', () => {
    const result = form.safeParse({ ...baseline, websiteLink: 'not a link' })
    expect(result.error?.issues[0]?.message).toBe('link')
  })
})

describe('About text (BE-USER-10)', () => {
  it('takes up to 2000 characters', () => {
    expect(
      form.safeParse({ ...baseline, aboutText: 'x'.repeat(2000) }).success
    ).toBe(true)
    expect(
      form.safeParse({ ...baseline, aboutText: 'x'.repeat(2001) }).error
        ?.issues[0]?.message
    ).toBe('about')
  })
})

describe('aboutChanges: only what changed (FE-PAGE-07)', () => {
  it('sends nothing for an untouched form', () => {
    expect(aboutChanges(baseline, baseline)).toEqual({})
  })

  it('sends changed fields only; blank clears and removes', () => {
    expect(
      aboutChanges(
        {
          ...baseline,
          pageName: ' Dana ',
          bio: '  ',
          aboutText: 'Full story\n',
          telegramLink: '',
          websiteLink: 'dana.example',
          showPublicStats: false,
        },
        baseline
      )
    ).toEqual({
      bio: null,
      aboutText: 'Full story',
      telegramLink: null,
      websiteLink: 'https://dana.example',
      showPublicStats: false,
    })
  })

  it('passes what it builds through the action check', () => {
    const payload = aboutChanges(
      { ...baseline, pageName: '', youtubeLink: 'youtube.com/@dana' },
      baseline
    )
    expect(payload).toEqual({
      pageName: null,
      youtubeLink: 'https://youtube.com/@dana',
    })
    expect(aboutPayloadSchema.safeParse(payload).success).toBe(true)
  })

  it('makes the action refuse an empty, unknown or invalid payload', () => {
    expect(aboutPayloadSchema.safeParse({}).success).toBe(false)
    expect(aboutPayloadSchema.safeParse({ role: 'admin' }).success).toBe(false)
    expect(aboutPayloadSchema.safeParse({ pageName: 'a' }).success).toBe(false)
    expect(
      aboutPayloadSchema.safeParse({ showPublicStats: null }).success
    ).toBe(false)
    expect(
      aboutPayloadSchema.safeParse({ websiteLink: 'javascript:alert(1)' })
        .success
    ).toBe(false)
  })
})

describe('categoryChange', () => {
  it('sends a changed category, never a cleared or unchanged one', () => {
    expect(categoryChange(baseline, baseline)).toBeNull()
    expect(categoryChange({ ...baseline, categoryId: '' }, baseline)).toBeNull()
    expect(categoryChange({ ...baseline, categoryId: '3' }, baseline)).toBe(3)
  })
})
