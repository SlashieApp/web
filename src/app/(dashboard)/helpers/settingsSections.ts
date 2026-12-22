import { stripLocalePrefix } from '@/i18n/navigation'
import {
  type AccountNavItem,
  resolveAccountNavItems,
} from '@/ui/Header/account/accountNav.config'
import { isAccountTabActive } from '@/utils/appRoutes'

/** One section of the settings home; `id` and `label` are the menu's. */
export type SettingsSection = Pick<AccountNavItem, 'id' | 'label'> & {
  href: string
}

/** Whether `pathname`, in any language, is this section's page. */
export function isSettingsSectionOpen(pathname: string, href: string): boolean {
  return stripLocalePrefix(pathname.split('?')[0] || '/') === href
}

/**
 * The settings home's sections, in the account menu's order and by its rule:
 * a customer has no plan, so Plan & billing is a worker's. It shows to a
 * customer who is on it (from Pricing), so that they see where they are.
 */
export function settingsSections(
  pathname: string,
  hasWorker: boolean,
): SettingsSection[] {
  const withPlan = hasWorker || isSettingsSectionOpen(pathname, '/billing')
  return resolveAccountNavItems(withPlan).flatMap(({ id, label, href }) =>
    href && isAccountTabActive(href) ? [{ id, label, href }] : [],
  )
}
