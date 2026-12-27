import "server-only";

import { parseSalonEntry, type SalonEntry, type SalonLocale } from "@/lib/chat/salon";
import { createClient } from "@/lib/supabase/server";

/** Sends a message to the salon as the signed-in player; the RPC applies the rules and the limit. */
export async function sendSalonMessage(body: string, locale: SalonLocale): Promise<SalonEntry> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_salon_message", {
    p_body: body,
    p_locale: locale,
  });

  if (error) throw new Error(error.message);

  const entry = parseSalonEntry(data, locale);
  if (!entry) throw new Error("send_salon_message returned an unreadable row");
  return entry;
}
