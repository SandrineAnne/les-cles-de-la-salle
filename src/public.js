/* Données publiques datées. Chaque chiffre a sa source et son jour de lecture. */
(function (racine) {
  'use strict';
  const SCRUTINS = [{ j: '2027-04-11', nom: 'présidentielle, premier tour' }, { j: '2027-04-25', nom: 'présidentielle, second tour' }]; // Service-public.gouv.fr, lu le 27/12/2026
  const VEILLE = ['971', '972', '973', '975', '977', '978', '987']; // vote le samedi
  /* Tarifs lus dans des délibérations publiées par les communes. we = deux jours. null : non prévu ou non publié. */
  const AILLEURS = [
    { code: '01036', nom: 'Valromey-sur-Séran', salle: 'Salle polyvalente de Belmont', hj: 115, hw: 200, xj: 160, xw: 315, asso: 'Une gratuité par an', g: 'Aucune : dégâts par prélèvement', an: 'Tarifs 2027, hors chauffage', lien: 'https://valromey-sur-seran.fr/wp-content/uploads/sites/334/2026/12/DE_080_2026-Tarifs-de-location-des-salles.pdf' },
    { code: '26213', nom: 'Moras-en-Valloire', salle: 'Salle des fêtes', hj: null, hw: 300, xj: null, xw: 600, asso: '75 € deux fois par an, puis 200 €', g: '1 000 €', an: 'Septembre 2026', lien: 'https://moras-en-valloire.fr/wp-content/uploads/sites/882/2026/09/Decision-tarifs-location-salle-des-fetes-sept-2026.pdf' },
    { code: '60222', nom: 'Essuiles', salle: 'Salle des fêtes', hj: 90, hw: 250, xj: 180, xw: 500, asso: '', g: '', an: 'Juillet 2026', lien: 'https://essuiles.fr/fr/rb/2398619/deliberations-2026-9' },
    { code: '42202', nom: 'Saint-Barthélemy-Lestra', salle: 'Salle des fêtes, ménage compris', hj: null, hw: 300, xj: null, xw: 600, asso: 'Une gratuité par an', g: '1 000 €', an: 'Septembre 2026', lien: 'http://www.saintbarthelemylestra.fr/fr/information/66787/deliberations-2026' },
    { code: '38357', nom: 'Saint-André-le-Gaz', salle: 'Foyer municipal', hj: null, hw: 200, xj: null, xw: null, asso: 'Gratuit', g: '400 €', an: 'Tarifs 2027 ; 250 € l’hiver', lien: 'https://saintandrelegaz.fr/deliberations-de-cm-seance-du-17-novembre-2026/del-2026-75-revision-des-tarifs-locations-de-salles-communales-et-modification-du-reglement-interieur-et-du-contrat-de-location-2/' },
    { code: '64519', nom: 'Serres-Castet', salle: 'Salle festive du Luy', hj: 130, hw: 220, xj: null, xw: null, asso: '', g: '930 €', an: 'Tarifs 2027', lien: 'https://serres-castet.dematdoc.eu/repository/2026/11/P8234_261116082836_8235.pdf' },
    { code: '32454', nom: 'Traversères', salle: 'Salle des fêtes', hj: 30, hw: 60, xj: 150, xw: 300, asso: '', g: '', an: 'Octobre 2026', lien: 'http://www.traverseres.fr/fr/information/66801/2026' }];
  /* Buvette : l'heure fixée par le préfet. Ajouter un département demande de lire son arrêté. */
  const HORAIRES = { 45: { vu: 'l’arrêté préfectoral du 22 mars 2023 réglementant les horaires des débits de boissons dans le Loiret', ferme: '1 heure du matin', tard: 5, article: 'article 9' } };
  /* Les territoires où une partie du droit diffère. L'avertissement s'affiche au choix de la commune et dans « Que faire si… ? ». */
  const PARTICULIERS = dep => /^(57|67|68)$/.test(dep) ? { titre: 'Moselle, Bas-Rhin, Haut-Rhin : un droit communal en partie propre', t: 'Certaines règles sur le conseil municipal et le maire y diffèrent (article L. 2541-1 du code général des collectivités territoriales). Le texte sur le prêt des salles, L. 2144-3, y a bien été appliqué par le juge : Haguenau, 30 mars 2023. Les modèles de délibération, d’arrêté et de convention n’ont pas été vérifiés pour ce droit : les faire relire avant de s’en servir.', lien: 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006391202/2004-02-24', nom: 'Article L. 2541-1' }
    : /^97/.test(dep) ? { titre: 'Outre-mer : des règles peuvent être adaptées', t: 'Les modèles de délibération, d’arrêté et de convention n’ont pas été vérifiés pour les adaptations propres à l’outre-mer : les faire relire avant de s’en servir.', lien: '', nom: '' } : null;
  const api = { PARTICULIERS, HORAIRES, SCRUTINS, VEILLE, AILLEURS }; racine.Public = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

