/* Les lignes du modèle Grist, en JSON : la commune inventée à la date du jour, les données du Loiret, les sources. Lu par robot/modele.py. */
global.window = undefined;
const fs = require('fs'), z = require('zlib'), D = __dirname + '/../', S = require(D + 'grist/schema.js'), L = require(D + 'grist/liaison.js'), X = require(D + 'src/exemple.js'), R0 = require(D + 'src/reference.js');
const jour = process.argv[2], K = JSON.parse(fs.readFileSync(D + 'donnees/entete.json')), R = R0.fraicheur(R0.lire(z.inflateRawSync(fs.readFileSync(D + 'donnees/communes.bin')).toString()), jour), T = {};
// La commune inventée : les mêmes écritures que le bouton « Regarder avec une commune inventée », numérotées à partir de 1.
const invente = X.creer(jour); invente.vacances = R.vac.split('\n').map(l => l.split('\t')).filter(l => l[0] === R.dep['45'][2]).map(l => l.slice(1));
const vide = Object.fromEntries(L.ORDRE.map(t => [t, {}])), { A } = L.actions(vide, L.lignes(L.neuf(invente)), null, vide);
for (const [quoi, t, ids, cols] of A) { if (quoi !== 'BulkAddRecord' || T[t] || ids.some((n, i) => n !== -(i + 1))) throw Error('écriture inattendue : ' + quoi + ' ' + t); const refs = new Set(S.TABLES.find(x => x.id === t).cols.filter(c => /^Ref/.test(c.type)).map(c => c.id)); for (const c in cols) if (refs.has(c)) cols[c] = cols[c].map(v => Array.isArray(v) ? ['L', ...v.slice(1).map(Math.abs)] : v && Math.abs(v)); T[t] = cols; }
Object.assign(T, R0.departement(R, '45'));
const secondes = j => Date.parse(j) / 1000, F = [...K.sources, ['Fichier national réuni pour l’outil', 'Les clés de la salle, à partir des sources ci-dessus', 'Licence Ouverte 2.0', K.sources[0][3], 'Toutes les communes et leurs salles. L’outil le lit au moment de choisir la commune.', '']];
T.Sources_publiques = { Nom: F.map(x => x[0]), Producteur: F.map(x => x[1]), Licence: F.map(x => x[2]), Donnees_du: F.map(x => secondes(x[3])), Contenu: F.map(x => x[4]), Lien: F.map(x => x[5]), Fichier: F.map((x, i) => i === F.length - 1 ? ['L', 1] : null) };
process.stdout.write(JSON.stringify(T));
