"use client";

import { HelpIcon } from "@/components/ui/icons";
import { headerControlClass } from "@/components/layout/header-dropdown";
import { usePlayerSession } from "@/components/layout/player-session";
import { useTutorial } from "@/components/tutorial/tutorial-context";

export function TutorialLaunchButton({ label }: { label: string }) {
  const { start } = useTutorial();
  // The steps depend on who is asking: the button waits for the browser to know, and for hydration.
  const sessionKnown = usePlayerSession().status !== "loading";

  return (
    <button
      type="button"
      onClick={start}
      disabled={!sessionKnown}
      aria-label={label}
      title={label}
      className={`${headerControlClass} text-muted transition disabled:cursor-wait hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand`}
    >
      <HelpIcon className="size-5" />
    </button>
  );
}
