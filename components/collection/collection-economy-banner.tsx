import { getTranslations } from "next-intl/server";
import { CoinIcon } from "@/components/ui/icons";
import { Surface } from "@/components/ui/surface";
import { syncUserEconomy } from "@/server/economy/sync-balance";

type Props = { userId: string };

export async function CollectionEconomyBanner({ userId }: Props) {
  const t = await getTranslations("Economy");
  const economy = await syncUserEconomy(userId).catch(() => null);
  if (!economy) return null;

  const { balance, accrued } = economy;

  return (
    <Surface className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="flex items-center gap-3">
        <CoinIcon className="size-9" />
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{t("yourBalance")}</p>
          <p className="text-2xl font-extrabold tabular-nums text-white">
            {Math.floor(balance).toLocaleString()}{" "}
            <span className="text-sm font-medium text-muted">{t("currencyShort")}</span>
          </p>
        </div>
      </div>
      {accrued > 0 && (
        <p className="rounded-md bg-white/[0.04] px-3 py-1.5 text-sm font-semibold text-amber-300">
          {t("justFarmed", { amount: Math.floor(accrued) })}
        </p>
      )}
    </Surface>
  );
}
