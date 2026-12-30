import Link from "next/link";

const adminLinks = [
  { href: "/admin", label: "Tổng quan", key: "overview" },
  { href: "/admin/exercises", label: "Kho bài tập", key: "exercises" },
  { href: "/admin/templates", label: "Template", key: "templates" },
] as const;

export type AdminNavKey = (typeof adminLinks)[number]["key"] | "exercise-media";

export function AdminRouteLinks({ current }: { current: AdminNavKey }) {
  const normalizedCurrent = current === "exercise-media" ? "exercises" : current;

  return (
    <header className="rounded-[20px] border border-[#1F2329] bg-[#0E1014] px-3.5 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#C8F31D] text-[14px] font-black text-[#0A0B0D]">
            G
          </div>
          <div>
            <p className="text-[14px] font-black leading-none text-[#F9FAFB]">Gym Admin</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#8B919B]">Quản trị cá nhân</p>
          </div>
        </div>

        <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] p-1">
          {adminLinks.map((item) => {
            const isCurrent = item.key === normalizedCurrent;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`shrink-0 rounded-[10px] px-3.5 py-1.5 text-[12px] font-black transition ${
                  isCurrent ? "bg-[#C8F31D] text-[#0A0B0D]" : "text-[#9CA3AF] hover:text-[#F9FAFB]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/today"
          className="inline-flex min-h-[34px] items-center rounded-full border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#B6BBC4] transition hover:text-[#F9FAFB]"
        >
          ← Về App
        </Link>
      </div>
    </header>
  );
}
