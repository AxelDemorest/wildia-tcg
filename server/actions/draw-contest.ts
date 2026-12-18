"use server";

import { randomInt } from "node:crypto";

import { refresh } from "next/cache";
import { routing } from "@/i18n/routing";
import { runDrawContestWinner, type DrawContestResult } from "@/lib/admin/draw-contest";
import { contestDrawMailEnvFrom, contestDrawSendsMail } from "@/lib/contest/winner-mail";
import {
  attachContestAdvantageCode,
  claimContestWinnerMail,
  listContestDrawEntries,
  readContestWinner,
  releaseContestWinnerMail,
  saveContestWinner,
  useChosenAdvantageCode,
} from "@/server/admin/contest-draw";
import { getStaffSession } from "@/server/auth/require-staff";
import { sendContestWinnerMail } from "@/server/contest/send-winner-mail";

/** Read again by the action: the page's guard does not cover a POST. */
const getSession = () => getStaffSession(routing.defaultLocale);

/** Draws one inscrit of the active contest, or sends the mail of a draw already stored. */
export async function drawContestWinnerAction(
  _prev: DrawContestResult | null,
  formData: FormData,
): Promise<DrawContestResult> {
  return runDrawContestWinner(formData.get("code"), {
    getSession,
    readWinner: readContestWinner,
    listEntries: listContestDrawEntries,
    saveWinner: saveContestWinner,
    useChosenCode: useChosenAdvantageCode,
    attachCode: attachContestAdvantageCode,
    sendsMail: contestDrawSendsMail(contestDrawMailEnvFrom(process.env)),
    claimMail: claimContestWinnerMail,
    releaseMail: releaseContestWinnerMail,
    sendMail: sendContestWinnerMail,
    refresh,
    randomIndex: (length) => randomInt(length),
  });
}
