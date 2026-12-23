import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as I18nNavigation from '@/i18n/navigation'

// The follow action is tested in follow-button.test.tsx and actions.test.ts;
// the post-list action's HTTP boundary in actions.test.ts. The real hook and
// QueryClient run here; only the server action is replaced.
const actions = vi.hoisted(() => ({
  setFollowingAction: vi.fn(),
  listCreatorPostsAction: vi.fn(),
  listCreatorCollectionPostsAction: vi.fn(),
  listOwnPagePostsAction: vi.fn(),
  listOwnPageCollectionPostsAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/actions', () => actions)
// The owner's goal on /me (FE-PAGE-05): its HTTP boundary is tested in
// goal-actions.test.ts.
const goalActions = vi.hoisted(() => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/goal-actions', () => goalActions)
// The edit-profile dialog's writes (FE-PAGE-07): their HTTP boundary is
// tested in profile-actions.test.ts.
const profileActions = vi.hoisted(() => ({
  updateOwnAboutAction: vi.fn(),
  updateOwnCategoryAction: vi.fn(),
  listOwnImagesAction: vi.fn(),
  uploadOwnImageAction: vi.fn(),
  setOwnCurrentImageAction: vi.fn(),
  deleteOwnImageAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/profile-actions', () => profileActions)
// The dashboard's shared publish action (FE-STUDIO-03), used by the owner's
// preview bar; its HTTP boundary is tested with the dashboard.
const publish = vi.hoisted(() => ({
  publishPageAction: vi.fn(),
  refresh: vi.fn(),
}))
vi.mock('@/features/dashboard/server/actions', () => ({
  publishPageAction: publish.publishPageAction,
}))
vi.mock('@/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof I18nNavigation>()),
  useRouter: () => ({ refresh: publish.refresh }),
}))
// A post's share link is built from the public origin (FE-PAGE-08).
vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.fellowa.test/api')
vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://fellowa.test')

import type { CreatorPageViewer } from '@/features/creator-page/server/load-creator-page'
import type {
  CreatorCollection,
  CreatorGoal,
  CreatorPostPage,
  CreatorProfile,
  CreatorTier,
} from '@/features/creator-page/types/creator-page'
import { renderWithIntl } from '../../../../test/render'
import {
  parseCreatorCollections,
  parseCreatorPostPage,
} from '../schemas/creator-page'
import {
  FREE_BODY,
  GOLD_TIER,
  OPEN_PART,
  PREVIEW,
  SILVER_TIER,
  ok,
  rawCollection,
  rawFull,
  rawPartial,
  rawPostPage,
  rawTeaser,
} from '../test/fixtures'
import { creatorPageTab } from '../lib/tabs'
import { CreatorPageView } from './creator-page-view'

const profile: CreatorProfile = {
  id: 4,
  alias: 'dana',
  pageName: null,
  avatarUrl: null,
  coverUrl: null,
  bio: 'Painter of small things',
  aboutText: null,
  categoryId: 2,
  followerCount: 1200,
  showPublicStats: true,
  links: [{ kind: 'instagram', url: 'https://instagram.com/dana' }],
  viewerFollows: null,
}
const tiers: CreatorTier[] = [
  {
    id: 7,
    title: 'Supporter',
    description: 'Monthly support',
    priceToman: 50000,
    coverUrl: 'https://cdn.test/tier.png',
    highlighted: false,
    benefits: [{ id: 2, title: 'Early posts' }],
  },
]

/** A page of the list, through the real parser, from backend-shaped items. */
const postPage = (
  items: unknown[],
  page?: { total?: number; next?: number | null }
): CreatorPostPage => parseCreatorPostPage(ok(rawPostPage(items, page)), 4)

const PAGE_URL = 'https://fellowa.test/dana'
const PAGE_ADDRESS = 'fellowa.test/dana'

type Overrides = {
  profile?: Partial<CreatorProfile>
  tiers?: CreatorTier[] | null
  posts?: CreatorPostPage | null
  collections?: CreatorCollection[] | null
  categoryTitle?: string | null
  pageUrl?: string | null
  pageAddress?: string | null
  goal?: CreatorGoal | null
  ownGoal?: { goal: CreatorGoal | null } | null
  initialTab?: 'posts' | 'collections' | 'tiers' | 'about'
  ownPage?: { isPublished: boolean }
  categories?: { id: number; title: string }[]
}

function view(viewer: CreatorPageViewer, overrides: Overrides = {}) {
  return (
    <CreatorPageView
      profile={{ ...profile, ...overrides.profile }}
      tiers={overrides.tiers === undefined ? tiers : overrides.tiers}
      posts={
        overrides.posts === undefined ? postPage([rawFull()]) : overrides.posts
      }
      collections={overrides.collections ?? null}
      categoryTitle={
        overrides.categoryTitle === undefined
          ? 'Music'
          : overrides.categoryTitle
      }
      goal={overrides.goal ?? null}
      ownGoal={overrides.ownGoal}
      viewer={viewer}
      pageUrl={overrides.pageUrl === undefined ? PAGE_URL : overrides.pageUrl}
      pageAddress={
        overrides.pageAddress === undefined
          ? PAGE_ADDRESS
          : overrides.pageAddress
      }
      initialTab={overrides.initialTab}
      ownPage={overrides.ownPage}
      categories={overrides.categories}
    />
  )
}

function render(ui: ReactElement, locale: 'fa' | 'en' = 'en') {
  const client = new QueryClient({
    // The app's staleTime (src/lib/api/query-client.ts), so the page the
    // server rendered is not refetched on mount.
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  })
  return renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    { locale, strict: true }
  )
}

const renderPage = (
  viewer: CreatorPageViewer,
  overrides: Overrides = {},
  locale: 'fa' | 'en' = 'en'
) => render(view(viewer, overrides), locale)

/** The page itself, not the sticky header's inert copy of its controls. */
const page = () => within(screen.getByRole('article'))

beforeEach(() => {
  window.history.replaceState(null, '', '/en/creators/4')
  goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: null })
})

const goal: CreatorGoal = {
  id: 1,
  title: 'A new microphone',
  description: 'For clearer episodes.',
  targetAmount: 20_000_000,
  raisedAmount: 5_000_000,
  isVisible: true,
  imageUrl: null,
  updatedAt: '2026-12-05T10:00:00.000Z',
  status: 'active' as const,
  createdAt: '2026-12-05T10:00:00.000Z',
  endedAt: null,
  remainingToman: 0,
}

afterEach(() => {
  vi.unstubAllGlobals()
  actions.listCreatorPostsAction.mockReset()
  actions.listCreatorCollectionPostsAction.mockReset()
  actions.listOwnPagePostsAction.mockReset()
  actions.listOwnPageCollectionPostsAction.mockReset()
  publish.publishPageAction.mockReset()
  publish.refresh.mockReset()
  for (const fn of Object.values(profileActions)) fn.mockReset()
})

describe('CreatorPageView (FE-PAGE-01/03)', () => {
  describe('identity', () => {
    it('shows the name, the category as text, and the stacked stats', () => {
      renderPage('anonymous', { posts: postPage([rawFull()], { total: 41 }) })

      expect(
        screen.getByRole('heading', { level: 1, name: '@dana' })
      ).toBeVisible()
      expect(page().getByText('Music')).toBeVisible()
      // Label over the figure (presentation :972-994).
      const stats = page().getByText('Followers').closest('dl')
      if (!stats) throw new Error('no stats list')
      expect(stats).toHaveTextContent('Followers1,200')
      expect(stats).toHaveTextContent('Posts41')
      // No member count is public (FQ-32 item 3).
      expect(screen.queryByText(/\d[^]*\bmembers?\b/i)).toBeNull()
    })

    it('shows the public page name with the alias under it (FQ-17)', () => {
      renderPage('anonymous', { profile: { pageName: 'Dana Atelier' } })

      expect(
        screen.getByRole('heading', { level: 1, name: 'Dana Atelier' })
      ).toBeVisible()
      expect(page().getByText('@dana')).toBeVisible()
    })

    it('falls back to the unnamed copy with neither a name nor an alias', () => {
      renderPage('anonymous', { profile: { alias: null } })

      expect(
        screen.getByRole('heading', { level: 1, name: 'Unnamed creator' })
      ).toBeVisible()
    })

    it('renders in Persian with every key present', () => {
      renderPage('anonymous', {}, 'fa')

      expect(page().getByText('۱٬۲۰۰')).toBeVisible()
      expect(page().getByRole('tab', { name: /پلن‌های عضویت/ })).toBeVisible()
    })
  })

  describe('actions per viewer', () => {
    it('sends an anonymous visitor to sign in to follow; Join opens Tiers', async () => {
      const user = userEvent.setup()
      renderPage('anonymous')

      expect(
        page().getByRole('link', { name: 'Follow' }).getAttribute('href')
      ).toMatch(/\/auth\?returnTo=%2Fcreators%2F4$/)
      await user.click(page().getByRole('button', { name: 'Join' }))
      expect(page().getByRole('tab', { name: /tiers/ })).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(window.location.search).toBe('?tab=tiers')
      // Join waits for checkout for everyone (FQ-32 item 6).
      const panel = screen.getByRole('tabpanel', { name: /tiers/ })
      const join = within(panel).getByRole('button', { name: 'Join' })
      expect(join).toBeDisabled()
      expect(join).toHaveAccessibleDescription('Joining a tier opens soon.')
    })

    it('gives a signed-in visitor a working Follow and a disabled Join', async () => {
      const user = userEvent.setup()
      renderPage('signedIn')

      expect(page().getByRole('button', { name: 'Follow' })).toBeEnabled()
      expect(page().queryByRole('link', { name: 'Follow' })).toBeNull()
      await user.click(page().getByRole('button', { name: 'Join' }))
      const panel = screen.getByRole('tabpanel', { name: /tiers/ })
      expect(within(panel).getByRole('button', { name: 'Join' })).toBeDisabled()
      expect(
        within(panel).getByText('Joining a tier opens soon.')
      ).toBeVisible()
    })

    it('shows Following when the backend says the viewer follows', () => {
      renderPage('signedIn', { profile: { viewerFollows: true } })

      expect(page().getByRole('button', { name: 'Following' })).toBeEnabled()
    })

    it('offers the owner the preview bar, edit and copy, no self-follow or join', async () => {
      const user = userEvent.setup()
      renderPage('owner', { ownPage: { isPublished: true } })

      expect(page().getByText(/Live preview of your public page/)).toBeVisible()
      // Edit in the preview bar and beside the avatar (FE-PAGE-07), both
      // opening the dialog; copy only in the bar. Nothing links to /settings.
      expect(page().getAllByRole('button', { name: 'Edit page' })).toHaveLength(
        2
      )
      expect(page().queryByRole('link', { name: 'Edit page' })).toBeNull()
      expect(page().getByRole('button', { name: 'Copy link' })).toBeEnabled()
      expect(page().queryByRole('button', { name: /Follow/ })).toBeNull()
      expect(page().queryByRole('link', { name: 'Follow' })).toBeNull()
      expect(page().queryByRole('button', { name: 'Join' })).toBeNull()
      // The owner's create-post (owner, 2026-12-06 item 5).
      expect(
        within(screen.getByRole('tabpanel', { name: /Posts/ })).getByRole(
          'link',
          { name: 'New post' }
        )
      ).toHaveAttribute('href', expect.stringMatching(/\/posts\/new$/))
      await user.click(page().getByRole('tab', { name: /tiers/ }))
      const panel = screen.getByRole('tabpanel', { name: /tiers/ })
      expect(within(panel).queryByRole('button', { name: 'Join' })).toBeNull()
      expect(
        within(panel).getByRole('link', { name: 'Manage and create tiers' })
      ).toHaveAttribute('href', expect.stringMatching(/\/tiers$/))
      expect(
        within(panel).getByRole('link', { name: 'Edit this tier' })
      ).toHaveAttribute('href', expect.stringMatching(/\/tiers$/))
    })

    it('shows no preview bar to anyone but the owner', () => {
      renderPage('signedIn')

      expect(screen.queryByText(/Live preview of your public page/)).toBeNull()
    })
  })

  describe('support card (FQ-39, FE-PAGE-04)', () => {
    it.each<CreatorPageViewer>(['anonymous', 'signedIn'])(
      'is in the side column for a %s visitor, payment disabled',
      (viewer) => {
        renderPage(viewer)
        const side = page().getByRole('complementary', {
          name: 'Goal and support',
        })
        expect(
          within(side).getByRole('heading', { name: 'One-time support' })
        ).toBeInTheDocument()
        expect(
          within(side).getByRole('button', { name: 'Pay and support' })
        ).toBeDisabled()
      }
    )

    it('is never shown to the owner, on /creators/:id or /me', () => {
      renderPage('owner')
      expect(
        screen.queryByRole('heading', { name: 'One-time support' })
      ).not.toBeInTheDocument()
    })

    it('is never shown on the own page, published or not', () => {
      renderPage('owner', { ownPage: { isPublished: true } })
      expect(
        screen.queryByRole('heading', { name: 'One-time support' })
      ).not.toBeInTheDocument()
    })
  })

  describe('goal (FQ-38, FE-PAGE-05)', () => {
    it('shows a visitor the visible goal, read-only, above the support card', () => {
      renderPage('anonymous', { goal })
      const side = page().getByRole('complementary', {
        name: 'Goal and support',
      })
      const headings = within(side)
        .getAllByRole('heading')
        .map((heading) => heading.textContent)
      expect(headings).toEqual(['A new microphone', 'One-time support'])
      expect(within(side).getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '25'
      )
      expect(within(side).getByText('20,000,000 Toman')).toBeInTheDocument()
      expect(
        within(side).queryByRole('button', { name: /Edit goal/ })
      ).toBeNull()
    })

    it('shows a visitor no goal card when there is none', () => {
      renderPage('signedIn', { goal: null })
      expect(screen.queryByRole('progressbar')).toBeNull()
      expect(screen.queryByText('No active goal')).toBeNull()
    })

    it('shows the owner on /me their visible goal with an edit button', () => {
      renderPage('owner', {
        ownPage: { isPublished: true },
        ownGoal: { goal },
      })
      expect(page().getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '25'
      )
      expect(
        page().getByRole('button', { name: 'Edit goal' })
      ).toBeInTheDocument()
      expect(goalActions.getOwnGoalAction).not.toHaveBeenCalled()
    })

    it('shows the owner a hidden goal as the empty card, as designed', () => {
      renderPage('owner', {
        ownPage: { isPublished: true },
        ownGoal: { goal: { ...goal, isVisible: false } },
      })
      expect(page().getByText('No active goal')).toBeVisible()
      expect(
        page().getByRole('button', { name: 'Create a new goal' })
      ).toBeInTheDocument()
      expect(page().queryByRole('progressbar')).toBeNull()
    })

    it('offers the owner on /me to create a goal when there is none', () => {
      renderPage('owner', {
        ownPage: { isPublished: false },
        ownGoal: { goal: null },
      })
      expect(page().getByText('No active goal')).toBeVisible()
      expect(
        page().getByRole('button', { name: 'Create a new goal' })
      ).toBeInTheDocument()
    })

    it('reads the goal itself when the server could not', async () => {
      goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: goal })
      renderPage('owner', { ownPage: { isPublished: true }, ownGoal: null })
      expect(await page().findByText('A new microphone')).toBeVisible()
      expect(goalActions.getOwnGoalAction).toHaveBeenCalledWith(4)
    })
  })

  describe('copy link', () => {
    it('copies NEXT_PUBLIC_APP_URL + /creators/:id', async () => {
      const user = userEvent.setup()
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      renderPage('anonymous')

      await user.click(page().getByRole('button', { name: 'Copy link' }))

      expect(writeText).toHaveBeenCalledWith(PAGE_URL)
    })

    it('cannot copy without a configured origin', () => {
      renderPage('anonymous', { pageUrl: null })
      expect(page().getByRole('button', { name: 'Copy link' })).toBeDisabled()
    })

    it("cannot copy the owner's link without a configured origin", () => {
      renderPage('owner', { pageUrl: null })
      expect(page().getByRole('button', { name: 'Copy link' })).toBeDisabled()
    })

    it("copies a post's reader address from its card", async () => {
      const user = userEvent.setup()
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      renderPage('anonymous')

      await user.click(page().getByRole('button', { name: 'Copy post link' }))

      expect(writeText).toHaveBeenCalledWith(
        'https://fellowa.test/creators/4/posts/9'
      )
    })
  })

  describe('posts tab (Q-51)', () => {
    const mixed = () => postPage([rawFull(), rawPartial(), rawTeaser()])

    it('renders FULL, PARTIAL and TEASER as the server sent them', () => {
      const { container } = renderPage('anonymous', { posts: mixed() })

      expect(screen.getByText(FREE_BODY)).toBeVisible()
      expect(screen.getByText(OPEN_PART).closest('.teaser-fade')).not.toBeNull()
      expect(screen.getByText(PREVIEW).closest('.teaser-fade')).not.toBeNull()
      expect(screen.getAllByText('Free for everyone')).toHaveLength(1)
      expect(
        screen.getAllByText('Members only', { selector: 'span' })
      ).toHaveLength(2)
      expect(
        screen.getAllByRole('region', {
          name: "This post is for the creator's members",
        })
      ).toHaveLength(2)
      // The gate has no purchase (FQ-31) and no like or comment counts.
      expect(container).not.toHaveTextContent(/buy|purchase|comment|like/i)
    })

    it('renders an html body (BE-CONT-14) as the server’s blocks, and a plain one as text', () => {
      const { container } = renderPage('anonymous', {
        posts: postPage([
          {
            ...rawPartial(
              10,
              '<h2 dir="auto">Open part</h2><p>a <em>b</em></p>'
            ),
            bodyFormat: 'html',
          },
          { ...rawFull(9), text: '<em>literal</em>', bodyFormat: 'plain' },
        ]),
      })
      expect(
        screen.getByRole('heading', { level: 2, name: 'Open part' })
      ).toBeVisible()
      expect(screen.getByText('b').tagName).toBe('EM')
      expect(screen.getByText('<em>literal</em>')).toBeVisible()
      expect(container.querySelectorAll('em')).toHaveLength(1)
    })

    it('never renders a gated body: TEASER with no preview shows only the gate', () => {
      const { container } = renderPage('anonymous', {
        posts: postPage([rawTeaser(11, null), rawPartial(10, null)]),
      })

      expect(container).not.toHaveTextContent(PREVIEW)
      expect(container).not.toHaveTextContent(OPEN_PART)
      expect(container).not.toHaveTextContent(FREE_BODY)
      const gates = screen.getAllByRole('region', {
        name: "This post is for the creator's members",
      })
      expect(gates).toHaveLength(2)
      for (const gate of gates) {
        expect(within(gate).getByRole('button', { name: 'Join' })).toBeEnabled()
      }
    })

    it('links each post to its reader (FE-CONT-01)', () => {
      renderPage('anonymous', { posts: mixed() })

      expect(
        screen.getByRole('link', { name: 'Hello world' }).getAttribute('href')
      ).toMatch(/\/creators\/4\/posts\/9$/)
      // Gated posts too: the title is the way in (no «open the post»).
      expect(
        screen.getByRole('link', { name: 'Half open' }).getAttribute('href')
      ).toMatch(/\/creators\/4\/posts\/10$/)
      expect(
        screen.getByRole('link', { name: 'Members video' }).getAttribute('href')
      ).toMatch(/\/creators\/4\/posts\/11$/)
      expect(screen.getAllByText('Locked content')).toHaveLength(2)
    })

    it("the gate's call to action opens the Tiers tab", async () => {
      const user = userEvent.setup()
      renderPage('anonymous', { posts: postPage([rawTeaser()]) })

      const gate = screen.getByRole('region', {
        name: "This post is for the creator's members",
      })
      await user.click(within(gate).getByRole('button', { name: 'Join' }))

      expect(page().getByRole('tab', { name: /tiers/ })).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(screen.getByRole('heading', { name: 'Supporter' })).toBeVisible()
    })

    describe('the gate names the plan (BE-CONT-17)', () => {
      it('names the cheapest plan and its price; the action still opens the Tiers tab', async () => {
        const user = userEvent.setup()
        const { container } = renderPage(
          'anonymous',
          {
            posts: postPage([
              rawTeaser(11, null, [GOLD_TIER, SILVER_TIER]),
              rawPartial(10, null, [GOLD_TIER]),
            ]),
          },
          'fa'
        )

        const gates = screen.getAllByRole('region', {
          name: 'این پست مخصوص اعضای پلن «طلایی» است',
        })
        expect(gates).toHaveLength(2)
        for (const gate of gates) {
          // Amount and unit through the one money helper.
          expect(
            within(gate).getByRole('button', {
              name: 'عضویت در پلن طلایی · ۱۲۰٬۰۰۰ تومان/ماه',
            })
          ).toBeEnabled()
        }
        expect(screen.getAllByText('ویژه پلن «طلایی»')).toHaveLength(2)
        // Only the cheapest is named; nothing of a body is rendered.
        expect(container).not.toHaveTextContent('نقره‌ای')
        expect(container).not.toHaveTextContent(PREVIEW)
        expect(container).not.toHaveTextContent(OPEN_PART)

        await user.click(within(gates[0]).getByRole('button'))
        expect(
          page().getByRole('tab', { name: /پلن‌های عضویت/ })
        ).toHaveAttribute('aria-selected', 'true')
      })

      it('keeps the tier-less wording when requiredTiers is empty or absent', () => {
        // An older server sends no `requiredTiers` key at all.
        const olderServer: Record<string, unknown> = rawPartial()
        delete olderServer.requiredTiers
        const { container } = renderPage(
          'anonymous',
          { posts: postPage([rawTeaser(), olderServer]) },
          'fa'
        )

        const gates = screen.getAllByRole('region', {
          name: 'این محتوای اختصاصی مخصوص اعضای این صفحه است',
        })
        expect(gates).toHaveLength(2)
        for (const gate of gates) {
          expect(
            within(gate).getByRole('button', { name: 'عضویت' })
          ).toBeEnabled()
        }
        // Never the design's «ویژه» stand-in for a plan that may not exist.
        expect(container).not.toHaveTextContent('پلن «ویژه»')
        expect(container).not.toHaveTextContent('ویژه پلن')
      })
    })

    it('filters on the level the server sent', async () => {
      const user = userEvent.setup()
      renderPage('anonymous', { posts: mixed() })

      await user.click(screen.getByRole('button', { name: 'Free' }))
      expect(screen.getByRole('link', { name: 'Hello world' })).toBeVisible()
      expect(screen.queryByRole('link', { name: 'Half open' })).toBeNull()

      await user.click(screen.getByRole('button', { name: 'Members only' }))
      expect(screen.getByRole('link', { name: 'Half open' })).toBeVisible()
      expect(screen.getByRole('link', { name: 'Members video' })).toBeVisible()
      expect(screen.queryByRole('link', { name: 'Hello world' })).toBeNull()
    })

    it('says when a filter finds nothing and offers all posts', async () => {
      const user = userEvent.setup()
      renderPage('anonymous', { posts: postPage([rawFull()]) })

      await user.click(screen.getByRole('button', { name: 'Members only' }))
      expect(
        screen.getByText('No post matches this filter or search')
      ).toBeVisible()
      await user.click(screen.getByRole('button', { name: 'Show all posts' }))
      expect(screen.getByRole('link', { name: 'Hello world' })).toBeVisible()
    })

    it('keeps the page when only the post list failed', () => {
      renderPage('anonymous', { posts: null })

      expect(
        screen.getByRole('heading', { level: 1, name: '@dana' })
      ).toBeVisible()
      expect(
        screen.getByText("Posts couldn't be loaded. Try again later.")
      ).toBeVisible()
      // No post figure in the stats when the list is unknown.
      expect(page().queryByText('Posts', { selector: 'dt' })).toBeNull()
      expect(page().getByRole('tab', { name: /^Posts$/ })).toBeVisible()
    })

    it('keeps the filter when returning from another tab', async () => {
      const user = userEvent.setup()
      renderPage('anonymous', {
        posts: postPage([rawFull(), rawPartial(), rawTeaser()]),
      })

      await user.click(screen.getByRole('button', { name: 'Free' }))
      await user.click(page().getByRole('tab', { name: 'About' }))
      await user.click(page().getByRole('tab', { name: /Posts/ }))

      expect(screen.getByRole('button', { name: 'Free' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
    })

    it('shows the empty state when the creator has no posts', () => {
      renderPage('anonymous', { posts: postPage([]) })

      expect(screen.getByText('No posts on this page yet')).toBeVisible()
      expect(
        screen.queryByRole('link', { name: 'Create your first post' })
      ).toBeNull()
    })

    it('offers the owner the first post from the empty state', () => {
      renderPage('owner', {
        ownPage: { isPublished: true },
        posts: postPage([]),
      })

      expect(
        screen.getByText("You haven't published a post on your page yet")
      ).toBeVisible()
      expect(
        screen.getByRole('link', { name: 'Create your first post' })
      ).toHaveAttribute('href', expect.stringMatching(/\/posts\/new$/))
    })

    it('loads the next page and keeps each post once', async () => {
      const user = userEvent.setup()
      actions.listCreatorPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawFull(9), rawTeaser(12)], { total: 3 }),
      })
      renderPage('anonymous', {
        posts: postPage([rawFull(9), rawPartial(10)], { total: 3, next: 2 }),
      })

      await user.click(screen.getByRole('button', { name: 'Load more posts' }))

      expect(
        await screen.findByRole('link', { name: 'Members video' })
      ).toBeVisible()
      expect(actions.listCreatorPostsAction).toHaveBeenCalledWith({
        creatorId: 4,
        page: 2,
      })
      expect(screen.getAllByRole('link', { name: 'Hello world' })).toHaveLength(
        1
      )
      expect(
        screen.queryByRole('button', { name: 'Load more posts' })
      ).toBeNull()
    })

    it('offers a retry when the next page fails', async () => {
      const user = userEvent.setup()
      actions.listCreatorPostsAction.mockResolvedValue({
        ok: false,
        status: 500,
      })
      renderPage('anonymous', {
        posts: postPage([rawFull()], { total: 30, next: 2 }),
      })

      await user.click(screen.getByRole('button', { name: 'Load more posts' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "More posts couldn't be loaded."
      )
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
    })

    it('dates posts in Tehran time (owner decision 2026-10-30)', () => {
      // 22:00 UTC on the 30th is 01:30 on the 31st in Tehran (UTC+3:30).
      renderPage('anonymous', {
        posts: postPage([
          { ...rawFull(), createdAt: '2026-10-30T22:00:00.000Z' },
        ]),
      })

      expect(screen.getByText('Oct 31, 2026')).toHaveAttribute(
        'dateTime',
        '2026-10-30T22:00:00.000Z'
      )
    })
  })

  describe('tiers tab', () => {
    it('prices a tier in Toman per month, with cover and benefits, no badge, trial or supporters', () => {
      renderPage('anonymous', { initialTab: 'tiers' })

      const card = screen
        .getByRole('heading', { name: 'Supporter' })
        .closest('[data-slot="card"]')
      expect(card).not.toBeNull()
      const scope = within(card as HTMLElement)
      expect(scope.getByText('50,000').closest('p')).toHaveTextContent(
        '50,000 Toman/ month'
      )
      expect(
        scope.getByRole('img', { name: 'Cover of Supporter' })
      ).toHaveAttribute('src', 'https://cdn.test/tier.png')
      expect(scope.getByText('Early posts')).toBeVisible()
      expect(card).not.toHaveTextContent(/popular|trial|supporters/i)
    })

    it('uses Persian digits and the Persian unit in fa', () => {
      renderPage('anonymous', { initialTab: 'tiers' }, 'fa')

      expect(screen.getByText('۵۰٬۰۰۰').closest('p')).toHaveTextContent(
        '۵۰٬۰۰۰ تومان'
      )
    })

    it('shows the empty state with no tiers, and a way to the posts', async () => {
      const user = userEvent.setup()
      renderPage('anonymous', { tiers: [], initialTab: 'tiers' })

      expect(screen.getByText('No membership tier yet')).toBeVisible()
      expect(screen.queryByText('Joining a tier opens soon.')).toBeNull()
      await user.click(
        screen.getByRole('button', { name: 'See posts and one-time support' })
      )
      expect(page().getByRole('tab', { name: /Posts/ })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('offers the owner the first tier from the empty state', () => {
      renderPage('owner', {
        ownPage: { isPublished: true },
        tiers: [],
        initialTab: 'tiers',
      })

      expect(
        screen.getByRole('link', { name: 'Create your first tier' })
      ).toHaveAttribute('href', expect.stringMatching(/\/tiers$/))
    })

    it('keeps the page when only the tier list failed', () => {
      renderPage('anonymous', { tiers: null, initialTab: 'tiers' })

      expect(
        screen.getByRole('heading', { level: 1, name: '@dana' })
      ).toBeVisible()
      expect(
        screen.getByText("Tiers couldn't be loaded. Try again later.")
      ).toBeVisible()
    })
  })

  describe('about tab', () => {
    it('opens social links in a new tab without passing the referrer', () => {
      renderPage('anonymous', { initialTab: 'about' })

      const link = screen.getByRole('link', { name: /Instagram/ })
      expect(link).toHaveAttribute('href', 'https://instagram.com/dana')
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc')
    })

    it('shows the heading and the no-links line with no bio and no links', () => {
      renderPage('anonymous', {
        initialTab: 'about',
        profile: { bio: null, links: [] },
      })

      expect(
        screen.getByRole('heading', { level: 2, name: 'About @dana' })
      ).toBeVisible()
      expect(screen.getByText('This page has no external links.')).toBeVisible()
    })
  })

  describe('sticky header', () => {
    type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void
    let notify: Callback = () => {}

    beforeEach(() => {
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback: Callback) {
            notify = callback
          }
          observe() {}
          disconnect() {}
        }
      )
    })

    const sticky = () =>
      document.querySelector<HTMLElement>(
        '[data-state="shown"], [data-state="hidden"]'
      )

    it('stays hidden and inert until the identity scrolls away', () => {
      renderPage('anonymous')

      expect(sticky()).toHaveAttribute('data-state', 'hidden')
      expect(sticky()).toHaveAttribute('inert')

      act(() =>
        notify([
          {
            isIntersecting: false,
            boundingClientRect: { bottom: -10 } as DOMRectReadOnly,
          },
        ])
      )
      expect(sticky()).toHaveAttribute('data-state', 'shown')
      expect(sticky()).not.toHaveAttribute('inert')
      expect(within(sticky() as HTMLElement).getByText('@dana')).toBeVisible()

      act(() =>
        notify([
          {
            isIntersecting: true,
            boundingClientRect: { bottom: 200 } as DOMRectReadOnly,
          },
        ])
      )
      expect(sticky()).toHaveAttribute('data-state', 'hidden')
    })

    it('animates only when motion is allowed', () => {
      renderPage('anonymous')

      expect(sticky()?.className).toMatch(/motion-safe:transition/)
      expect(sticky()?.className).not.toMatch(/(^|\s)transition-/)
    })

    it('switches tabs from its mini tabs', async () => {
      const user = userEvent.setup()
      renderPage('anonymous')
      act(() =>
        notify([
          {
            isIntersecting: false,
            boundingClientRect: { bottom: -10 } as DOMRectReadOnly,
          },
        ])
      )

      await user.click(
        within(sticky() as HTMLElement).getByRole('button', {
          name: 'About',
        })
      )

      expect(page().getByRole('tab', { name: 'About' })).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(window.location.search).toBe('?tab=about')
    })
  })

  describe('collections tab (FQ-35, BE-CONT-15)', () => {
    const collections = () =>
      parseCreatorCollections(
        ok([
          rawCollection(),
          rawCollection({
            id: 8,
            title: 'Sketches',
            description: null,
            postCount: 0,
          }),
        ])
      )
    const tab = () => page().getByRole('tab', { name: /Collections/ })
    const panel = () =>
      within(screen.getByRole('tabpanel', { name: /Collections/ }))

    it('is left out when the creator has none, or they could not be read', () => {
      const { unmount } = renderPage('anonymous', { collections: [] })
      expect(page().queryByRole('tab', { name: /Collections/ })).toBeNull()
      unmount()
      renderPage('anonymous', { collections: null, initialTab: 'collections' })
      expect(page().queryByRole('tab', { name: /Collections/ })).toBeNull()
      // ?tab=collections without the tab opens Posts.
      expect(page().getByRole('tab', { name: /Posts/ })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('lists each collection with its public count, and opens its posts as the server sent them', async () => {
      const user = userEvent.setup()
      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawFull(), rawTeaser(11, null)], { next: 2, total: 3 }),
      })
      renderPage('anonymous', { collections: collections() })
      await user.click(tab())
      const cards = panel().getAllByRole('listitem')
      expect(cards[0]).toHaveTextContent('Podcast')
      expect(cards[0]).toHaveTextContent('3 posts')
      expect(cards[0]).toHaveTextContent('Weekly episodes')
      expect(cards[1]).toHaveTextContent('0 posts')
      await user.click(
        page().getByRole('button', { name: 'View the posts of “Podcast”' })
      )
      expect(actions.listCreatorCollectionPostsAction).toHaveBeenCalledWith({
        creatorId: 4,
        collectionId: 7,
        page: 1,
      })
      expect(await panel().findByText(FREE_BODY)).toBeInTheDocument()
      // TEASER with no preview: only the gate, nothing of a body.
      expect(
        panel().getAllByRole('region', {
          name: "This post is for the creator's members",
        })
      ).toHaveLength(1)
      expect(panel().queryByText(OPEN_PART)).toBeNull()
      expect(panel().queryByText(PREVIEW)).toBeNull()

      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawPartial()], { next: null, total: 3 }),
      })
      await user.click(screen.getByRole('button', { name: 'Load more posts' }))
      expect(actions.listCreatorCollectionPostsAction).toHaveBeenLastCalledWith(
        {
          creatorId: 4,
          collectionId: 7,
          page: 2,
        }
      )
      expect(
        (await panel().findByText(OPEN_PART)).closest('.teaser-fade')
      ).not.toBeNull()

      await user.click(screen.getByRole('button', { name: 'All collections' }))
      expect(panel().getAllByRole('listitem')).toHaveLength(2)
    })

    it('shows the empty and failed states of a collection', async () => {
      const user = userEvent.setup()
      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([]),
      })
      renderPage('anonymous', {
        collections: collections(),
        initialTab: 'collections',
      })
      await user.click(
        page().getByRole('button', { name: 'View the posts of “Sketches”' })
      )
      expect(
        await screen.findByText('No published posts in this collection yet.')
      ).toBeVisible()
      await user.click(screen.getByRole('button', { name: 'All collections' }))

      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: false,
        status: 500,
      })
      await user.click(
        page().getByRole('button', { name: 'View the posts of “Podcast”' })
      )
      expect(
        await screen.findByText("This collection's posts couldn't be loaded.")
      ).toBeVisible()
    })

    it('says a collection deleted since the page loaded is gone, with a way back, and moves focus', async () => {
      const user = userEvent.setup()
      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: false,
        status: 404,
        code: 'CONTENT_COLLECTION_NOT_FOUND',
      })
      renderPage('anonymous', {
        collections: collections(),
        initialTab: 'collections',
      })
      await user.click(
        page().getByRole('button', { name: 'View the posts of “Podcast”' })
      )
      expect(
        page().getByRole('heading', { name: 'Podcast', level: 3 })
      ).toHaveFocus()
      expect(
        await screen.findByText('This collection is no longer available.')
      ).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
      await user.click(
        screen.getAllByRole('button', { name: 'All collections' })[0]!
      )
      expect(
        page().getByRole('button', { name: 'View the posts of “Podcast”' })
      ).toHaveFocus()
    })

    it('renders in Persian with every key present', async () => {
      const user = userEvent.setup()
      actions.listCreatorCollectionPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawTeaser()]),
      })
      renderPage('anonymous', { collections: collections() }, 'fa')
      await user.click(page().getByRole('tab', { name: /مجموعه‌ها/ }))
      expect(page().getByText('۳ پست')).toBeInTheDocument()
      await user.click(
        page().getByRole('button', { name: 'مشاهده پست‌های «Podcast»' })
      )
      expect(await screen.findByText(PREVIEW)).toBeInTheDocument()
    })
  })

  it('opens the Tiers tab from ?tab=tiers, the post gate (FE-CONT-01)', () => {
    renderPage('anonymous', { initialTab: 'tiers' })

    expect(page().getByRole('tab', { name: /tiers/ })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(screen.getByText('Supporter')).toBeVisible()
  })

  it.each([
    ['tiers', 'tiers'],
    ['collections', 'collections'],
    ['about', 'about'],
    ['posts', 'posts'],
    [undefined, 'posts'],
    ['TIERS', 'posts'],
    [['tiers', 'about'], 'posts'],
  ])('reads ?tab=%j as the %s tab', (value, tab) => {
    expect(creatorPageTab(value)).toBe(tab)
  })

  describe("the owner's own page at /me (BE-LAND-10)", () => {
    const unpublished = { ownPage: { isPublished: false } }

    it('shows the not-published bar with publish and edit, and nothing to share', () => {
      renderPage('owner', unpublished)

      expect(page().getByText(/is a draft and isn't public yet/)).toBeVisible()
      expect(page().getByRole('button', { name: 'Publish page' })).toBeEnabled()
      expect(page().getAllByRole('button', { name: 'Edit page' })).toHaveLength(
        2
      )
      // The public link is a 404 until publication.
      expect(
        screen.queryByRole('button', { name: /Copy page link/ })
      ).toBeNull()
      expect(screen.queryByRole('button', { name: /Copy link/ })).toBeNull()
      expect(screen.queryByText(/Live preview of your public page/)).toBeNull()
      // No self-follow or join for the owner.
      expect(page().queryByRole('button', { name: /Follow/ })).toBeNull()
      expect(page().queryByRole('button', { name: 'Join' })).toBeNull()
    })

    it('renders in Persian with every key present', () => {
      renderPage('owner', unpublished, 'fa')

      expect(page().getByText(/هنوز برای عموم منتشر نشده/)).toBeVisible()
      expect(page().getByRole('button', { name: /انتشار صفحه/ })).toBeVisible()
    })

    it('publishes through the shared action, then refreshes the page', async () => {
      const user = userEvent.setup()
      publish.publishPageAction.mockResolvedValue({ ok: true, data: null })
      renderPage('owner', unpublished)

      await user.click(page().getByRole('button', { name: 'Publish page' }))

      expect(publish.publishPageAction).toHaveBeenCalledExactlyOnceWith(4)
      expect(publish.refresh).toHaveBeenCalledOnce()
      expect(
        page().getByRole('button', { name: 'Publish page' })
      ).toBeDisabled()
    })

    it('holds publishing back while there is no tier, without the removed hint', () => {
      renderPage('owner', { ...unpublished, tiers: [] })

      expect(
        page().getByRole('button', { name: 'Publish page' })
      ).toBeDisabled()
      // The owner removed the hint (2026-12-06); CP-05 still holds.
      expect(
        page().queryByText(/membership tier before you publish/)
      ).toBeNull()
    })

    it('links posts to the editor and loads more from the me/page route', async () => {
      const user = userEvent.setup()
      actions.listOwnPagePostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawTeaser(12)], { total: 2 }),
      })
      renderPage('owner', {
        ...unpublished,
        posts: postPage([rawFull(9)], { total: 2, next: 2 }),
      })

      expect(
        page().getByRole('link', { name: 'Hello world' }).getAttribute('href')
      ).toMatch(/\/posts\/9\/edit$/)

      await user.click(screen.getByRole('button', { name: 'Load more posts' }))

      expect(
        await screen.findByRole('link', { name: 'Members video' })
      ).toHaveAttribute('href', expect.stringMatching(/\/posts\/12\/edit$/))
      expect(actions.listOwnPagePostsAction).toHaveBeenCalledWith({
        creatorId: 4,
        page: 2,
      })
      // Never the public routes from the preview.
      expect(actions.listCreatorPostsAction).not.toHaveBeenCalled()
    })

    it('reads a collection from the me/page route', async () => {
      const user = userEvent.setup()
      actions.listOwnPageCollectionPostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawFull(9)]),
      })
      renderPage('owner', {
        ...unpublished,
        posts: postPage([]),
        collections: parseCreatorCollections(ok([rawCollection()])),
        initialTab: 'collections',
      })

      await user.click(page().getByRole('button', { name: /Podcast/ }))

      expect(
        await page().findByRole('link', { name: 'Hello world' })
      ).toHaveAttribute('href', expect.stringMatching(/\/posts\/9\/edit$/))
      expect(actions.listOwnPageCollectionPostsAction).toHaveBeenCalledWith({
        creatorId: 4,
        collectionId: 7,
        page: 1,
      })
      expect(actions.listCreatorCollectionPostsAction).not.toHaveBeenCalled()
    })

    it('once published shows copy link and edit, and links posts to the reader', async () => {
      actions.listOwnPagePostsAction.mockResolvedValue({
        ok: true,
        data: postPage([rawTeaser(12)], { total: 2 }),
      })
      const user = userEvent.setup()
      renderPage('owner', {
        ownPage: { isPublished: true },
        posts: postPage([rawFull(9)], { total: 2, next: 2 }),
      })

      expect(page().getByText(/Live preview of your public page/)).toBeVisible()
      expect(page().getByRole('button', { name: 'Copy link' })).toBeEnabled()
      expect(page().getAllByRole('button', { name: 'Edit page' })).toHaveLength(
        2
      )
      expect(page().queryByRole('button', { name: 'Publish page' })).toBeNull()
      // The sticky header's icon copy is back too (hidden before publication).
      expect(
        screen.getAllByRole('button', { name: /Copy/, hidden: true }).length
      ).toBeGreaterThan(1)
      expect(
        page().getByRole('link', { name: 'Hello world' }).getAttribute('href')
      ).toMatch(/\/creators\/4\/posts\/9$/)

      await user.click(screen.getByRole('button', { name: 'Load more posts' }))
      await screen.findByRole('link', { name: 'Members video' })
      expect(actions.listOwnPagePostsAction).toHaveBeenCalled()
      expect(actions.listCreatorPostsAction).not.toHaveBeenCalled()
    })
  })

  describe('own page tools (FE-PAGE-06)', () => {
    const published = { ownPage: { isPublished: true } }

    it('shows the username link under the name, and the links line opens About', async () => {
      const user = userEvent.setup()
      renderPage('anonymous')

      expect(page().getByText('fellowa.test/dana')).toBeVisible()
      await user.click(page().getByRole('button', { name: 'Contact links' }))
      expect(page().getByRole('tab', { name: /About/ })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('leaves the links line out without links, and the address without a username', () => {
      renderPage('anonymous', { profile: { links: [] }, pageAddress: null })

      expect(page().queryByRole('button', { name: 'Contact links' })).toBeNull()
      expect(page().queryByText('fellowa.test/dana')).toBeNull()
    })

    it('cuts a long bio with read more and show less', async () => {
      const user = userEvent.setup()
      const bio = `${'a'.repeat(130)}TAIL`
      renderPage('anonymous', { profile: { bio } })

      expect(page().queryByText(/TAIL/)).toBeNull()
      await user.click(page().getByRole('button', { name: 'Read more' }))
      expect(page().getByText(/TAIL/)).toBeVisible()
      await user.click(page().getByRole('button', { name: 'Show less' }))
      expect(page().queryByText(/TAIL/)).toBeNull()
    })

    it('shows a short bio whole, without read more', () => {
      renderPage('anonymous')

      expect(page().getByText('Painter of small things')).toBeVisible()
      expect(page().queryByRole('button', { name: 'Read more' })).toBeNull()
    })

    it('searches the loaded posts with the filter, and resets both', async () => {
      const user = userEvent.setup()
      renderPage('anonymous', {
        posts: postPage([rawFull(), rawPartial(), rawTeaser()]),
      })

      const search = screen.getByRole('searchbox', { name: 'Search posts' })
      await user.type(search, 'members')
      expect(screen.getByRole('link', { name: 'Members video' })).toBeVisible()
      expect(screen.queryByRole('link', { name: 'Hello world' })).toBeNull()

      // Matches the text the card shows, not only the title.
      await user.clear(search)
      await user.type(search, 'freebody')
      expect(screen.getByRole('link', { name: 'Hello world' })).toBeVisible()

      await user.click(screen.getByRole('button', { name: 'Members only' }))
      expect(
        screen.getByText('No post matches this filter or search')
      ).toBeVisible()
      await user.click(screen.getByRole('button', { name: 'Show all posts' }))
      expect(search).toHaveValue('')
      for (const title of ['Hello world', 'Half open', 'Members video']) {
        expect(screen.getByRole('link', { name: title })).toBeVisible()
      }
    })

    it('offers the owner «new post» in the published bar and the Posts tab', () => {
      renderPage('owner', published)

      const links = page().getAllByRole('link', { name: 'New post' })
      expect(links).toHaveLength(2)
      for (const link of links) {
        expect(link.getAttribute('href')).toMatch(/\/posts\/new$/)
      }
    })

    it('switches the owner to the visitor view and back, display only', async () => {
      const user = userEvent.setup()
      renderPage('owner', { ...published, initialTab: 'tiers' })

      const tiersPanel = () => screen.getByRole('tabpanel', { name: /tiers/ })
      expect(
        within(tiersPanel()).queryByRole('button', { name: 'Join' })
      ).toBeNull()
      await user.click(page().getByRole('button', { name: 'Visitor view' }))

      expect(
        page().getByText(/as visitors and supporters see it/)
      ).toBeVisible()
      // The visitor's controls, but no self-follow and no working join.
      expect(page().getByRole('button', { name: 'Follow' })).toBeDisabled()
      expect(
        within(tiersPanel()).getByRole('button', { name: 'Join' })
      ).toBeDisabled()
      expect(page().getByRole('button', { name: /Pay/ })).toBeDisabled()
      expect(
        page().queryByRole('button', { name: /Create a new goal/ })
      ).toBeNull()

      await user.click(
        page().getByRole('button', { name: 'Back to owner view' })
      )
      expect(page().getByText(/Live preview of your public page/)).toBeVisible()
      expect(page().queryByRole('button', { name: 'Follow' })).toBeNull()
    })

    it('gives the owner «edit introduction» and the links hint when About is empty', () => {
      renderPage('owner', {
        ...published,
        initialTab: 'about',
        profile: { bio: null, links: [] },
      })

      const about = within(screen.getByRole('tabpanel', { name: /About/ }))
      expect(
        about.getByRole('button', { name: 'Edit introduction' })
      ).toBeVisible()
      expect(
        about.getByText(/haven't added your social links yet/)
      ).toBeVisible()
      expect(about.queryByText('This page has no external links.')).toBeNull()
    })

    it('tells the owner where to add links when only the bio is set', () => {
      renderPage('owner', {
        ...published,
        initialTab: 'about',
        profile: { links: [] },
      })

      expect(
        page().getByText(/haven't added your social links yet/)
      ).toBeVisible()
    })

    it('renders the owner tools in Persian with every key present', async () => {
      const user = userEvent.setup()
      renderPage('owner', published, 'fa')

      await user.click(page().getByRole('button', { name: 'نمای بازدیدکننده' }))
      expect(
        page().getByRole('button', { name: 'بازگشت به نمای مالک' })
      ).toBeVisible()
      expect(
        screen.getByRole('searchbox', { name: 'جستجو در پست‌ها' })
      ).toBeVisible()
    })
  })
})

describe('edit-profile dialog on /me (FE-PAGE-07)', () => {
  const own = {
    ownPage: { isPublished: true },
    categories: [
      { id: 2, title: 'Music' },
      { id: 3, title: 'Art' },
    ],
  }
  const dialog = () => within(screen.getByRole('dialog'))

  // jsdom has no object URLs; set for these tests only, then removed.
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:https://fellowa.test/preview')
    URL.revokeObjectURL = vi.fn()
    // Empty galleries unless a test says otherwise (BE-USER-12).
    profileActions.listOwnImagesAction.mockResolvedValue({ ok: true, data: [] })
  })
  afterEach(() => {
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it.each([
    ['the cover', () => page().getByRole('button', { name: 'Edit cover' })],
    [
      'the avatar camera',
      () => page().getByRole('button', { name: 'Change profile picture' }),
    ],
  ])('opens on its image section from %s', async (name, trigger) => {
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(trigger())

    // The section's upload link (the dashed tile beside it has the same
    // name); cover first, avatar second, as in the prototype.
    const upload = dialog().getAllByRole('button', {
      name: name === 'the cover' ? 'Upload your own image' : 'Upload photo',
    })[0]
    expect(upload).toHaveFocus()
  })

  it('opens on the About text from the About tab', async () => {
    const user = userEvent.setup()
    renderPage('owner', { ...own, initialTab: 'about' })

    await user.click(
      within(page().getByRole('tabpanel')).getByRole('button', {
        name: 'Edit introduction',
      })
    )

    expect(dialog().getByLabelText('Full About text')).toHaveFocus()
  })

  it('opens on the page name from the owner bar and beside the avatar', async () => {
    const user = userEvent.setup()
    renderPage('owner', own)

    for (const index of [0, 1]) {
      await user.click(
        page().getAllByRole('button', { name: 'Edit page' })[index]!
      )
      expect(dialog().getByLabelText('Page name')).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
    }
  })

  it('sends only the fields that changed, then refreshes the page', async () => {
    profileActions.updateOwnAboutAction.mockResolvedValue({
      ok: true,
      data: null,
    })
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(page().getAllByRole('button', { name: 'Edit page' })[0]!)
    await user.type(dialog().getByLabelText('Page name'), 'Dana Atelier')
    // Placeholders only, as designed; each field is named for AT.
    await user.type(dialog().getByLabelText('Twitter / X'), 'x.com/dana')
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(profileActions.updateOwnAboutAction).toHaveBeenCalledExactlyOnceWith(
      4,
      { pageName: 'Dana Atelier', twitterLink: 'https://x.com/dana' }
    )
    expect(profileActions.updateOwnCategoryAction).not.toHaveBeenCalled()
    expect(profileActions.uploadOwnImageAction).not.toHaveBeenCalled()
    expect(publish.refresh).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('discards everything on cancel', async () => {
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(page().getAllByRole('button', { name: 'Edit page' })[0]!)
    await user.type(dialog().getByLabelText('Page name'), 'Draft')
    await user.click(dialog().getByRole('button', { name: 'Cancel' }))
    await user.click(page().getAllByRole('button', { name: 'Edit page' })[0]!)

    expect(dialog().getByLabelText('Page name')).toHaveValue('')
    expect(profileActions.updateOwnAboutAction).not.toHaveBeenCalled()
  })

  it('refuses a link that is not a web address before sending', async () => {
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(page().getAllByRole('button', { name: 'Edit page' })[0]!)
    await user.type(dialog().getByLabelText('Telegram'), 'not a link')
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(
      await dialog().findByText(
        'Enter a full address, like https://example.com'
      )
    ).toBeVisible()
    expect(profileActions.updateOwnAboutAction).not.toHaveBeenCalled()
  })

  it('uploads a staged cover on save and maps 413 to a size message', async () => {
    profileActions.uploadOwnImageAction.mockResolvedValue({
      ok: false,
      status: 413,
      code: 'UPLOAD_TOO_LARGE',
    })
    const user = userEvent.setup()
    renderPage('owner', own)
    await user.click(page().getByRole('button', { name: 'Edit cover' }))

    const input = document.querySelector<HTMLInputElement>(
      '[role="dialog"] input[type="file"]'
    )
    expect(input).not.toBeNull()
    await user.upload(
      input!,
      new File([new Uint8Array([1, 2, 3])], 'cover.png', { type: 'image/png' })
    )
    // Staged only: nothing is sent before save.
    expect(profileActions.uploadOwnImageAction).not.toHaveBeenCalled()
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(profileActions.uploadOwnImageAction).toHaveBeenCalledWith(
      4,
      'cover',
      expect.any(FormData)
    )
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'The image is larger than 10 MB.'
    )
    expect(publish.refresh).not.toHaveBeenCalled()
  })

  it('maps 409 USER_IMAGE_LIMIT_REACHED to the gallery cap message', async () => {
    profileActions.uploadOwnImageAction.mockResolvedValue({
      ok: false,
      status: 409,
      code: 'USER_IMAGE_LIMIT_REACHED',
    })
    const user = userEvent.setup()
    renderPage('owner', own)
    await user.click(
      page().getByRole('button', { name: 'Change profile picture' })
    )

    const inputs = document.querySelectorAll<HTMLInputElement>(
      '[role="dialog"] input[type="file"]'
    )
    await user.upload(
      inputs[1]!,
      new File([new Uint8Array([1, 2, 3])], 'me.png', { type: 'image/png' })
    )
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(profileActions.uploadOwnImageAction).toHaveBeenCalledWith(
      4,
      'avatar',
      expect.any(FormData)
    )
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'This gallery already holds 5 images. Delete one before adding another.'
    )
  })

  it('says a page address comes first on USER_ALIAS_REQUIRED', async () => {
    profileActions.updateOwnAboutAction.mockResolvedValue({
      ok: false,
      status: 400,
      code: 'USER_ALIAS_REQUIRED',
    })
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(page().getAllByRole('button', { name: 'Edit page' })[0]!)
    await user.type(
      dialog().getByLabelText('Short bio (under the page name)'),
      '!'
    )
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Choose your page address before editing the page.'
    )
  })

  it('hides the cover and avatar edit buttons in the visitor view', async () => {
    const user = userEvent.setup()
    renderPage('owner', own)

    await user.click(page().getByRole('button', { name: 'Visitor view' }))

    expect(page().queryByRole('button', { name: 'Edit cover' })).toBeNull()
    expect(
      page().queryByRole('button', { name: 'Change profile picture' })
    ).toBeNull()
  })
})

describe('BE-USER-10 fields on the page (FE-PAGE-07)', () => {
  it('shows the About text over the bio, and the Telegram and website links', async () => {
    const user = userEvent.setup()
    renderPage('anonymous', {
      profile: {
        aboutText: 'The full story',
        links: [
          { kind: 'telegram', url: 'https://t.me/dana' },
          { kind: 'website', url: 'https://dana.example/' },
        ],
      },
    })

    expect(
      page().getByRole('link', { name: 'Official website' })
    ).toHaveAttribute('href', 'https://dana.example/')
    await user.click(page().getByRole('tab', { name: /About/ }))
    const about = within(page().getByRole('tabpanel'))
    expect(about.getByText('The full story')).toBeVisible()
    expect(about.getByRole('link', { name: /Telegram/ })).toHaveAttribute(
      'href',
      'https://t.me/dana'
    )
    expect(about.getByRole('link', { name: /Website/ })).toBeVisible()
  })

  it('hides the stats from visitors when the owner turned them off (FQ-42 a)', () => {
    renderPage('anonymous', { profile: { showPublicStats: false } })

    expect(screen.queryByText(/1,200/)).toBeNull()
  })

  it('hides them for the owner too, as designed, with no hint', () => {
    renderPage('owner', {
      ownPage: { isPublished: true },
      profile: { showPublicStats: false },
    })

    // The prototype's switch hides the counts on the page itself (:973).
    expect(page().queryByText(/1,200/)).toBeNull()
    expect(page().queryByText(/hidden from visitors/)).toBeNull()
  })
})

describe('cover and avatar galleries in the edit-profile dialog (FE-PAGE-08 Part B)', () => {
  const own = { ownPage: { isPublished: true }, categories: [] }
  const dialog = () => within(screen.getByRole('dialog'))
  const coverSection = () =>
    within(dialog().getByRole('region', { name: 'Cover image' }))
  const avatarSection = () =>
    within(dialog().getByRole('region', { name: 'Profile picture' }))
  /** `CreatorImageView` (BE-USER-12). */
  const image = (id: number, kind: 'avatar' | 'cover', isCurrent = false) => ({
    id,
    kind,
    url: `https://cdn.fellowa.test/${kind}/${id}.png`,
    isCurrent,
    createdAt: '2026-12-06T10:00:00.000Z',
  })
  // Newest first; 8 is the current cover.
  const covers = [image(9, 'cover'), image(8, 'cover', true), image(7, 'cover')]

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:https://fellowa.test/preview')
    URL.revokeObjectURL = vi.fn()
    profileActions.listOwnImagesAction.mockImplementation(
      async (_viewerId: number, kind: 'avatar' | 'cover') => ({
        ok: true,
        data: kind === 'cover' ? covers : [image(3, 'avatar', true)],
      })
    )
  })
  afterEach(() => {
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  async function openCover() {
    const user = userEvent.setup()
    renderPage('owner', own)
    await user.click(page().getByRole('button', { name: 'Edit cover' }))
    await coverSection().findAllByRole('button', { name: /^Cover preview \d$/ })
    return user
  }

  it('shows each gallery newest first, the current image selected', async () => {
    await openCover()

    const tiles = coverSection().getAllByRole('button', {
      name: /^Cover preview \d$/,
    })
    expect(tiles.map((tile) => tile.querySelector('img')?.src)).toEqual([
      'https://cdn.fellowa.test/cover/9.png',
      'https://cdn.fellowa.test/cover/8.png',
      'https://cdn.fellowa.test/cover/7.png',
    ])
    expect(tiles.map((tile) => tile.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(
      await avatarSection().findByRole('button', {
        name: /^Profile picture preview \d$/,
        pressed: true,
      })
    ).toBeVisible()
    expect(profileActions.listOwnImagesAction).toHaveBeenCalledWith(4, 'cover')
    expect(profileActions.listOwnImagesAction).toHaveBeenCalledWith(4, 'avatar')
  })

  it('stages a picked image and makes it current on save', async () => {
    profileActions.setOwnCurrentImageAction.mockResolvedValue({
      ok: true,
      data: image(7, 'cover', true),
    })
    const user = await openCover()

    const tiles = coverSection().getAllByRole('button', {
      name: /^Cover preview \d$/,
    })
    await user.click(tiles[2]!)
    expect(tiles[2]).toHaveAttribute('aria-pressed', 'true')
    expect(tiles[1]).toHaveAttribute('aria-pressed', 'false')
    expect(profileActions.setOwnCurrentImageAction).not.toHaveBeenCalled()
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(
      profileActions.setOwnCurrentImageAction
    ).toHaveBeenCalledExactlyOnceWith(4, 7)
    expect(profileActions.uploadOwnImageAction).not.toHaveBeenCalled()
    expect(profileActions.deleteOwnImageAction).not.toHaveBeenCalled()
    expect(publish.refresh).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('removes a tile at once and deletes the image on save', async () => {
    profileActions.deleteOwnImageAction.mockResolvedValue({
      ok: true,
      data: null,
    })
    const user = await openCover()

    await user.click(
      coverSection().getAllByRole('button', { name: /^Remove image \d$/ })[1]!
    )
    // The current one went: nothing is selected, and nothing is sent yet.
    const tiles = coverSection().getAllByRole('button', {
      name: /^Cover preview \d$/,
    })
    expect(tiles).toHaveLength(2)
    expect(
      coverSection().queryByRole('button', {
        name: /^Cover preview \d$/,
        pressed: true,
      })
    ).toBeNull()
    expect(profileActions.deleteOwnImageAction).not.toHaveBeenCalled()
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(profileActions.deleteOwnImageAction).toHaveBeenCalledExactlyOnceWith(
      4,
      8
    )
    expect(profileActions.setOwnCurrentImageAction).not.toHaveBeenCalled()
    expect(publish.refresh).toHaveBeenCalledOnce()
  })

  it('uploads a staged file, which becomes current', async () => {
    profileActions.uploadOwnImageAction.mockResolvedValue({
      ok: true,
      data: image(10, 'cover', true),
    })
    const user = await openCover()

    const input = document.querySelector<HTMLInputElement>(
      '[role="dialog"] input[type="file"]'
    )
    await user.upload(
      input!,
      new File([new Uint8Array([1, 2, 3])], 'cover.png', { type: 'image/png' })
    )
    const tiles = coverSection().getAllByRole('button', {
      name: /^Cover preview \d$/,
    })
    expect(tiles).toHaveLength(4)
    expect(tiles[0]).toHaveAttribute('aria-pressed', 'true')
    expect(tiles[0]!.querySelector('img')?.src).toBe(
      'blob:https://fellowa.test/preview'
    )
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(profileActions.uploadOwnImageAction).toHaveBeenCalledExactlyOnceWith(
      4,
      'cover',
      expect.any(FormData)
    )
    // The upload is current already: no switch is sent.
    expect(profileActions.setOwnCurrentImageAction).not.toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(
      'blob:https://fellowa.test/preview'
    )
  })

  it('names each tile and its remove control by place', async () => {
    await openCover()

    expect(
      coverSection().getByRole('button', { name: 'Cover preview 2' })
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      coverSection().getByRole('button', { name: 'Remove image 3' })
    ).toBeVisible()
  })

  it('drops a file whose upload got no answer and re-reads the gallery', async () => {
    profileActions.uploadOwnImageAction.mockResolvedValue({
      ok: false,
      isNetworkError: true,
    })
    const user = await openCover()
    const reads = profileActions.listOwnImagesAction.mock.calls.length

    await user.upload(
      document.querySelector<HTMLInputElement>(
        '[role="dialog"] input[type="file"]'
      )!,
      new File([new Uint8Array([1, 2, 3])], 'cover.png', { type: 'image/png' })
    )
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'The image was not saved. Try again.'
    )
    // A retry cannot send the same file twice.
    expect(
      coverSection().getAllByRole('button', { name: /^Cover preview \d$/ })
    ).toHaveLength(3)
    expect(
      profileActions.listOwnImagesAction.mock.calls.length
    ).toBeGreaterThan(reads)
  })

  it('offers no upload at 5 images until one is removed', async () => {
    profileActions.listOwnImagesAction.mockImplementation(
      async (_viewerId: number, kind: 'avatar' | 'cover') => ({
        ok: true,
        data:
          kind === 'cover'
            ? [5, 4, 3, 2, 1].map((id) => image(id, 'cover', id === 5))
            : [],
      })
    )
    const user = await openCover()

    const upload = coverSection().getByRole('button', {
      name: 'Upload your own image',
    })
    expect(upload).toHaveAttribute('aria-disabled', 'true')
    await user.click(
      coverSection().getAllByRole('button', { name: /^Remove image \d$/ })[4]!
    )
    expect(upload).toHaveAttribute('aria-disabled', 'false')
  })

  it('discards picks and removals on cancel', async () => {
    const user = await openCover()

    await user.click(
      coverSection().getAllByRole('button', { name: /^Cover preview \d$/ })[0]!
    )
    await user.click(
      coverSection().getAllByRole('button', { name: /^Remove image \d$/ })[2]!
    )
    await user.click(dialog().getByRole('button', { name: 'Cancel' }))
    await user.click(page().getByRole('button', { name: 'Edit cover' }))

    const tiles = await coverSection().findAllByRole('button', {
      name: /^Cover preview \d$/,
    })
    expect(tiles).toHaveLength(3)
    expect(tiles[1]).toHaveAttribute('aria-pressed', 'true')
    expect(profileActions.setOwnCurrentImageAction).not.toHaveBeenCalled()
    expect(profileActions.deleteOwnImageAction).not.toHaveBeenCalled()
  })

  it('keeps what was saved and says so when a later step fails', async () => {
    profileActions.deleteOwnImageAction.mockResolvedValue({
      ok: true,
      data: null,
    })
    profileActions.setOwnCurrentImageAction.mockResolvedValue({
      ok: false,
      status: 404,
      code: 'USER_IMAGE_NOT_FOUND',
    })
    const user = await openCover()

    await user.click(
      coverSection().getAllByRole('button', { name: /^Cover preview \d$/ })[2]!
    )
    await user.click(
      coverSection().getAllByRole('button', { name: /^Remove image \d$/ })[0]!
    )
    await user.click(dialog().getByRole('button', { name: 'Save changes' }))

    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'This image no longer exists. Choose another.'
    )
    expect(profileActions.deleteOwnImageAction).toHaveBeenCalledWith(4, 9)
    expect(profileActions.setOwnCurrentImageAction).toHaveBeenCalledWith(4, 7)
    expect(publish.refresh).toHaveBeenCalledOnce()
  })

  it('says when a gallery could not be read', async () => {
    profileActions.listOwnImagesAction.mockResolvedValue({
      ok: false,
      status: 500,
    })
    const user = userEvent.setup()
    renderPage('owner', own)
    await user.click(page().getByRole('button', { name: 'Edit cover' }))

    expect(await coverSection().findByRole('alert')).toHaveTextContent(
      'Your images could not be loaded.'
    )
  })
})
