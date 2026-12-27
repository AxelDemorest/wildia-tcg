import { CATALOG_GRID_CLASS } from "@/components/cards/catalog-grid-class";

const FILTER_ROWS = 6;
const CARD_TILES = 12;

/**
 * What the cached catalogue holds until the browser has read the address: placeholders for the
 * search, the filter and the grid, so no card outside the requested filter is ever shown.
 */
export function CatalogSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      <div className="mx-auto h-11 w-full max-w-xl animate-pulse rounded-lg bg-white/[0.04]" />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex w-full shrink-0 flex-col gap-2 lg:w-52">
          {Array.from({ length: FILTER_ROWS }, (_, index) => (
            <span key={index} className="block h-9 animate-pulse rounded-md bg-white/[0.04]" />
          ))}
        </div>
        <ul className={`${CATALOG_GRID_CLASS} min-w-0 flex-1`}>
          {Array.from({ length: CARD_TILES }, (_, index) => (
            <li key={index} className="aspect-[2/3] animate-pulse rounded-lg bg-white/[0.04]" />
          ))}
        </ul>
      </div>
    </div>
  );
}
