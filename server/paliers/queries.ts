import "server-only";

import type { AppLocale } from "@/i18n/routing";
import {
  collectionDebitPerHour,
  heldPaliers,
  palierName,
  visiblePalierTag,
  type FarmPalier,
} from "@/lib/economy/farm-paliers";
import { createServiceClient } from "@/lib/supabase/admin";
import { readTeamRole } from "@/lib/supabase/team-role";

type PalierRow = {
  id: number;
  threshold_coins_per_hour: number;
  factor: number;
  name_fr: string;
  name_en: string;
};

function mapPalier(row: PalierRow): FarmPalier {
  return {
    id: row.id,
    thresholdCoinsPerHour: row.threshold_coins_per_hour,
    factor: Number(row.factor),
    nameFr: row.name_fr,
    nameEn: row.name_en,
  };
}

export async function readFarmPaliers(): Promise<FarmPalier[]> {
  const { data, error } = await createServiceClient()
    .from("farm_paliers")
    .select("id, threshold_coins_per_hour, factor, name_fr, name_en")
    .order("id");
  if (error) throw new Error(error.message);
  return (data as PalierRow[]).map(mapPalier);
}

async function debitPerHourOf(userId: string): Promise<number> {
  const admin = createServiceClient();
  const { data, error } = await admin
    .from("user_cards")
    .select("quantity, cards(farm_rate_base)")
    .eq("user_id", userId)
    .gt("quantity", 0);
  if (error) throw new Error(error.message);
  const rate = (
    data as {
      quantity: number;
      cards: { farm_rate_base: number } | { farm_rate_base: number }[] | null;
    }[]
  ).reduce((sum, row) => {
    if (row.quantity <= 0) return sum;
    const card = Array.isArray(row.cards) ? row.cards[0] : row.cards;
    return sum + Number(card?.farm_rate_base ?? 0);
  }, 0);
  return collectionDebitPerHour(rate);
}

async function chosenPalierIdOf(userId: string): Promise<number | null> {
  const { data, error } = await createServiceClient()
    .from("player_palier_tags")
    .select("palier_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { palier_id: number | null } | null)?.palier_id ?? null;
}

export type OwnPalierChoice = {
  held: { id: number; name: string }[];
  chosenPalierId: number | null;
};

/** Held palier names and the stored choice, for the owner's settings. No debit, factor or next threshold. */
export async function getOwnPalierChoice(
  userId: string,
  locale: AppLocale,
): Promise<OwnPalierChoice> {
  const [paliers, debit, chosenPalierId] = await Promise.all([
    readFarmPaliers(),
    debitPerHourOf(userId),
    chosenPalierIdOf(userId),
  ]);
  const held = heldPaliers(debit, paliers);
  const stillHeld = held.some((palier) => palier.id === chosenPalierId);
  return {
    held: held.map((palier) => ({ id: palier.id, name: palierName(palier, locale) })),
    chosenPalierId: stillHeld ? chosenPalierId : null,
  };
}

export async function writeOwnPalierTag(userId: string, palierId: number | null): Promise<void> {
  const { error } = await createServiceClient().rpc("set_player_palier_tag", {
    p_user_id: userId,
    p_palier_id: palierId,
  });
  if (error) throw new Error(error.message);
}

type AuthorVisibility = {
  isPublic: boolean;
  isSuperAdmin: boolean;
};

async function visibilitiesOf(userIds: string[]): Promise<Map<string, AuthorVisibility>> {
  if (userIds.length === 0) return new Map();
  const admin = createServiceClient();
  const { data, error } = await admin.from("profiles").select("id, is_public").in("id", userIds);
  if (error) throw new Error(error.message);
  const roles = await Promise.all(
    userIds.map(async (id) => [id, await readTeamRole(admin, id)] as const),
  );
  const roleOf = new Map(roles);
  return new Map(
    (data as { id: string; is_public: boolean }[]).map((row) => [
      row.id,
      { isPublic: row.is_public, isSuperAdmin: roleOf.get(row.id) === "super_admin" },
    ]),
  );
}

/** The tag shown beside a pseudo on a profile surface. The owner always sees their own tag. */
export async function visiblePalierTagForProfile({
  profileId,
  viewerId,
  locale,
}: {
  profileId: string;
  viewerId: string | null;
  locale: AppLocale;
}): Promise<string | null> {
  const [paliers, debit, chosenPalierId, access] = await Promise.all([
    readFarmPaliers(),
    debitPerHourOf(profileId),
    chosenPalierIdOf(profileId),
    visibilitiesOf([profileId]),
  ]);
  const visibility = access.get(profileId);
  const isOwn = viewerId === profileId;
  return visiblePalierTag({
    chosenPalierId,
    debitPerHour: debit,
    paliers,
    locale,
    profileVisible: isOwn || Boolean(visibility?.isPublic),
    authorIsSuperAdmin: isOwn ? false : Boolean(visibility?.isSuperAdmin),
  });
}

/** Current visible tags of salon authors, keyed by author id. */
export async function salonPalierTags(
  authorIds: string[],
  locale: AppLocale,
): Promise<Map<string, string | null>> {
  const unique = [...new Set(authorIds)];
  const paliers = await readFarmPaliers();
  const visibilities = await visibilitiesOf(unique);
  const tags = new Map<string, string | null>();
  await Promise.all(
    unique.map(async (authorId) => {
      const [debit, chosenPalierId] = await Promise.all([
        debitPerHourOf(authorId),
        chosenPalierIdOf(authorId),
      ]);
      const visibility = visibilities.get(authorId);
      tags.set(
        authorId,
        visiblePalierTag({
          chosenPalierId,
          debitPerHour: debit,
          paliers,
          locale,
          profileVisible: Boolean(visibility?.isPublic),
          authorIsSuperAdmin: Boolean(visibility?.isSuperAdmin),
        }),
      );
    }),
  );
  return tags;
}
