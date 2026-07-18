"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { pad: "holes", label: "Holes" },
  { pad: "teams", label: "Teams" },
  { pad: "dashboard", label: "Live dashboard" },
  { pad: "correcties", label: "Correcties" },
  { pad: "export", label: "Export" },
];

export default function TochtTabs({ tochtId }: { tochtId: string }) {
  const pathname = usePathname();
  return (
    <nav className="tabs">
      {tabs.map((tab) => {
        const href = `/tochten/${tochtId}/${tab.pad}`;
        const actief = pathname.startsWith(href);
        return (
          <Link key={tab.pad} href={href} className={actief ? "actief" : ""}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
