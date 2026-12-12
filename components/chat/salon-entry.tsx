import { SalonAvatar } from "@/components/chat/salon-avatar";
import { Link } from "@/i18n/navigation";
import type { SalonEntry } from "@/lib/chat/salon";

type Props = { entry: SalonEntry; anonymousName: string };

/** One text message of the salon: the avatar and the name of its author (a link to their page) over the body. */
export function SalonEntryRow({ entry, anonymousName }: Props) {
  const name = entry.authorName ?? anonymousName;

  return (
    <li className="flex gap-2.5">
      <SalonAvatar authorId={entry.authorId} name={name} avatarUrl={entry.authorAvatarUrl} />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">
          <Link href={`/players/${entry.authorId}`} className="hover:underline">
            {name}
          </Link>
        </p>
        <p className="whitespace-pre-wrap break-words text-xs leading-snug text-muted">
          {entry.body}
        </p>
      </div>
    </li>
  );
}
