/*
 * Champs rendus par les routes de lecture. Données fabriquées, aucun appel
 * réseau sortant.
 */
process.env.TRELLO_KEY = "k";
process.env.TRELLO_TOKEN = "t";
process.env.TRELLO_LIST_ID_SIG = "listeSig";
process.env.TRELLO_LIST_ID_BUG = "listeBug";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const store = require("../lib/store");

const JETON = "11111111-2222-4333-8444-555555555555";
const demande = { id: 1, type: "demande", cat: "[Demande] Contact mairie", notifyToken: JETON,
  desc: "Nom/prénom : Camille Essai\nRéponse : camille@essai.test · 0600000000" };
store.readSignals = async () => [demande];
store.readIdeas = async () => [{ id: 2, text: "Un banc", cat: "Autre", votes: 3, notifyToken: JETON }];

const com = (text) => ({ type: "commentCard", date: "2026-12-01T10:00:00Z", data: { text } });
axios.get = async (url) => {
  if (url.includes("/cards?")) return { data: [
    { id: "a", name: "[Signalement] Voirie", idList: "listeSig", dateLastActivity: "2026-12-01",
      desc: "Trou. +33 6 00 00 00 00, 0033600000000, +33 (0)6 00 00 00 00, 06 00 00 00 00, camille@essai.test",
      actions: [com("Réparé"), com("🔒 Rappeler Camille")] },
    { id: "b", name: "[Demande] Contact", idList: "listeSig", dateLastActivity: "2026-12-01", desc: demande.desc },
  ] };
  if (url.includes("/lists?")) return { data: [{ id: "listeSig", name: "À traiter" }] };
  if (url.includes("/lists/")) return { data: { idBoard: "tableau" } };
  throw new Error("appel réseau inattendu : " + url.split("?")[0]);
};

const app = require("../app");
let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server && server.close());

test("GET /signalements : route retirée", async () => {
  const r = await fetch(base + "/signalements");
  assert.equal(r.status, 404);
  assert.doesNotMatch(await r.text(), /Camille|essai\.test|0600000000/);
});

test("GET /admin/signals reste fermé sans connexion", async () => {
  assert.equal((await fetch(base + "/admin/signals")).status, 401);
});

test("GET /idees ne rend jamais notifyToken, mais rend l'idée", async () => {
  const j = await (await fetch(base + "/idees")).json();
  assert.equal(j.idees[0].text, "Un banc");
  assert.equal(j.idees[0].votes, 3);
  assert.ok(!JSON.stringify(j).includes(JETON));
});

test("GET /api/signalements : ni demande, ni coordonnées, ni note interne", async () => {
  const j = await (await fetch(base + "/api/signalements")).json();
  assert.equal(j.signalements.length, 1);
  assert.equal(j.signalements[0].desc.match(/\[tél\. masqué\]/g).length, 4);
  assert.match(j.signalements[0].desc, /\[email masqué\]/);
  assert.deepEqual(j.signalements[0].comments.map((c) => c.text), ["Réparé"]);
});
