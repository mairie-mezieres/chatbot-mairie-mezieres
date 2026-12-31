/*
 * Mail quotidien : signalements en attente comptés dans Trello, échecs de MEL
 * annoncés avec leur cause. Origine : mail du 30 décembre 2026 (82 signalements
 * « en attente » pour 6 réels, et une panne de MEL sans cause).
 * Aucun appel réseau : Redis (Upstash), Trello et Resend sont simulés.
 */
Object.assign(process.env, {
  RESEND_API_KEY: "k", DAILY_STATS_EMAIL: "test@example.invalid", CRON_SECRET: "s",
  UPSTASH_REDIS_REST_URL: "http://redis.invalid", UPSTASH_REDIS_REST_TOKEN: "t",
  REDIS_URL: "http://redis.invalid", REDIS_TOKEN: "t",
  TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_LIST_ID_SIG: "l1", TRELLO_LIST_ID_BUG: "",
  MISTRAL_API_KEY: "cle-secrete", ADMIN_PASSWORD: "mdp-test-admin"
});
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");

let appels, reponsesMistral, file, trelloKo, resendKo, mail;
const carte = (id, name, idList) => ({ id, name, idList, desc: "", dateLastActivity: "2026-12-01T00:00:00Z" });
const CARTES = [
  carte("a", "[Signalement] Voirie", "l1"), carte("b", "[Signalement] Eau", "l1"),
  carte("c", "[Signalement] Nid", "l2"), carte("d", "[Signalement] Banc", "l3"),
  carte("e", "[BUG] Écran", "l1"), carte("f", "[Demande] X", "l1")
];
axios.get = async (url) => {
  url = String(url);
  if (url.includes("api.trello.com")) {
    if (trelloKo) throw new Error("trello down");
    if (/\/lists\/l1/.test(url)) return { data: { idBoard: "b1" } };
    if (/\/lists\?/.test(url)) return { data: [{ id: "l1", name: "À traiter" }, { id: "l2", name: "En cours" }, { id: "l3", name: "Résolu" }] };
    return { data: CARTES };
  }
  if (url.includes("/lrange/") && url.includes(encodeURIComponent("mat:mel:echecs"))) return { data: { result: [...file] } };
  if (url.includes("/get/") && url.includes(encodeURIComponent("mat:signals")))
    return { data: { result: JSON.stringify(Array.from({ length: 82 }, (_, id) => ({ id }))) } };
  return { data: { result: null } };
};
axios.post = async (url, payload) => {
  url = String(url);
  if (url.includes("resend")) { if (resendKo) throw new Error("resend down"); mail = payload; return { data: {} }; }
  if (url.includes("mistral")) {
    appels++;
    const status = reponsesMistral.shift() || 429;
    if (status === 200) return { data: { choices: [{ message: { content: "Réponse de MEL" } }] } };
    throw Object.assign(new Error("Bearer cle-secrete"), { response: { status, data: { object: "error", message: "Requests rate limit exceeded" } } });
  }
  if (url.endsWith("/pipeline")) for (const [cmd, cle, a] of payload) {
    if (cle !== "mat:mel:echecs") continue;
    if (cmd === "RPUSH") file.push(a);
    if (cmd === "LTRIM") file = file.slice(Number(a));
  }
  return { data: [] };
};
const app = require("../app");
const { generateMelReply } = require("../lib/mel");
const { causeEchec, messageMistral } = require("../lib/mel-echecs");

async function envoyer() {
  const server = app.listen(0);
  await new Promise(r => server.once("listening", r));
  const r = await fetch(`http://127.0.0.1:${server.address().port}/cron/stats?key=s&force=1`);
  await r.text(); server.close();
  return r.status;
}
beforeEach(() => { appels = 0; reponsesMistral = []; file = []; trelloKo = resendKo = false; mail = null; });

// En premier : ensuite la lecture Trello est en cache pour 60 s.
test("Trello injoignable : le mail le dit, et n'annonce ni 0 ni 82", async () => {
  trelloKo = true;
  assert.equal(await envoyer(), 200);
  assert.match(mail.text, /Signalements : Trello illisible/);
  assert.doesNotMatch(mail.text, /Signalements : \d/);
});

test("seuls les signalements « à traiter » de Trello sont comptés", async () => {
  assert.equal(await envoyer(), 200);
  assert.match(mail.text, /Signalements : 2$/m);
  assert.doesNotMatch(mail.html, />82</);
  assert.doesNotMatch(mail.text, /PAS PU RÉPONDRE/, "aucun échec : pas de carte");
});

test("un échec de Mistral est annoncé avec sa cause, puis retiré après envoi", async () => {
  const q = "quelle est la couleur du ciel";
  const r = await generateMelReply(q, [{ role: "user", content: q }]);
  assert.equal(r.provider, "fallback");
  await new Promise(r => setImmediate(r));
  assert.deepEqual(file.map(x => JSON.parse(x)), [{ cause: "quota ou débit Mistral dépassé (HTTP 429)" }],
    "ni question, ni message brut");

  resendKo = true;
  assert.equal(await envoyer(), 500);
  assert.equal(file.length, 1, "un envoi raté garde l'échec pour le mail suivant");

  resendKo = false;
  await envoyer();
  assert.match(mail.text, /1 × quota ou débit Mistral dépassé/);
  assert.match(mail.html, /MEL n'a pas pu répondre/);
  assert.equal(file.length, 0);
});

test("un 429 passager est rattrapé par un seul nouvel essai", async () => {
  reponsesMistral = [429, 200];
  const q = "quel est le role du conseil";
  const r = await generateMelReply(q, [{ role: "user", content: q }]);
  assert.equal(r.reply, "Réponse de MEL");
  assert.equal(appels, 2);
  assert.equal(file.length, 0, "rattrapé : ce n'est pas un échec");
});

test("429 persistant : deux appels, pas plus ; clé refusée : un seul", async () => {
  for (const [status, attendu] of [[429, 2], [401, 1]]) {
    appels = 0; reponsesMistral = [status, status, status];
    const q = `question sans regle ${status}`;
    assert.equal((await generateMelReply(q, [{ role: "user", content: q }])).provider, "fallback");
    assert.equal(appels, attendu, `HTTP ${status}`);
  }
});

test("le message de Mistral est lu où il se trouve", () => {
  assert.equal(messageMistral({ response: { data: { message: "Requests rate limit exceeded" } } }), "Requests rate limit exceeded");
  assert.equal(messageMistral({ response: { data: { detail: "Unauthorized" } } }), "Unauthorized");
  assert.equal(messageMistral(new Error("timeout")), "");
});

test("chaque type de panne a sa cause", () => {
  assert.match(causeEchec({ response: { status: 401 } }), /clé/);
  assert.match(causeEchec({ response: { status: 402 } }), /crédit/);
  assert.match(causeEchec({ response: { status: 503 } }), /panne chez Mistral/);
  assert.match(causeEchec({ code: "ECONNABORTED" }), /délai/);
  assert.equal(causeEchec(null), "erreur interne du serveur");
});

test("le diagnostic de l'admin affiche le message de Mistral", async () => {
  const server = app.listen(0);
  await new Promise(r => server.once("listening", r));
  const r = await fetch(`http://127.0.0.1:${server.address().port}/admin/services/test`, { headers: { "x-admin-token": "mdp-test-admin" } });
  const d = await r.json(); server.close();
  const m = d.services.find(s => s.key === "mistral");
  assert.equal(m.status, "danger");
  assert.equal(m.message, "HTTP 429 — Requests rate limit exceeded");
});
