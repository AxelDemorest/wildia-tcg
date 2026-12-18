import { describe, expect, it } from "vitest";
import {
  CONTEST_WINNER_FROM,
  contestDrawSendsMail,
  contestWinnerMail,
  nodemailerTransportOptions,
  smtpConfigFrom,
} from "@/lib/contest/winner-mail";

describe("contestDrawSendsMail", () => {
  it("sends on production or when local mail is explicitly enabled", () => {
    expect(contestDrawSendsMail({})).toBe(false);
    expect(contestDrawSendsMail({ VERCEL_ENV: "preview" })).toBe(false);
    expect(contestDrawSendsMail({ VERCEL_ENV: "development" })).toBe(false);
    expect(contestDrawSendsMail({ VERCEL_ENV: "production" })).toBe(true);
    expect(contestDrawSendsMail({ CONTEST_WINNER_MAIL: "true" })).toBe(true);
    expect(contestDrawSendsMail({ CONTEST_WINNER_MAIL: "1" })).toBe(true);
    expect(contestDrawSendsMail({ CONTEST_WINNER_MAIL: "false" })).toBe(false);
  });
});

describe("smtpConfigFrom", () => {
  it("refuses a missing or unusable setting", () => {
    expect(smtpConfigFrom({})).toBeNull();
    expect(
      smtpConfigFrom({
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: "0",
        SMTP_USER: "contact",
        SMTP_PASSWORD: "secret",
      }),
    ).toBeNull();
  });

  it("reads a complete setting", () => {
    expect(
      smtpConfigFrom({
        SMTP_HOST: " smtp.example.test ",
        SMTP_PORT: "587",
        SMTP_USER: " contact@wildiatcg.com ",
        SMTP_PASSWORD: "secret",
      }),
    ).toEqual({
      host: "smtp.example.test",
      port: 587,
      user: "contact@wildiatcg.com",
      password: "secret",
    });
  });
});

describe("nodemailerTransportOptions", () => {
  const base = { host: "smtp.example.test", user: "u", password: "p" };

  it("uses implicit TLS on 465 and STARTTLS on 587 only", () => {
    const on465 = nodemailerTransportOptions({ ...base, port: 465 });
    expect(on465.secure).toBe(true);
    expect("requireTLS" in on465).toBe(false);

    expect(nodemailerTransportOptions({ ...base, port: 587 })).toMatchObject({
      secure: false,
      requireTLS: true,
    });

    const mailpit = nodemailerTransportOptions({ ...base, port: 54325 });
    expect(mailpit.secure).toBe(false);
    expect("requireTLS" in mailpit).toBe(false);
  });
});

describe("contestWinnerMail", () => {
  it("puts the advantage code above white text on the app's dark background", () => {
    const mail = contestWinnerMail("winner@example.test", "WILD-TESTCODE");
    expect(mail.from).toBe(`WILDIA TCG <${CONTEST_WINNER_FROM}>`);
    expect(mail.to).toBe("winner@example.test");
    expect(mail.text.startsWith("WILD-TESTCODE")).toBe(true);
    expect(mail.text).toContain("Gaterin oriental");
    expect(mail.html).toContain("background:#0b0d0c");
    expect(mail.html).toContain("color:#ffffff");
    expect(mail.html).toContain("cid:wildia-logo");
    const codeAt = mail.html.indexOf("WILD-TESTCODE");
    const textAt = mail.html.indexOf("Vous avez été désigné");
    expect(codeAt).toBeGreaterThan(-1);
    expect(textAt).toBeGreaterThan(codeAt);
  });
});
