import Link from "next/link";
import { HackOpsLogo } from "./logo";
import { Button } from "@/components/ui/primitives";
import { getSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";

export async function PublicNav() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <HackOpsLogo href="/" />
        <nav className="hidden items-center gap-7 text-[13px] font-medium text-ink-secondary md:flex">
          <Link href="/#capabilities" className="transition-colors hover:text-ink">
            Capabilities
          </Link>
          <Link href="/#roles" className="transition-colors hover:text-ink">
            Workspaces
          </Link>
          <Link href="/#workflows" className="transition-colors hover:text-ink">
            Lifecycle
          </Link>
          <Link href="/events" className="transition-colors hover:text-ink">
            Events
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {session ? (
            <Link href={ROLE_HOME[session.role]}>
              <Button size="sm" variant="accent">
                Open workspace
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Create account</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
