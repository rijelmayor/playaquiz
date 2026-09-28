import { LogoutButton } from "@/components/shared/LogoutButton";
import { BrandLogo } from "@/components/shared/BrandLogo";

type PortalKey = "/sales" | "/admin" | "/accounting" | "/production";

// Each portal gets its own colour + pictogram so it's identifiable at a
// glance on a small screen — no need to read text to know where you are.
const PORTAL_META: Record<PortalKey, { label: string; icon: string; accent: string; chipBg: string; chipText: string; chipRing: string }> = {
  "/sales": { label: "Sales", icon: "🎯", accent: "#f59e0b", chipBg: "bg-amber-50", chipText: "text-amber-800", chipRing: "ring-amber-300" },
  "/admin": { label: "Admin", icon: "🎛️", accent: "#6366f1", chipBg: "bg-indigo-50", chipText: "text-indigo-800", chipRing: "ring-indigo-300" },
  "/accounting": { label: "Accounting", icon: "🧮", accent: "#10b981", chipBg: "bg-emerald-50", chipText: "text-emerald-800", chipRing: "ring-emerald-300" },
  "/production": { label: "Production", icon: "🏭", accent: "#f43f5e", chipBg: "bg-rose-50", chipText: "text-rose-800", chipRing: "ring-rose-300" }
};

export function PortalShell({
  active,
  eyebrow,
  title,
  roleLabel,
  personName,
  children
}: {
  active: PortalKey;
  eyebrow: string;
  title: string;
  roleLabel: string;
  personName: string;
  children: React.ReactNode;
}) {
  const portal = PORTAL_META[active] ?? PORTAL_META["/sales"];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-slate-100">
      {/* Lightweight SVG decoration keeps the dashboard lively without images/assets. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg className="absolute -right-24 -top-24 h-72 w-72 text-amber-300/30" viewBox="0 0 300 300" fill="none">
          <circle cx="150" cy="150" r="105" stroke="currentColor" strokeWidth="18" />
          <circle cx="150" cy="150" r="58" stroke="currentColor" strokeWidth="7" />
          <path d="M150 18v264M18 150h264" stroke="currentColor" strokeWidth="4" strokeDasharray="10 14" />
        </svg>
        <svg className="absolute -bottom-28 -left-20 h-80 w-80 text-cyan-300/25" viewBox="0 0 320 320" fill="none">
          <path d="M20 230C85 80 165 300 300 72" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
          <circle cx="72" cy="116" r="20" fill="currentColor" />
          <circle cx="238" cy="188" r="13" fill="currentColor" />
        </svg>
        <div className="absolute left-1/3 top-24 h-20 w-20 rotate-12 rounded-3xl bg-fuchsia-300/15" />
        <div className="absolute right-1/4 bottom-20 h-14 w-14 rounded-full bg-emerald-300/20" />
      </div>

      {/* Thin portal-coloured accent line replaces the old full-height sidebar as the "which portal am I in" cue. */}
      <div className="h-1 w-full animate-shell-accent" style={{ background: `linear-gradient(90deg, ${portal.accent}, ${portal.accent}00, ${portal.accent})`, backgroundSize: "200% 100%" }} />

      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-gray-200 bg-white/90 px-3 py-2 backdrop-blur-sm sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="shrink-0 transition-transform duration-200 hover:scale-105">
            <BrandLogo compact />
          </div>
          <span className="hidden h-7 w-px bg-gray-200 sm:block" aria-hidden="true" />
          <div className={`flex shrink-0 items-center gap-1.5 rounded-full ${portal.chipBg} ${portal.chipText} px-2.5 py-1 text-xs font-semibold ring-1 ${portal.chipRing} sm:px-3 sm:text-sm`}>
            <span aria-hidden="true">{portal.icon}</span>
            <span>{portal.label}</span>
            <span className="relative ml-0.5 flex h-1.5 w-1.5" title="Live">
              <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-current opacity-40" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <p className="max-w-[40vw] truncate rounded-full bg-gray-50 px-2.5 py-1.5 text-[11px] text-gray-600 ring-1 ring-gray-200 sm:max-w-[220px] sm:px-3 sm:text-xs">
            {roleLabel} <span className="text-gray-300">·</span> {personName}
          </p>
          <LogoutButton />
        </div>
      </header>

      <main className="relative px-3 py-4 sm:px-5 sm:py-6 md:px-8 md:py-7">
        <div className="mx-auto w-full max-w-4xl">
          <p className="mb-1.5 truncate text-[11px] font-medium uppercase tracking-wider text-gray-500 sm:text-xs">
            {eyebrow}
          </p>
          <h1 className="mb-5 text-xl font-bold tracking-tight text-gray-900 sm:mb-6 sm:text-2xl">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
