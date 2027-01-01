"use client";

import { useRef } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

interface MenuLink {
  label: string;
  href: string;
}

interface LandingMenuProps {
  links: readonly MenuLink[];
  audienceLinks?: readonly MenuLink[];
  className?: string;
}

const ITEM = "min-h-11 cursor-pointer px-3 text-base";

export function LandingMenu({ links, audienceLinks, className }: LandingMenuProps) {
  const { t, text } = useI18n();
  const followedLink = useRef(false);

  function follow() {
    followedLink.current = true;
  }

  function keepScroll(event: Event) {
    if (followedLink.current) event.preventDefault();
    followedLink.current = false;
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button aria-label={t("Open menu")} className={cn("shrink-0", className)} size="icon" type="button" variant="ghost">
          <Menu aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56" onCloseAutoFocus={keepScroll}>
        {links.map(({ label, href }) => (
          <DropdownMenuItem asChild className={ITEM} key={href} onSelect={follow}>
            <Link href={href}>{text(label)}</Link>
          </DropdownMenuItem>
        ))}
        {audienceLinks && <DropdownMenuSeparator />}
        {audienceLinks?.map(({ label, href }) => (
          <DropdownMenuItem asChild className={ITEM} key={href} onSelect={follow}>
            <Link href={href}>{text(label)}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
