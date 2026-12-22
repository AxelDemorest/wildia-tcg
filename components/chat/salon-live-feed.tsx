"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { usePlayerSession } from "@/components/layout/player-session";
import { SalonComposer } from "@/components/chat/salon-composer";
import { SalonEntryRow } from "@/components/chat/salon-entry";
import type { SalonPullLabels } from "@/components/chat/salon-pull-entry";
import { entriesAfterSend, realtimeInsertAction } from "@/lib/chat/feed";
import { mergeSalonEntries, type SalonEntry, type SalonLocale } from "@/lib/chat/salon";
import type { SalonSendErrorCode } from "@/lib/chat/send";
import { createClient } from "@/lib/supabase/client";
import {
  listSalonEntriesAction,
  sendSalonMessageAction,
  type SendSalonMessageState,
} from "@/server/actions/chat";

/** How far from the bottom (in px) a reader still counts as following the thread. */
const BOTTOM_TOLERANCE = 24;

type Props = {
  locale: SalonLocale;
  anonymousName: string;
  feedLabel: string;
  pullLabels: SalonPullLabels;
  /** The field to write with, for a signed-in player; a visitor sees `children` (the invitation to sign in). */
  composer: {
    placeholder: string;
    sendLabel: string;
    errors: Record<SalonSendErrorCode, string>;
  };
  children?: ReactNode;
};

/**
 * The thread of the salon and its field: the one component that holds the entries, fed by the
 * browser: the latest entries read when the connection opens, the messages of this locale as they
 * are sent (Realtime), and the message the player just sent. The page holds none of them, so it
 * can be cached.
 */
export function SalonLiveFeed({
  locale,
  anonymousName,
  feedLabel,
  pullLabels,
  composer,
  children,
}: Props) {
  const session = usePlayerSession();
  const [entries, setEntries] = useState<SalonEntry[]>([]);
  const [firstReadDone, setFirstReadDone] = useState(false);
  const [body, setBody] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const followsThread = useRef(true);

  const [state, formAction, pending] = useActionState<SendSalonMessageState, FormData>(
    async (previous, formData) => {
      const next = await sendSalonMessageAction(previous, formData);
      setEntries((current) => entriesAfterSend(current, next));
      if (next.ok) setBody("");
      return next;
    },
    null,
  );

  useEffect(() => {
    const supabase = createClient();
    let reading = false;
    let readAgain = false;
    // One read at a time: a request made while one runs triggers exactly one more when it ends.
    const catchUp = async () => {
      if (reading) {
        readAgain = true;
        return;
      }
      reading = true;
      try {
        do {
          readAgain = false;
          const latest = await listSalonEntriesAction(locale);
          setEntries((current) => mergeSalonEntries(current, latest));
        } while (readAgain);
      } catch {
        // The feed keeps what it has; the next message arrives by Realtime.
      } finally {
        reading = false;
        setFirstReadDone(true);
      }
    };

    // Read at once: the feed shows even if the websocket never opens.
    void catchUp();

    // A topic of its own per mount: a channel still closing is never taken back.
    const channel = supabase
      .channel(`salon:${locale}:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "salon_messages",
          filter: `salon_locale=eq.${locale}`,
        },
        (payload) => {
          const insert = realtimeInsertAction(payload.new, locale);
          if (insert.action === "add") {
            setEntries((current) => mergeSalonEntries(current, [insert.entry]));
            void catchUp();
          } else if (insert.action === "refetch") {
            // A pull arrives without its card: reading the latest entries brings it embedded.
            void catchUp();
          }
        },
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        // Catches up on what was sent while the socket was opening.
        void catchUp();
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [locale]);

  useEffect(() => {
    const log = logRef.current;
    if (log && followsThread.current) log.scrollTo({ top: log.scrollHeight });
  }, [entries]);

  function trackScroll() {
    const log = logRef.current;
    if (!log) return;
    followsThread.current = log.scrollHeight - log.scrollTop - log.clientHeight <= BOTTOM_TOLERANCE;
  }

  return (
    <>
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-busy={!firstReadDone}
        aria-label={feedLabel}
        onScroll={trackScroll}
        className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 py-3 [mask-image:linear-gradient(180deg,transparent,black_16px)] [scrollbar-width:thin]"
      >
        <ul className="flex flex-col gap-4">
          {entries.map((entry) => (
            <SalonEntryRow
              key={entry.id}
              entry={entry}
              locale={locale}
              anonymousName={anonymousName}
              pullLabels={pullLabels}
            />
          ))}
        </ul>
      </div>

      <div className="relative z-10 shrink-0 px-3 pb-3.5 pt-1">
        {session.status === "player" ? (
          <SalonComposer
            value={body}
            onChange={setBody}
            action={formAction}
            pending={pending}
            locale={locale}
            placeholder={composer.placeholder}
            sendLabel={composer.sendLabel}
            error={state && !state.ok ? composer.errors[state.error] : null}
          />
        ) : (
          session.status === "visitor" && children
        )}
      </div>
    </>
  );
}
