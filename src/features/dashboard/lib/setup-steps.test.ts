import { describe, expect, it } from 'vitest'

import {
  deriveSetupSteps,
  hasPublishedPost,
  publishBlockedBy,
} from '@/features/dashboard/lib/setup-steps'
import type {
  DashboardPost,
  SetupFacts,
} from '@/features/dashboard/types/dashboard'

const none: SetupFacts = {
  username: null,
  hasBasics: false,
  hasTier: false,
  hasPost: false,
  isPublished: false,
}

describe('deriveSetupSteps', () => {
  it('lists the six steps in the design order, all open for a new account', () => {
    expect(deriveSetupSteps(none, false)).toEqual([
      { id: 'basics', done: false },
      { id: 'goal', done: false },
      { id: 'firstPost', done: false },
      { id: 'plans', done: false },
      { id: 'publish', done: false },
      { id: 'promote', done: false },
    ])
  })

  it('marks each step from its own fact; a username alone is not a step', () => {
    const steps = deriveSetupSteps(
      { ...none, username: 'sara', hasBasics: true, hasTier: true },
      true
    )

    expect(steps.map((s) => s.done)).toEqual([
      true,
      true,
      false,
      true,
      false,
      false,
    ])
  })

  it('promotes only a published page with a published post', () => {
    const promote = (facts: Partial<SetupFacts>) =>
      deriveSetupSteps({ ...none, ...facts }, false).find(
        (s) => s.id === 'promote'
      )?.done
    expect(promote({ isPublished: true })).toBe(false)
    expect(promote({ hasPost: true })).toBe(false)
    expect(promote({ isPublished: true, hasPost: true })).toBe(true)
  })

  it('does not tick the post steps when the posts could not be read', () => {
    const steps = deriveSetupSteps(
      { ...none, hasPost: null, isPublished: true },
      false
    )
    expect(steps.find((s) => s.id === 'firstPost')?.done).toBe(false)
    expect(steps.find((s) => s.id === 'promote')?.done).toBe(false)
  })
})

describe('hasPublishedPost', () => {
  const post = (publishedAt: string | null): DashboardPost => ({
    id: 1,
    title: 'x',
    body: null,
    excerpt: null,
    publishedAt,
    createdAt: '2026-11-20T08:00:00.000Z',
    audience: 'public',
  })

  it('counts a published post, not a draft', () => {
    expect(hasPublishedPost({ ok: true, posts: [] })).toBe(false)
    expect(hasPublishedPost({ ok: true, posts: [post(null)] })).toBe(false)
    expect(
      hasPublishedPost({
        ok: true,
        posts: [post(null), post('2026-11-20T08:00:00.000Z')],
      })
    ).toBe(true)
  })

  it('is unknown when the read failed', () => {
    expect(hasPublishedPost({ ok: false })).toBeNull()
  })
})

describe('publishBlockedBy (CP-05)', () => {
  it('asks for a username first, then a tier', () => {
    expect(publishBlockedBy(none)).toBe('username')
    expect(publishBlockedBy({ ...none, username: 'sara' })).toBe('firstTier')
  })

  it('does not block with a username and a tier', () => {
    expect(
      publishBlockedBy({ ...none, username: 'sara', hasTier: true })
    ).toBeNull()
  })
})
