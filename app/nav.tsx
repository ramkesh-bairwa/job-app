"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Dashboard"],
  ["/run", "▶ Apply now"],
  ["/logins", "Logins"],
  ["/browser", "Browser"],
  ["/applications", "Applications"],
  ["/companies", "Companies"],
  ["/emails", "Emails"],
  ["/resources", "Resources"],
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="nav">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={path === href ? "on" : ""}>
          {label}
        </Link>
      ))}
      <a
        href="#"
        onClick={async (e) => {
          e.preventDefault();
          await fetch("/api/login", { method: "DELETE" });
          location.href = "/login";
        }}
      >
        Log out
      </a>
    </nav>
  );
}
