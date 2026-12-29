/* Pignon sur rue : le journal de l'année.
   Vous pouvez modifier les textes : gardez les guillemets " autour de chacun, et ne changez pas les « id ».
     t : titre de l'article      p : paragraphes
   annees   : une édition par année, avec sa une et ses brèves.
   dossiers : articles répartis dans l'ordre sur la durée de la partie. */
window.JOURNAL = {
  titre: "Le Petit Pavé",
  sous: "Le journal de la ville et de ses commerces",
  annees: [
    {
      une: { t: "La ville se remet en selle", p: ["Samedi, la piste du canal a été ouverte aux cyclistes. À midi, on y faisait la queue pour passer le pont. « Je n’avais pas roulé depuis le lycée », sourit un habitant du quartier de la gare, juché sur le vélo de sa voisine.","Dans la rue commerçante, plusieurs enseignes se préparent à vendre des vélos remis en état. Toutes misent sur le même printemps. Toutes n’auront pas la même clientèle, ni le même atelier."] },
      breves: [
        { id: "a1-1", t: "Le lundi matin, les garages à vélos débordent", p: ["Devant la gare, plus une place après 8 h. Les abonnés du train viennent désormais à vélo, en tenue de bureau. Ils demandent des garde-boue, un bon éclairage et une réparation dans la journée."] },
        { id: "a1-2", t: "À la déchèterie, des vélos presque neufs", p: ["Un dérailleur tordu, une chambre à air percée : une bonne part des vélos jetés pourraient rouler. La déchèterie cherche des partenaires pour leur éviter la benne."] },
        { id: "a1-3", t: "Au marché, on compte avant d’acheter", p: ["Loyer, essence, courses : les familles rencontrées samedi disent toutes repousser les gros achats. « Du neuf ? Seulement si je ne trouve pas mieux d’occasion », résume une mère de trois enfants."] },
        { id: "a1-4", t: "Occasion ne veut pas dire sans garantie", p: ["Un commerçant voisin l’a appris à ses dépens : un professionnel qui vend un vélo d’occasion doit une garantie légale à son client. Il a remboursé un cadre fissuré. Le particulier qui vend le sien n’a pas les mêmes obligations."] },
        { id: "a1-5", t: "Un boîtier pour ausculter les batteries", p: ["Quelques minutes de branchement, et l’appareil indique ce qu’il reste de capacité à une batterie. Le lycée professionnel vient de s’en équiper. « Avant, on devinait. Maintenant, on imprime le résultat », explique l’enseignant."] },
        { id: "a1-6", t: "Trois pistes cyclables votées", p: ["Le conseil municipal a adopté le plan vélo à une courte majorité. Trois axes seront aménagés, et le centre passe à 30 km/h. L’opposition promet de revenir sur le projet si elle l’emporte aux prochaines élections."] }
      ]
    },
    {
      une: { t: "Le vélo n’est plus une affaire de passionnés", p: ["Il y a un an, on se connaissait tous. Aujourd’hui, des investisseurs visitent les locaux vides de la rue et les banques demandent des tableaux de chiffres. Le vélo remis en état est devenu un métier que d’autres veulent exercer.","Les premiers clients, eux, reviennent. Certains pour dire merci, d’autres avec une roue voilée. C’est souvent là, au comptoir, que se décide la suite."] },
      breves: [
        { id: "a2-1", t: "Batteries usagées : un texte à l’étude", p: ["Le projet obligerait les vendeurs de vélos électriques à reprendre et à faire recycler les batteries en fin de vie. Le calendrier n’est pas fixé. Les professionnels demandent qui paiera la collecte."] },
        { id: "a2-2", t: "Campagne électorale : chacun promet sa prime", p: ["Les trois candidats annoncent une aide à l’achat d’un vélo électrique. Aucun ne dit combien, ni quand. Une seule liste précise que les vélos d’occasion vendus par un professionnel y auraient droit."] },
        { id: "a2-3", t: "À 65 ans, ils découvrent l’assistance électrique", p: ["Le club de marche a acheté quatre vélos électriques et cherche des itinéraires sans côte. Ses membres veulent essayer avant d’acheter, comprendre la batterie et savoir qui appeler en cas de panne."] },
        { id: "a2-4", t: "L’annonce était belle, le vélo n’existait pas", p: ["De plus en plus de boutiques font rédiger leurs annonces par un logiciel. Le gain de temps est réel. Mais une enseigne a promis en ligne un modèle qu’elle n’avait jamais eu : personne n’avait relu le texte."] },
        { id: "a2-5", t: "Le caoutchouc se fait rare", p: ["La sécheresse a frappé les plantations d’hévéas. Les grossistes livrent les chambres à air au compte-gouttes et préviennent que la situation peut durer. Certains ateliers ont déjà commencé à réparer au lieu de remplacer."] },
        { id: "a2-6", t: "Emprunter coûte plus cher", p: ["Les banques de la place ont relevé leurs taux et examinent les dossiers de plus près. « Je finance ceux qui savent me dire combien ils vendront », prévient une conseillère. Les loyers des boutiques suivent la même pente."] }
      ]
    },
    {
      une: { t: "Après l’élan, le vélo fait ses comptes", p: ["Le compteur installé sur le pont du canal ne s’arrête plus. Pourtant, deux boutiques ont baissé le rideau cet hiver. « Il y avait du monde, mais il ne restait rien à la fin du mois », confie l’un des anciens gérants.","Celles qui tiennent ont toutes fait un choix : une clientèle, un savoir-faire, ou un service que l’on ne trouve pas ailleurs. La saison qui s’ouvre dira lesquelles avaient vu juste."] },
      breves: [
        { id: "a3-1", t: "Un carnet d’entretien dans le téléphone", p: ["Pièces changées, état de la batterie, date de la prochaine révision : tout s’affiche en scannant le cadre. Les clients peuvent transmettre le carnet à la revente. Ceux qui n’en proposent pas doivent désormais s’en expliquer."] },
        { id: "a3-2", t: "Mécaniciens : la course aux embauches", p: ["Les annonces restent affichées des mois devant les ateliers. Les salaires montent, et les bons mécaniciens choisissent leur employeur. Au lycée professionnel, tous les élèves de la dernière promotion avaient signé avant l’examen."] },
        { id: "a3-3", t: "« Pourquoi j’achèterais ? »", p: ["À la sortie de l’université, beaucoup préfèrent payer chaque mois un vélo entretenu et remplacé en cas de panne. Posséder les intéresse moins que rouler. Les parents, eux, continuent d’acheter."] },
        { id: "a3-4", t: "La ville achètera du réemploi", p: ["La nouvelle équipe municipale veut que ses services s’équipent en matériel remis en état quand c’est possible. En contrepartie, le budget des aides aux particuliers sera réexaminé chaque année."] },
        { id: "a3-5", t: "Batteries : la règle est écrite", p: ["Le texte est adopté. Les vendeurs devront reprendre les batteries usagées et financer leur recyclage. L’application se fera par étapes, et chaque atelier sera prévenu de sa date."] },
        { id: "a3-6", t: "« Vert », oui, mais prouvez-le", p: ["Une association de consommateurs a passé au crible les vitrines de la rue. Son constat : beaucoup de promesses écologiques, peu de preuves. Elle publiera la liste des enseignes qui montrent leurs chiffres."] }
      ]
    }
  ],
  dossiers: [
    { id: "d1", t: "Moins cher, et la conscience tranquille", p: ["Ils sont venus pour le prix : souvent 30 à 50 % de moins qu’un vélo neuf. Ils repartent en parlant de la planète. Dans la file d’attente de la bourse aux vélos, les deux raisons se mélangent, et personne ne s’excuse plus d’acheter d’occasion."] },
    { id: "d2", t: "En décembre, la rue s’endort", p: ["L’an dernier, les commerçants du cycle ont presque tout vendu entre le printemps et le début de l’automne. L’hiver, il a fallu tenir. Vendre plus loin ? Un vélo voyage dans un carton encombrant, coûte cher à expédier et arrive parfois cabossé."] },
    { id: "d3", t: "On s’arrache les vieux vélos", p: ["Aux enchères de samedi, un lot de vélos de ville est parti bien au-dessus de sa mise à prix. « Il y a peu, on me les donnait », soupire un réparateur. Reste à les remettre en état, puis à les vendre sans perdre d’argent."] },
    { id: "d4", t: "Le vélo électrique fait rêver, son prix beaucoup moins", p: ["Entre 2 000 et 4 000 € en vitrine : beaucoup de visiteurs regardent, puis repartent à pied. Au même moment, des entreprises rendent les vélos électriques loués pour leurs salariés à la fin des contrats. Ils ont peu roulé, et leurs propriétaires cherchent à qui les céder."] },
    { id: "d5", t: "La bonne affaire tombait en panne au premier virage", p: ["Acheté sur un parking, payé en liquide : le vélo d’un lecteur avait une batterie en fin de vie et un numéro de cadre effacé. « La prochaine fois, je veux une facture et quelqu’un derrière le comptoir. » Notre courrier déborde de récits semblables."] },
    { id: "d6", t: "Le neuf casse ses prix", p: ["Les entrepôts sont pleins et les grandes enseignes de sport affichent des remises toute l’année. Dans le même magasin, un nouveau rayon « seconde vie » vient d’ouvrir, avec des affiches jusque dans le tramway. Un client hésite : « À ce prix-là, je prends le neuf. »"] },
    { id: "d7", t: "Deux vélos, trois freins différents", p: ["Dans l’arrière-boutique, chaque vélo est une surprise. Une roue prévue en vingt minutes prend l’après-midi, faute de la bonne pièce. « Ce n’est pas le cadre qui coûte, c’est l’heure », dit le chef d’atelier en regardant la pendule."] },
    { id: "d8", t: "Elle vend un vélo, puis revoit son client six fois", p: ["Un antivol, une révision, une assurance contre le vol, la reprise de l’ancien vélo : cette commerçante d’une ville voisine a cessé de compter seulement ses ventes. « En hiver, c’est l’entretien qui paie le loyer. »"] },
    { id: "d9", t: "Un numéro gravé, et le vélo volé retrouve sa propriétaire", p: ["Le marquage du cadre a permis de rendre onze jours plus tard un vélo dérobé devant la piscine. Les professionnels doivent marquer les vélos qu’ils vendent. À la maison du vélo, on rappelle aussi que certaines aides locales acceptent l’occasion, à condition d’acheter chez un professionnel."] },
    { id: "d10", t: "Un chargeur introuvable, et tout s’arrête", p: ["Le moteur fonctionne, le cadre est impeccable. Mais le fabricant ne produit plus le chargeur, et aucun autre ne convient. Le vélo dort à l’atelier depuis deux mois. Le client, lui, rappelle que la garantie court toujours."] },
    { id: "d11", t: "Une étoile, et la vitrine se vide", p: ["Un frein mal réglé, une photo, un commentaire : en un week-end, la réputation d’un réparateur du quartier a basculé. Il a répondu, remboursé, réparé. Les clients relisent pourtant toujours le même avis."] },
    { id: "d12", t: "Le camping cherche quarante vélos, l’hôtel en voudrait dix", p: ["Ils ne passeront pas par la vitrine. Le directeur du camping veut un seul interlocuteur, une livraison avant l’été et un contrat d’entretien. L’hôpital, lui, prépare un plan de déplacement pour ses équipes de nuit."] }
  ]
};
