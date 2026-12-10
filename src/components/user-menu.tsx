"use client";

import { startTransition } from "react";
import Link from "next/link";
import { LogOut, User } from "lucide-react";
import { signOutAction } from "@/lib/auth-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  name,
  email,
  image,
}: {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}) {
  const initial = (name ?? email ?? "?").charAt(0).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="flex cursor-pointer items-center gap-2 rounded-btn border border-card-border bg-card py-1 pl-1 pr-2.5 text-sm font-medium transition-colors hover:border-primary/40"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external Google avatar, not worth next/image config for this
          <img src={image} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[9rem] truncate sm:inline">{name ?? email}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
          {email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/account">
            <User size={14} />
            My Account
          </Link>
        </DropdownMenuItem>
        {/* Called directly: a submit button inside the menu would be unmounted
            by the menu closing before its form could be sent. */}
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => startTransition(() => signOutAction())}
        >
          <LogOut size={14} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
