"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePlayerSession } from "@/components/layout/player-session";
import { Button } from "@/components/ui/button";
import {
  TutorialContext,
  type TutorialLabels,
} from "@/components/tutorial/tutorial-context";
import { usePathname, useRouter } from "@/i18n/navigation";
import { completeTutorialAction } from "@/server/actions/tutorial";
import {
  tutorialMayStartOn,
  tutorialStepIsOnPath,
  tutorialSteps,
  type TutorialStep,
} from "@/lib/tutorial/steps";

type Props = {
  labels: TutorialLabels;
  children: ReactNode;
};

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 8;
const MODAL_WIDTH = 320;
const TARGET_WAIT_MS = 2_000;
/** Breath between the page being there and the modal opening on it. */
const REVEAL_DELAY_MS = 150;
/** The zone counts as settled once it has not moved for this many frames. */
const STABLE_FRAMES = 4;
const SETTLE_MAX_MS = 1_200;
/** Matches `tutorial-dialog-out` in globals.css. */
const EXIT_MS = 160;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readTargetRect(target: string): Rect | null {
  const nodes = document.querySelectorAll(`[data-tour="${target}"]`);
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const style = window.getComputedStyle(node);
    if (style.visibility === "hidden" || style.display === "none") continue;
    return {
      top: box.top,
      left: box.left,
      width: box.width,
      height: box.height,
    };
  }
  return null;
}

function modalPosition(rect: Rect | null): { top: number; left: number } {
  const width = Math.min(MODAL_WIDTH, window.innerWidth - 24);
  if (!rect) {
    return {
      top: Math.max(24, (window.innerHeight - 220) / 2),
      left: Math.max(12, (window.innerWidth - width) / 2),
    };
  }
  const below = rect.top + rect.height + 12;
  const above = rect.top - 12;
  const left = Math.min(
    Math.max(12, rect.left),
    window.innerWidth - width - 12,
  );
  if (below + 200 < window.innerHeight) return { top: below, left };
  if (above > 220) return { top: Math.max(12, above - 200), left };
  return {
    top: Math.max(12, window.innerHeight - 220),
    left: Math.max(12, (window.innerWidth - width) / 2),
  };
}

export function TutorialProvider({ labels, children }: Props) {
  const session = usePlayerSession();
  const playerId = session.status === "player" ? session.userId : null;
  const autoStart = session.status === "player" && session.tutorialPending === true;
  const pathname = usePathname();
  const router = useRouter();
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => tutorialSteps(playerId), [playerId]);
  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const [closed, setClosed] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [place, setPlace] = useState({ top: 24, left: 12 });
  /** Step whose page and zone are on screen: the modal waits for it. */
  const [readyStepId, setReadyStepId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<number | null>(null);
  const autoIndex =
    autoStart && !closed && manualIndex === null && tutorialMayStartOn(pathname) ? 0 : null;
  const index = manualIndex ?? autoIndex;
  const running = index !== null;
  const step: TutorialStep | null = index === null ? null : (steps[index] ?? null);
  const visible =
    step !== null && readyStepId === step.id && tutorialStepIsOnPath(step, pathname);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const next = steps[nextIndex];
      if (!next) return;
      setClosed(false);
      setReadyStepId(null);
      setManualIndex(nextIndex);
      if (!tutorialStepIsOnPath(next, pathname)) router.push(next.href);
    },
    [pathname, router, steps],
  );

  const leaveThen = useCallback((then: () => void) => {
    if (leaveTimer.current !== null) return;
    setLeaving(true);
    leaveTimer.current = window.setTimeout(
      () => {
        leaveTimer.current = null;
        setLeaving(false);
        then();
      },
      prefersReducedMotion() ? 0 : EXIT_MS,
    );
  }, []);

  useEffect(
    () => () => {
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  const start = useCallback(() => {
    if (leaveTimer.current !== null) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
      setLeaving(false);
    }
    goToStep(0);
  }, [goToStep]);

  const finish = useCallback(() => {
    if (leaveTimer.current !== null) return;
    if (playerId) void completeTutorialAction();
    leaveThen(() => {
      setManualIndex(null);
      setClosed(true);
      setReadyStepId(null);
      setRect(null);
    });
  }, [leaveThen, playerId]);

  useEffect(() => {
    if (!step) return;
    if (!tutorialStepIsOnPath(step, pathname)) {
      router.push(step.href);
    }
  }, [pathname, router, step]);

  useLayoutEffect(() => {
    if (!step) return;
    if (!tutorialStepIsOnPath(step, pathname)) return;

    const stepId = step.id;
    let cancelled = false;
    let frame = 0;
    const started = performance.now();
    let foundAt: number | null = null;
    let lastTop = 0;
    let stableFrames = 0;

    function reveal(nextRect: Rect | null) {
      setRect(nextRect);
      setPlace(modalPosition(nextRect));
      setReadyStepId(stepId);
    }

    function measure(now: number) {
      if (cancelled || !step) return;
      const nextRect = readTargetRect(step.target);
      if (!nextRect) {
        if (now - started < TARGET_WAIT_MS) frame = window.requestAnimationFrame(measure);
        else reveal(null);
        return;
      }
      if (foundAt === null) {
        foundAt = now;
        lastTop = nextRect.top;
        document.querySelector(`[data-tour="${step.target}"]`)?.scrollIntoView({
          block: "center",
          inline: "nearest",
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
        frame = window.requestAnimationFrame(measure);
        return;
      }
      stableFrames = Math.abs(nextRect.top - lastTop) < 0.5 ? stableFrames + 1 : 0;
      lastTop = nextRect.top;
      const settled = stableFrames >= STABLE_FRAMES && now - foundAt >= REVEAL_DELAY_MS;
      if (settled || now - foundAt >= SETTLE_MAX_MS) {
        reveal(nextRect);
        return;
      }
      frame = window.requestAnimationFrame(measure);
    }

    frame = window.requestAnimationFrame(measure);
    const onWin = () => {
      const nextRect = readTargetRect(step.target);
      setRect(nextRect);
      setPlace(modalPosition(nextRect));
    };
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [pathname, step]);

  useEffect(() => {
    if (!running) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") finish();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, running]);

  useEffect(() => {
    if (visible) dialogRef.current?.focus({ preventScroll: true });
  }, [visible, index]);

  const copy = step ? labels.steps[step.id] : null;
  const guest = !playerId;
  const title = copy ? (guest && copy.guestTitle ? copy.guestTitle : copy.title) : "";
  const body = copy ? (guest && copy.guestBody ? copy.guestBody : copy.body) : "";
  const last = index !== null && index === steps.length - 1;
  const progress =
    index === null
      ? ""
      : labels.progress
          .replace("{current}", String(index + 1))
          .replace("{total}", String(steps.length));

  return (
    <TutorialContext.Provider value={{ start }}>
      {children}
      {visible && step && copy ? (
        <div
          key={step.id}
          className="tutorial-overlay fixed inset-0 z-[80]"
          data-state={leaving ? "closed" : "open"}
          role="presentation"
        >
          {rect ? (
            <div
              aria-hidden
              className="pointer-events-none absolute rounded-lg ring-2 ring-secondary"
              style={{
                top: rect.top - PAD,
                left: rect.left - PAD,
                width: rect.width + PAD * 2,
                height: rect.height + PAD * 2,
                boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.65)",
              }}
            />
          ) : (
            <div className="absolute inset-0 bg-black/65" aria-hidden />
          )}
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={bodyId}
            tabIndex={-1}
            data-state={leaving ? "closed" : "open"}
            className="tutorial-dialog absolute w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-white/10 bg-panel p-4 text-left shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)] outline-none"
            style={{ top: place.top, left: place.left }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              {progress}
            </p>
            <h2 id={titleId} className="mt-1 text-base font-bold text-white">
              {title}
            </h2>
            <p id={bodyId} className="mt-2 text-sm leading-relaxed text-white/75">
              {body}
            </p>
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={finish}
                className="text-sm font-medium text-muted transition hover:text-white"
              >
                {labels.skip}
              </button>
              <Button
                size="sm"
                onClick={() => {
                  if (last) finish();
                  else leaveThen(() => goToStep((index ?? 0) + 1));
                }}
              >
                {last ? labels.done : labels.next}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </TutorialContext.Provider>
  );
}
