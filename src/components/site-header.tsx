import Link from "next/link";
import { auth } from "@/auth";
import { signInWithGoogle } from "@/lib/auth-actions";
import { getUserDisplayName, getUserAccess } from "@/lib/supabase-users";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { GoogleIcon } from "@/components/google-icon";
import { AppContainer } from "@/components/app-container";
import { MobileNav } from "@/components/mobile-nav";

export async function SiteHeader() {
  const session = await auth();
  const displayName = session?.user ? await getUserDisplayName(session.user.id) : null;
  const hasFullAccess = session?.user ? (await getUserAccess(session.user.id)).hasAccess : false;

  const links = [
    { href: "/mock-tests", label: "Mock Tests" },
    { href: "/#pricing", label: hasFullAccess ? "Membership" : "Pricing" },
    { href: "/#guarantee", label: "Pass Guarantee" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header className="band sticky top-0 z-20 border-b border-card-border">
      <AppContainer className="flex h-16 items-center justify-between">
        <Link href="/" className="flex shrink-0 items-center whitespace-nowrap">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG logo, stays
              sharp at any zoom */}
          <img src="/logo-header-dark.svg" alt="Life in UK Mocks" className="h-8 w-auto sm:h-10" />
        </Link>
        <nav className="hidden items-center gap-8 whitespace-nowrap text-sm font-medium lg:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="relative py-1 text-muted-foreground transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:text-foreground hover:after:scale-x-100">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {session?.user ? (
            <UserMenu
              name={displayName}
              email={session.user.email}
              image={session.user.image}
            />
          ) : (
            <form action={signInWithGoogle}>
              <button
                type="submit"
                aria-label="Sign in with Google"
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-card-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:border-primary/40"
              >
                <GoogleIcon />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            </form>
          )}
          <MobileNav links={links} />
        </div>
      </AppContainer>
    </header>
  );
}
