"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Header navigation for screens too narrow for the inline links. */
export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  return (
    // modal={false}: a scroll lock would fight the jump to /#pricing and /#guarantee.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Open menu"
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-btn border border-card-border bg-card transition-colors hover:bg-muted lg:hidden"
      >
        <Menu size={18} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 lg:hidden">
        {links.map((link) => (
          <DropdownMenuItem key={link.href} asChild className="cursor-pointer py-2.5">
            <Link href={link.href}>{link.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
