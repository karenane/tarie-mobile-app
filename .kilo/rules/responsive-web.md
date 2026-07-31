# Responsive Web Compatibility (Standing Rule)

This is a Vite + React + TypeScript web app. Every feature, screen, and change must be built so a fully responsive web version stays possible without ever requiring a separate rebuild later. Apply this automatically to all future work, not just the current task:

1. Prefer responsive-first React components and web-compatible libraries. If a native-only module or dependency is genuinely required, flag it and suggest a web-compatible fallback via conditional imports or platform checks, rather than silently breaking the web build.
2. Use responsive layout techniques (Tailwind responsive utilities, flexbox/grid, relative units like rem/%, viewport meta handling) instead of fixed pixel dimensions tied to one device size.
3. Keep business logic, state management, and data-fetching in platform-agnostic files, separate from platform-specific UI, so the same logic layer can power different responsive renderings.
4. Every new screen/component must remain usable and legible from small phone widths up to desktop/tablet widths.
5. Before adding any new dependency, check whether it has browser support; if not, flag it and propose an alternative or a conditional web fallback.

Treat this as a standing constraint for every future feature request, bug fix, or refactor in this repo — not a one-time reminder.
