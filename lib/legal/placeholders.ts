import { PUBLISHER } from "@/lib/legal/publisher";

const TOKEN = /\{\{\s*([^}]*?)\s*\}\}/g;
const PUBLISHER_PREFIX = "publisher.";

/** Replaces every `{{publisher.<key>}}` by its value; any other `{{…}}` throws an error naming the token. */
export function fillPlaceholders(text: string): string {
  return text.replace(TOKEN, (token, name: string) => {
    const key = name.startsWith(PUBLISHER_PREFIX) ? name.slice(PUBLISHER_PREFIX.length) : undefined;
    if (key === undefined || !Object.hasOwn(PUBLISHER, key)) {
      throw new Error(`Unknown legal placeholder: ${token}`);
    }
    return PUBLISHER[key as keyof typeof PUBLISHER];
  });
}
