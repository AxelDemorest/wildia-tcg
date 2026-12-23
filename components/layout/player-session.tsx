"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "@/i18n/navigation";
import { orWhenUnreadable } from "@/lib/async/or-when-unreadable";
import { readSessionUserId } from "@/lib/auth/browser-session";
import { accountExists, resolveMissingProfile } from "@/lib/auth/stale-session";
import { parseSnapshot, type EconomySnapshot } from "@/lib/economy/snapshot";
import { createClient } from "@/lib/supabase/client";
import { readMuteAmbiance } from "@/lib/profiles/ambiance";
import { tutorialIsPending } from "@/lib/tutorial/progress";

type Client = ReturnType<typeof createClient>;

/** What the header shows of the player's own profile. */
type HeaderProfile = {
  display_name: string | null;
  avatar_url: string | null;
};

/**
 * What the browser knows of the player. A field is `undefined` while it loads; `profile` and
 * `balance` are `null` when they are unreadable.
 */
export type PlayerSession =
  | { status: "loading" }
  | { status: "visitor" }
  | {
      status: "player";
      userId: string;
      profile: HeaderProfile | null | undefined;
      balance: EconomySnapshot | null | undefined;
      /** Whether the tutorial is still waiting; false when it cannot be read. */
      tutorialPending: boolean | undefined;
      /** Whether coming-soon mode is on and the player is the super administrateur. */
      seesComingSoonBanner: boolean | undefined;
      /** Whether the player asked to keep the ambiance track off; false when it cannot be read. */
      muteAmbiance: boolean | undefined;
    };

type PlayerData = {
  profile?: HeaderProfile | null;
  balance?: EconomySnapshot | null;
  tutorialPending?: boolean;
  seesComingSoonBanner?: boolean;
  muteAmbiance?: boolean;
};

type PlayerRefresh = {
  /** Reads the profile and the ambiance preference again, after a Server Action changed them. */
  refreshProfileSettings: () => Promise<void>;
  /** Reads the balance again, after a Server Action spent or granted coins. */
  refreshBalance: () => Promise<void>;
};

const PlayerSessionContext = createContext<PlayerSession>({ status: "loading" });
const PlayerRefreshContext = createContext<PlayerRefresh | null>(null);

export function usePlayerSession(): PlayerSession {
  return useContext(PlayerSessionContext);
}

export function usePlayerRefresh(): PlayerRefresh {
  const value = useContext(PlayerRefreshContext);
  if (!value) throw new Error("usePlayerRefresh must be used within PlayerSessionProvider");
  return value;
}

/** What the browser knows of the signed-in player on one card; a field is `undefined` while it loads. */
type PlayerCard = {
  /** What the player owns: 0 when it cannot be read. */
  quantity: number | undefined;
  /** Whether the player has an open report on the card: false when it cannot be read. */
  hasOpenReport: boolean | undefined;
  /** Shows the report as open, after a successful report, without reading it again. */
  markReportOpen: () => void;
};

type CardRead = { userId: string; quantity: number; hasOpenReport: boolean };

const PlayerCardContext = createContext<PlayerCard | null>(null);

/** The quantity and the open-report state of the card of the enclosing `PlayerCardProvider`. */
export function usePlayerCard(): PlayerCard {
  const value = useContext(PlayerCardContext);
  if (!value) throw new Error("usePlayerCard must be used within PlayerCardProvider");
  return value;
}

/**
 * Reads once, for everything under it, what the signed-in player owns of a card (`user_cards`,
 * under RLS) and whether they have an open report on it (`has_open_card_report`, a boolean only).
 * Both are `undefined` while they load or when there is no player.
 */
export function PlayerCardProvider({ cardId, children }: { cardId: string; children: ReactNode }) {
  const session = usePlayerSession();
  const userId = session.status === "player" ? session.userId : null;
  const [read, setRead] = useState<(CardRead & { cardId: string }) | null>(null);

  useEffect(() => {
    if (!userId) return;
    const client = createClient();
    let active = true;
    void Promise.all([
      orWhenUnreadable(
        () => readCardQuantity(client, userId, cardId),
        0,
        logFailure("Owned quantity"),
      ),
      orWhenUnreadable(() => readHasOpenReport(client, cardId), false, logFailure("Open report")),
    ]).then(([quantity, hasOpenReport]) => {
      if (active) setRead({ userId, cardId, quantity, hasOpenReport });
    });
    return () => {
      active = false;
    };
  }, [userId, cardId]);

  const markReportOpen = useCallback(() => {
    setRead((current) => (current ? { ...current, hasOpenReport: true } : current));
  }, []);

  const value = useMemo<PlayerCard>(() => {
    const current = read?.userId === userId && read?.cardId === cardId ? read : null;
    return { quantity: current?.quantity, hasOpenReport: current?.hasOpenReport, markReportOpen };
  }, [read, userId, cardId, markReportOpen]);

  return <PlayerCardContext value={value}>{children}</PlayerCardContext>;
}

async function readCardQuantity(client: Client, userId: string, cardId: string): Promise<number> {
  const { data, error } = await client
    .from("user_cards")
    .select("quantity")
    .eq("user_id", userId)
    .eq("card_id", cardId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.quantity ?? 0;
}

async function readHasOpenReport(client: Client, cardId: string): Promise<boolean> {
  const { data, error } = await client.rpc("has_open_card_report", { p_card_id: cardId });
  if (error) throw new Error(error.message);
  return data === true;
}

async function readHeaderProfile(client: Client, userId: string): Promise<HeaderProfile | null> {
  const { data, error } = await client
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Whether Auth still knows the account; rejects when Auth cannot be reached. */
async function readAccountExists(client: Client): Promise<boolean> {
  return accountExists(() => client.auth.getUser());
}

async function readBalance(client: Client, userId: string): Promise<EconomySnapshot> {
  const { data, error } = await client.rpc("sync_user_economy", { p_user_id: userId });
  if (error) throw new Error(error.message);
  return parseSnapshot(data);
}

async function readTutorialPending(client: Client, userId: string): Promise<boolean> {
  const { data, error } = await client
    .from("player_tutorials")
    .select("completed_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return tutorialIsPending(data);
}

async function readSeesComingSoonBanner(client: Client): Promise<boolean> {
  const { data, error } = await client.rpc("sees_coming_soon_staff_banner");
  if (error) throw new Error(error.message);
  return data === true;
}

function logFailure(what: string) {
  return (error: unknown) => console.error(`${what} unreadable`, error);
}

/**
 * Reads the session and the player's data in the browser, directly from Supabase under the
 * player's session, so the server layout stays free of cookies and its pages can be cached
 * (docs/adr/0008). The session is read again on each navigation: a Server Action that signs the
 * player out or deletes the account ends on a redirect.
 */
export function PlayerSessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<({ userId: string } & PlayerData) | null>(null);

  const merge = useCallback((forUser: string, data: PlayerData) => {
    setLoaded((current) => ({
      ...(current?.userId === forUser ? current : { userId: forUser }),
      ...data,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    void readSessionUserId(() => createClient().auth.getSession(), logFailure("Session")).then(
      (id) => {
        if (active) setUserId(id);
      },
    );
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const client = createClient();
    let active = true;
    const apply = (data: PlayerData) => {
      if (active) merge(userId, data);
    };
    // The balance is read once the profile is known: a deleted account has no balance to read.
    void (async () => {
      const profile = await orWhenUnreadable<HeaderProfile | null | undefined>(
        () => readHeaderProfile(client, userId),
        undefined,
        logFailure("Header profile"),
      );
      if (!active) return;
      if (profile === null) {
        const state = await resolveMissingProfile({
          verifyAccountExists: () => readAccountExists(client),
          signOutLocal: async () => {
            await client.auth.signOut({ scope: "local" });
          },
          logError: logFailure("Account check"),
        });
        if (state === "visitor") {
          if (active) setUserId(null);
          return;
        }
      }
      if (profile === null) {
        // No profile row, whatever the account check said: there is no balance to read.
        apply({ profile, balance: null });
        return;
      }
      apply({ profile: profile ?? null });
      apply({
        balance: await orWhenUnreadable(
          () => readBalance(client, userId),
          null,
          logFailure("Balance"),
        ),
      });
    })();
    void orWhenUnreadable(
      () => readTutorialPending(client, userId),
      false,
      logFailure("Tutorial"),
    ).then((tutorialPending) => apply({ tutorialPending }));
    void orWhenUnreadable(
      () => readSeesComingSoonBanner(client),
      false,
      logFailure("Staff banner"),
    ).then((seesComingSoonBanner) => apply({ seesComingSoonBanner }));
    void orWhenUnreadable(
      () => readMuteAmbiance(client, userId),
      false,
      logFailure("Ambiance preference"),
    ).then((muteAmbiance) => apply({ muteAmbiance }));
    return () => {
      active = false;
    };
  }, [userId, merge]);

  const refresh = useMemo<PlayerRefresh>(
    () => ({
      refreshProfileSettings: async () => {
        if (!userId) return;
        const client = createClient();
        await Promise.all([
          readHeaderProfile(client, userId)
            .then((profile) => merge(userId, { profile }))
            .catch(logFailure("Header profile")),
          readMuteAmbiance(client, userId)
            .then((muteAmbiance) => merge(userId, { muteAmbiance }))
            .catch(logFailure("Ambiance preference")),
        ]);
      },
      refreshBalance: async () => {
        if (!userId) return;
        await readBalance(createClient(), userId)
          .then((balance) => merge(userId, { balance }))
          .catch(logFailure("Balance"));
      },
    }),
    [userId, merge],
  );

  const session = useMemo<PlayerSession>(() => {
    if (userId === undefined) return { status: "loading" };
    if (userId === null) return { status: "visitor" };
    const data = loaded?.userId === userId ? loaded : null;
    return {
      status: "player",
      userId,
      profile: data?.profile,
      balance: data?.balance,
      tutorialPending: data?.tutorialPending,
      seesComingSoonBanner: data?.seesComingSoonBanner,
      muteAmbiance: data?.muteAmbiance,
    };
  }, [userId, loaded]);

  return (
    <PlayerSessionContext value={session}>
      <PlayerRefreshContext value={refresh}>{children}</PlayerRefreshContext>
    </PlayerSessionContext>
  );
}
