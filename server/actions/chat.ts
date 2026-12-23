"use server";

import type { SalonEntry } from "@/lib/chat/salon";
import { runSendSalonMessage, type SendSalonMessageOutcome } from "@/lib/chat/send";
import { getUser } from "@/server/auth/require-user";
import { sendSalonMessage } from "@/server/chat/send";

type SendSalonMessageResult = SendSalonMessageOutcome<SalonEntry>;

/** The state of the form: nothing before the first send, then the result of the last one. */
export type SendSalonMessageState = SendSalonMessageResult | null;

/** Sends a message to the salon of the interface locale; the SQL function applies the limit. */
export async function sendSalonMessageAction(
  _previous: SendSalonMessageState,
  formData: FormData,
): Promise<SendSalonMessageResult> {
  return runSendSalonMessage(
    { body: formData.get("body"), locale: formData.get("locale") },
    {
      getUserId: async () => {
        const user = await getUser();
        return user?.id ?? null;
      },
      send: sendSalonMessage,
      logError: (error) => console.error("send_salon_message failed", error),
    },
  );
}
