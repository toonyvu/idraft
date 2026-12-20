"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  id: number;
};

type NavLink = {
  label: string;
  href: string;
  isActive: (pathname: string) => boolean;
};

type NavSection = {
  title: string;
  links: NavLink[];
};

export default function TournamentSidebar({ id }: Props) {
  const pathname = usePathname() ?? "";
  const base = `/tournaments/${id}`;

  const sections: NavSection[] = [
    {
      title: "Tournament",
      links: [
        {
          label: "Overview",
          href: base,
          isActive: (p) => p === base,
        },
      ],
    },
    {
      title: "Teams",
      links: [
        {
          label: "Manage Teams",
          href: `${base}/teams/manage`,
          isActive: (p) => p.startsWith(`${base}/teams`),
        },
      ],
    },
    {
      title: "Matches",
      links: [
        {
          label: "All Matches",
          href: `${base}/matches`,
          isActive: (p) =>
            p.startsWith(`${base}/matches`) &&
            p !== `${base}/matches/create`,
        },
        {
          label: "Create Match",
          href: `${base}/matches/create`,
          isActive: (p) => p === `${base}/matches/create`,
        },
      ],
    },
  ];

  return (
    <nav className="flex h-full flex-col gap-8 px-4 py-8">
      <Link
        href="/tournaments"
        className="text-sm uppercase tracking-[0.2em] text-stone-500 transition-colors duration-100 hover:text-stone-200"
      >
        ← All Tournaments
      </Link>

      {sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-1">
          <h2 className="mb-2 border-b border-stone-800 pb-2 text-xs uppercase tracking-[0.3em] text-stone-500">
            {section.title}
          </h2>

          {section.links.map((link) => {
            const active = link.isActive(pathname);

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`border-l-2 px-3 py-2 text-lg transition-colors duration-100 ${
                  active
                    ? "border-blood bg-blood/20 text-stone-100"
                    : "border-transparent text-stone-400 hover:border-stone-600 hover:bg-stone-900 hover:text-stone-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
