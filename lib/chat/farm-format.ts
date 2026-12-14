/** The farm per hour of `quantity` cards, in the number format of the locale, with one decimal. */
export function formatFarmPerHour(farmPerHour: number, quantity: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(farmPerHour * quantity);
}
