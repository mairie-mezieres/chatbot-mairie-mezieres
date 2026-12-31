/* « À qui appartient cette maison ? » : réponse directe, sans IA et sans aucun nom. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DIRECT_RULES, findDirectAnswer } = require("../lib/mel");
const { normalizeQuestion } = require("../lib/text");

const regle = q => (DIRECT_RULES.find(r => r.test(normalizeQuestion(q))) || {}).name;

test("les demandes de propriétaire trouvent la règle", () => {
  for (const q of [
    "Bonjour je cherche a qui appartient la maison au 345 rue du buisson",
    "À qui appartient ce terrain ?",
    "à qui appartient le mur au bord de la rue",
    "Qui est le propriétaire de la parcelle derrière chez moi ?",
    "Comment connaître le nom du propriétaire d'un terrain",
    "comment savoir qui est propriétaire d'une maison abandonnée",
    "je voudrais un extrait de matrice cadastrale",
    "obtenir un relevé de propriété"
  ]) assert.equal(regle(q), "proprietaire_bien", q);
});

test("les questions voisines gardent leur règle", () => {
  for (const q of [
    "Je suis propriétaire d'une maison, quelles aides pour rénover ?",
    "connaître les aides pour un propriétaire de logement",
    "à qui est destinée l'aide au logement",
    "trouver le propriétaire du chien perdu rue du bourg",
    "à qui appartient la voiture garée dans ma rue",
    "clôture en limite de propriété avec mon voisin",
    "demander un extrait d'acte de naissance",
    "taxe foncière propriétaire maison",
    "trouver la zone de ma parcelle"
  ]) assert.notEqual(regle(q), "proprietaire_bien", q);
  assert.equal(regle("demander un extrait d'acte de naissance"), "demarches_etatcivil");
});

test("la réponse ne promet ni formulaire, ni tarif, ni délai", () => {
  const a = findDirectAnswer(normalizeQuestion("à qui appartient cette maison"), []);
  assert.match(a, /donnée personnelle/);
  assert.match(a, /relevé de propriété/);
  assert.doesNotMatch(a, /cerfa|gratuit|€|euro|\d+ jours/i);
});
