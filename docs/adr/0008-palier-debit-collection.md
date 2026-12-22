# Palier de farm lu sur le débit de collection

Le **Palier de farm** se lit sur le **Débit de collection** (pièces/heure que les espèces du classeur produiraient au facteur 1), hors **Multiplicateur global du farm** et hors **Facteur de palier**. Le palier ralentit ensuite le farm : si le palier suivait les pièces réellement créditées, franchir un seuil baisserait le crédit, le débit effectif retomberait sous le seuil, le palier serait perdu, et le joueur oscillerait. Le multiplicateur global reste un levier d’équipe : le changer ne fait monter ni descendre personne de palier.

**Considered options** : palier sur le crédit effectif déjà multiplié (rejeté — oscillation) ; palier sur le débit après multiplicateur global seulement (rejeté — un réglage d’équipe redistribuerait tous les paliers) ; ralentir seulement la part du débit au-dessus du seuil (rejeté — autre modèle que le facteur unique par palier).

**Consequences** : un joueur peut voir son crédit horaire baisser en franchissant un palier, le temps que sa collection rattrape le nouveau facteur ; les seuils restent des pièces/heure absolues, pour que le palier continue de mesurer la puissance économique de la collection si le catalogue grossit.
