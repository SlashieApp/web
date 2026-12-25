import { afterEach, expect, it, vi } from 'vitest'

import { AnalyticsErrorBoundary } from './AnalyticsErrorBoundary'

const { capture } = vi.hoisted(() => ({ capture: vi.fn() }))
vi.mock('./capture', () => ({
  capture,
  getCurrentRoute: () => window.location.pathname,
}))
// The card has its own stories; its UI imports don't load in node.
vi.mock('@ui', () => ({ Button: () => null, StatusCard: () => null }))

afterEach(() => {
  vi.unstubAllGlobals()
})

/** FE-746: these crashes used to send the person Home, and were never recorded. */
it('records a crash on a signed-in page and leaves the person there', () => {
  const assign = vi.fn()
  vi.stubGlobal('window', { location: { pathname: '/account', assign } })

  new AnalyticsErrorBoundary({ children: null }).componentDidCatch(
    new Error('Cannot read name'),
    { componentStack: 'at AccountRestoreScreen' },
  )

  expect(capture).toHaveBeenCalledExactlyOnceWith('$exception', {
    route: '/account',
    error_message: 'Cannot read name',
    component_stack: 'at AccountRestoreScreen',
  })
  expect(assign).not.toHaveBeenCalled()
})
