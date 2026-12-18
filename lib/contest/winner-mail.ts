/** Address the production winner mail is sent from. */
export const CONTEST_WINNER_FROM = "contact@wildiatcg.com";

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
};

export type WinnerMail = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
};

/** Inline logo in the winner mail (`cid:`). */
export const CONTEST_WINNER_LOGO_CID = "wildia-logo";

const MAIL_BACKGROUND = "#0b0d0c";
const MAIL_TEXT = "#ffffff";

function envFlag(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

export type ContestDrawMailEnv = {
  VERCEL_ENV?: string;
  /** When true or 1, the winner mail is sent locally too (with SMTP_* set). */
  CONTEST_WINNER_MAIL?: string;
};

/**
 * The mail leaves the server on production, or locally when `CONTEST_WINNER_MAIL` is set
 * and `SMTP_*` is configured. A preview still draws without mailing anyone.
 */
export function contestDrawSendsMail(env: ContestDrawMailEnv): boolean {
  if (env.VERCEL_ENV === "production") return true;
  return envFlag(env.CONTEST_WINNER_MAIL);
}

/** Reads the slice of `process.env` that decides whether the draw sends mail. */
export function contestDrawMailEnvFrom(env: NodeJS.ProcessEnv): ContestDrawMailEnv {
  return {
    VERCEL_ENV: env.VERCEL_ENV,
    CONTEST_WINNER_MAIL: env.CONTEST_WINNER_MAIL,
  };
}

/** SMTP settings for the production mail. Missing or unusable settings send nothing. */
export function smtpConfigFrom(env: {
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
}): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim() ?? "";
  const user = env.SMTP_USER?.trim() ?? "";
  const password = env.SMTP_PASSWORD ?? "";
  const port = Number(env.SMTP_PORT);
  if (!host || !user || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return { host, port, user, password };
}

/** Nodemailer options: 465 TLS, 587 STARTTLS, other ports plain (e.g. Mailpit 54325). */
export function nodemailerTransportOptions(config: SmtpConfig) {
  const secure = config.port === 465;
  return {
    host: config.host,
    port: config.port,
    secure,
    ...(config.port === 587 ? { requireTLS: true as const } : {}),
    auth: { user: config.user, pass: config.password },
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Note sent to the drawn address. The code sits above the text: it is the Code avantage
 * to paste at signup or in the player profile. French is binding; English follows.
 */
export function contestWinnerMail(to: string, advantageCode: string): WinnerMail {
  const code = escapeHtml(advantageCode);
  const text = [
    advantageCode,
    "",
    "Vous avez été désigné parmi les inscrits du concours d'ouverture de WILDIA TCG.",
    "Copiez ce code avantage à l'inscription ou dans votre profil pour recevoir la carte unique « Gaterin oriental ». Il ne sert qu'une fois.",
    "",
    "You were drawn at random among the entries of the WILDIA TCG launch contest. Paste this advantage code when you sign up or in your profile to receive the unique card “Oriental sweetlips”. It works once.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:${MAIL_BACKGROUND};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${MAIL_BACKGROUND};">
    <tr>
      <td align="center" style="padding:40px 24px;">
        <img src="cid:${CONTEST_WINNER_LOGO_CID}" alt="WILDIA TCG" width="220" style="display:block;margin:0 auto 32px;border:0;height:auto;">
        <p style="margin:0 0 28px;font-family:Arial,Helvetica,sans-serif;font-size:28px;line-height:1.2;letter-spacing:0.16em;font-weight:700;color:${MAIL_TEXT};">${code}</p>
        <p style="margin:0;max-width:460px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:${MAIL_TEXT};">Vous avez été désigné au hasard parmi les inscrits du concours d'ouverture de WILDIA TCG.<br><br>Copiez ce code avantage à l'inscription ou dans votre profil pour recevoir la carte unique « Gaterin oriental ». Il ne sert qu'une fois.</p>
        <p style="margin:24px 0 0;max-width:460px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${MAIL_TEXT};">You were drawn at random among the entries of the WILDIA TCG launch contest. Paste this advantage code when you sign up or in your profile to receive the unique card “Oriental sweetlips”. It works once.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    from: `WILDIA TCG <${CONTEST_WINNER_FROM}>`,
    to,
    subject: "Vous avez gagné le concours d'ouverture WILDIA TCG",
    text,
    html,
  };
}
