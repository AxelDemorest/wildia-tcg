import { SendIcon } from "@/components/ui/icons";

type Props = {
  value: string;
  onChange: (value: string) => void;
  action: (formData: FormData) => void;
  pending: boolean;
  locale: string;
  placeholder: string;
  sendLabel: string;
  /** The message of the last refusal, if any. */
  error: string | null;
};

/** The field and the button that send a message to the salon of the interface locale. */
export function SalonComposer({
  value,
  onChange,
  action,
  pending,
  locale,
  placeholder,
  sendLabel,
  error,
}: Props) {
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <input type="hidden" name="locale" value={locale} />
      <div className="flex items-center gap-2 rounded-md bg-black/45 px-2.5 py-1.5 shadow-[inset_0_0_0_1px_rgb(79_214_156_/_0.28),inset_0_10px_18px_rgb(0_0_0_/_0.45)] transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(79_214_156_/_0.7),inset_0_10px_18px_rgb(0_0_0_/_0.45)]">
        <input
          type="text"
          name="body"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="off"
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent px-1 py-1 text-xs text-white outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label={sendLabel}
          className="grid size-7 place-items-center rounded-md bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.2),0_0_14px_rgb(26_125_82_/_0.65)] disabled:opacity-60"
        >
          <SendIcon />
        </button>
      </div>
      {error && (
        <p className="px-1 text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
