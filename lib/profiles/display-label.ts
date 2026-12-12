/** The name shown for an account: its display name, else `fallback`. Never the e-mail. */
export function displayLabel(displayName: string | null | undefined, fallback: string): string {
  return displayName?.trim() || fallback;
}
