"use server";

import { refresh } from "next/cache";
import { routing } from "@/i18n/routing";
import {
  runCreateAdvantageCode,
  runSetAdvantageCodeActive,
  type CreateAdvantageCodeResult,
  type SetAdvantageCodeActiveResult,
} from "@/lib/admin/advantage-codes";
import { setAdvantageCodeActive, writeAdvantageCode } from "@/server/admin/advantage-codes";
import { getStaffSession } from "@/server/auth/require-staff";

/** Read again by the action: the page's guard does not cover a POST. */
const getSession = () => getStaffSession(routing.defaultLocale);

/** Creates a Code avantage from the admin form. */
export async function createAdvantageCodeAction(
  _prev: CreateAdvantageCodeResult | null,
  formData: FormData,
): Promise<CreateAdvantageCodeResult> {
  return runCreateAdvantageCode(
    {
      code: formData.get("code"),
      usage: formData.get("usage"),
      rewardKind: formData.get("rewardKind"),
      coinAmount: formData.get("coinAmount"),
      cardIds: formData.getAll("cardId"),
      quantities: formData.getAll("quantity"),
    },
    { getSession, writeCode: writeAdvantageCode, refresh },
  );
}

/** Turns a Code avantage on or off. */
export async function setAdvantageCodeActiveAction(
  _prev: SetAdvantageCodeActiveResult | null,
  formData: FormData,
): Promise<SetAdvantageCodeActiveResult> {
  return runSetAdvantageCodeActive(
    { id: formData.get("id"), active: formData.get("active") },
    { getSession, setActive: setAdvantageCodeActive, refresh },
  );
}
