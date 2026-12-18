import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import nodemailer from "nodemailer";
import {
  CONTEST_WINNER_LOGO_CID,
  contestWinnerMail,
  nodemailerTransportOptions,
  smtpConfigFrom,
} from "@/lib/contest/winner-mail";

/**
 * Sends the winner mail through the host SMTP. Throws `smtp_unconfigured` when the
 * settings are missing, and `smtp_failed` when the host refuses the message.
 * The address is not written to the log.
 */
export async function sendContestWinnerMail(to: string, advantageCode: string): Promise<void> {
  const config = smtpConfigFrom({
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
  });
  if (!config) throw new Error("smtp_unconfigured");

  const mail = contestWinnerMail(to, advantageCode);
  const logo = await readFile(path.join(process.cwd(), "assets/brand/header-logo.png"));
  const transport = nodemailer.createTransport(nodemailerTransportOptions(config));

  try {
    await transport.sendMail({
      from: mail.from,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      replyTo: mail.from,
      attachments: [
        {
          filename: "logo.png",
          content: logo,
          cid: CONTEST_WINNER_LOGO_CID,
        },
      ],
    });
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error("Admin contest: sending the winner mail failed.", code);
    throw new Error("smtp_failed");
  }
}
