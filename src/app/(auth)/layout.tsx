import { AuthRouteShell } from './components/ui/AuthRouteShell'

// The language is in the request (`getRequestLocale`): a copy made at build
// time would be in English at `/zh-hk` too.
export const dynamic = 'force-dynamic'

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AuthRouteShell>{children}</AuthRouteShell>
}
