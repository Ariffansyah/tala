"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOwner } from "@/lib/owner";

export function SiteNav({ code }: { code?: string }) {
  const path = usePathname();
  const owner = useOwner(code ?? "");
  const room = `/room/${code}`;
  const links = [
    ...(code ? [[room, "Map"], [`${room}/walk`, "Walk the room"]] : []),
    ...(code && owner ? [[`${room}/desk`, "Front desk"]] : []),
    ["/guide", "How to use"],
  ];

  return (
    <>
      {code && (
        <button type="button" popoverTarget="site-nav" className="nav-toggle">
          <svg
            viewBox="0 0 16 12"
            aria-hidden="true"
            className="w-4 fill-none stroke-accent stroke-[1.5]"
          >
            <path d="M0 3h16M5 9h11" />
          </svg>
          Menu
        </button>
      )}
      <nav
        id="site-nav"
        aria-label="Main"
        popover={code ? "auto" : undefined}
        className="site-nav brand"
      >
        {links.map(([href, label]) =>
          href === path ? (
            <span key={href} aria-current="page">
              {label}
            </span>
          ) : (
            <Link key={href} href={href}>
              {label}
            </Link>
          )
        )}
        {code && (
          <button
            type="button"
            popoverTarget="site-nav"
            popoverTargetAction="hide"
            className="btn md:hidden"
          >
            Close
          </button>
        )}
      </nav>
    </>
  );
}
