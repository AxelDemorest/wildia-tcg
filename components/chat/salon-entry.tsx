import { SalonAvatar } from "@/components/chat/salon-avatar";
import { SalonPullEntry, type SalonPullLabels } from "@/components/chat/salon-pull-entry";
import { Link } from "@/i18n/navigation";
import type { SalonEntry, SalonLocale } from "@/lib/chat/salon";

type Props = {
  entry: SalonEntry;
  locale: SalonLocale;
  anonymousName: string;
  pullLabels: SalonPullLabels;
};

/** One entry of the salon: a text (the author, a link to their page, over the body) or a mythic pull announcement. */
export function SalonEntryRow({ entry, locale, anonymousName, pullLabels }: Props) {
  if (entry.kind === "mythic_pull")
    return (
      <SalonPullEntry
        entry={entry}
        locale={locale}
        anonymousName={anonymousName}
        labels={pullLabels}
      />
    );

  const name = entry.authorName ?? anonymousName;

  return (
    <li className="flex gap-2.5">
      <SalonAvatar authorId={entry.authorId} name={name} avatarUrl={entry.authorAvatarUrl} />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">
          <Link href={`/players/${entry.authorId}`} className="hover:underline">
            {name}
          </Link>
          {entry.authorPalierTag ? (
            <span className="ml-1.5 font-medium text-secondary">{entry.authorPalierTag}</span>
          ) : null}
        </p>
        <p className="whitespace-pre-wrap break-words text-xs leading-snug text-muted">
          {entry.body}
        </p>
      </div>
    </li>
  );
}
