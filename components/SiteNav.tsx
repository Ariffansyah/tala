"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOwner } from "@/lib/owner";
import { roomPath, SAMPLE_CODE } from "@/lib/readings";

export function SiteNav({ code }: { code?: string }) {
  const path = usePathname();
  const owner = useOwner(code ?? "");
  const room = roomPath(code ?? "");
  const real = code && code !== SAMPLE_CODE;
  const links = [
    ...(code ? [[room, "Map"]] : []),
    ...(real ? [[`${room}/walk`, "Walk the room"]] : []),
    ...(code ? [[`${room}/kiosk`, "Room screen"]] : []),
    ...(real && owner ? [[`${room}/desk`, "Front desk"]] : []),
    ["/guide", "How to use"],
  ];

  return (
    <>
      {code && (
        <button type="button" popoverTarget="site-nav" className="nav-toggle tag">
          <svg
            viewBox="0 0 16 12"
            aria-hidden="true"
            className="w-4 fill-none stroke-current stroke-[2.25]"
          >
            <path d="M0 2.5h16M5 9.5h11" />
          </svg>
          Menu
        </button>
      )}
      <nav id="site-nav" aria-label="Main" popover={code ? "auto" : undefined} className="site-nav">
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
