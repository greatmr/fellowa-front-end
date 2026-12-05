import { describe, expect, it } from 'vitest'

import { usernameLink, usernameLinkPrefix } from './username-link'

describe('usernameLink (FQ-37)', () => {
  it('is the origin and the alias, without a doubled slash', () => {
    expect(usernameLink('https://fellowa.ir//', 'sara')).toEqual({
      display: 'fellowa.ir/sara',
      url: 'https://fellowa.ir/sara',
    })
  })

  it('keeps a development port in both forms', () => {
    expect(usernameLink('http://localhost:3000', 'sara')).toEqual({
      display: 'localhost:3000/sara',
      url: 'http://localhost:3000/sara',
    })
  })

  it('has nothing to copy without a configured origin', () => {
    expect(usernameLink(undefined, 'sara')).toEqual({
      display: '/sara',
      url: null,
    })
    expect(usernameLink('   ', 'sara').url).toBeNull()
  })
})

describe('usernameLinkPrefix', () => {
  it('is the host and a slash, from the configured origin', () => {
    expect(usernameLinkPrefix('https://fellowa.ir/')).toBe('fellowa.ir/')
  })

  it('is a bare slash without an origin, or with an invalid one', () => {
    expect(usernameLinkPrefix(undefined)).toBe('/')
    expect(usernameLinkPrefix('not a url')).toBe('/')
  })
})
