import {
  parsePalierCard,
  palierNeighborField,
  palierTableIsValid,
  type PalierCardInput,
  type PalierField,
} from "@/lib/admin/palier-values";
import { writeThenRefresh } from "@/lib/admin/save-setting";
import { SETTINGS_ROLE } from "@/lib/admin/setting-values";
import type { StaffSession } from "@/lib/auth/staff-session";
import type { FarmPalier } from "@/lib/economy/farm-paliers";

export type PalierWrite = {
  id: number;
  thresholdCoinsPerHour: number;
  factor: number;
  nameFr: string;
  nameEn: string;
  authorId: string;
  restoredFrom: number | null;
};

export type SavePalierDeps = {
  getSession: () => Promise<StaffSession | null>;
  readPaliers: () => Promise<FarmPalier[]>;
  writePalier: (write: PalierWrite) => Promise<void>;
  refresh: () => void;
};

export type PalierSaveResult =
  | { ok: true }
  | {
      ok: false;
      error: "forbidden" | "invalid" | "out_of_range" | "too_precise" | "failed";
      field?: PalierField;
    };

export async function runSavePalier(
  form: PalierCardInput & { id: unknown },
  deps: SavePalierDeps,
): Promise<PalierSaveResult> {
  const session = await deps.getSession();
  if (session?.role !== SETTINGS_ROLE) return { ok: false, error: "forbidden" };

  const id = typeof form.id === "string" && /^\d+$/.test(form.id) ? Number(form.id) : null;
  if (id === null) return { ok: false, error: "invalid" };

  const parsed = parsePalierCard(form);
  if (!parsed.ok) return parsed;

  let table: FarmPalier[];
  try {
    table = await deps.readPaliers();
  } catch {
    return { ok: false, error: "failed" };
  }

  const next = table.map((palier) =>
    palier.id === id
      ? {
          ...palier,
          thresholdCoinsPerHour: parsed.value.thresholdCoinsPerHour,
          factor: parsed.value.factor,
          nameFr: parsed.value.nameFr,
          nameEn: parsed.value.nameEn,
        }
      : palier,
  );
  if (!next.some((palier) => palier.id === id) || !palierTableIsValid(next)) {
    return { ok: false, error: "out_of_range", field: palierNeighborField(next, id) };
  }

  return writeThenRefresh(
    () =>
      deps.writePalier({
        id,
        ...parsed.value,
        authorId: session.id,
        restoredFrom: null,
      }),
    deps.refresh,
  );
}
