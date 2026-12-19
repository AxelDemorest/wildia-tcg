"use client";

import { HelpIcon } from "@/components/ui/icons";
import { headerControlClass } from "@/components/layout/header-dropdown";
import { useTutorial } from "@/components/tutorial/tutorial-context";

export function TutorialLaunchButton({ label }: { label: string }) {
  const { start } = useTutorial();

  return (
    <button
      type="button"
      onClick={start}
      aria-label={label}
      title={label}
      className={`${headerControlClass} text-muted transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand`}
    >
      <HelpIcon className="size-5" />
    </button>
  );
}
