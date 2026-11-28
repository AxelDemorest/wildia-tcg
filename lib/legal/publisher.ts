/**
 * Publisher of the site, injected in the legal documents through `{{publisher.<key>}}` tokens.
 * Single place to edit: replace each bracketed placeholder by the real value before launch.
 */
export const PUBLISHER = {
  name: "WILDIA TCG",
  legalForm: "[Forme juridique à compléter]",
  address: "[Adresse du siège à compléter]",
  siret: "[SIRET à compléter si applicable]",
  publicationDirector: "[Directeur de la publication à compléter]",
  contactEmail: "[E-mail de contact à compléter]",
  phone: "[Téléphone à compléter]",
  rgpdEmail: "[E-mail données personnelles à compléter]",
  contentReportEmail: "[E-mail de signalement de contenu à compléter]",
  host: "[Nom et adresse de l’hébergeur à compléter]",
  emailProvider: "[Prestataire d’envoi des e-mails transactionnels (SMTP) à compléter]",
  dataRegion: "[Régions d’hébergement de Supabase et de Vercel à compléter]",
  logRetention: "[Durée de conservation des journaux techniques à compléter]",
} as const;
