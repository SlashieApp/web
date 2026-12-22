import { describe, expect, it } from 'vitest'

import { isSettingsSectionOpen, settingsSections } from './settingsSections'

const hrefs = (pathname: string, hasWorker: boolean) =>
  settingsSections(pathname, hasWorker).map((section) => section.href)

describe('settingsSections', () => {
  it('gives a worker all three, in the order of the account menu', () => {
    const all = ['/profile', '/account', '/billing']
    expect(hrefs('/profile', true)).toEqual(all)
    expect(hrefs('/account', true)).toEqual(all)
    expect(hrefs('/billing', true)).toEqual(all)
  })

  it('leaves Plan & billing out for a customer, who has no plan', () => {
    expect(hrefs('/profile', false)).toEqual(['/profile', '/account'])
    expect(hrefs('/zh-hk/account', false)).toEqual(['/profile', '/account'])
  })

  it('shows it to a customer who is on it', () => {
    const all = ['/profile', '/account', '/billing']
    expect(hrefs('/billing', false)).toEqual(all)
    expect(hrefs('/zh-hk/billing?checkout=cancelled', false)).toEqual(all)
  })

  it('takes nothing else from the menu', () => {
    expect(settingsSections('/profile', false).map(({ id }) => id)).toEqual([
      'profile',
      'account',
    ])
  })
})

describe('isSettingsSectionOpen', () => {
  it('reads the page in any language', () => {
    expect(isSettingsSectionOpen('/account', '/account')).toBe(true)
    expect(isSettingsSectionOpen('/zh-hk/account', '/account')).toBe(true)
    expect(isSettingsSectionOpen('/account?password=set', '/account')).toBe(
      true,
    )
  })

  it('does not take a public profile for Profile', () => {
    expect(isSettingsSectionOpen('/profile/abc', '/profile')).toBe(false)
  })
})
