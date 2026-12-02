/**
 * Applies `ensureVernacularNames` to every work entry and refreshes stored status flags.
 */
import { ensureVernacularNames, evaluateEntry } from "@/lib/cards/import/work-entry";
import { loadWorkFile, saveWorkFile } from "./lib/store";

const work = loadWorkFile();
let fixed = 0;
let stillScientific = 0;

for (const entry of Object.values(work.entries)) {
  const had = evaluateEntry(entry).flags.includes("name_is_scientific");
  ensureVernacularNames(entry);
  if (had && !evaluateEntry(entry).flags.includes("name_is_scientific")) fixed++;
  if (evaluateEntry(entry).flags.includes("name_is_scientific")) stillScientific++;
}

saveWorkFile(work);
console.log(`${fixed} fiche(s) renommée(s), ${stillScientific} encore avec titre scientifique.`);