export const headerDropdownClass =
  "header-dropdown-in absolute right-0 top-[calc(100%+0.625rem)] z-50 origin-top-right overflow-hidden rounded-xl border border-border bg-panel text-foreground shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)]";

/** Square control shared by the header's bell and profile photo, so they share one line. */
export const headerControlClass =
  "relative inline-grid size-9 shrink-0 place-items-center self-center overflow-hidden rounded-md bg-white/[0.04] p-0 leading-none";

type CloseProps = {
  label: string;
  onClick: () => void;
};

export function HeaderMenuClose({ label, onClick }: CloseProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-8 shrink-0 place-items-center rounded-md text-muted transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
      </svg>
    </button>
  );
}
