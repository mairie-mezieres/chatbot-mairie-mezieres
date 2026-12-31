// SPDX-License-Identifier: MIT
// Copyright (c) 2024-2026 Commune de Mézières-lez-Cléry
"use strict";
/*
 * Échecs de MEL : file des réponses de secours, vidée par le mail quotidien.
 *
 * Quand Mistral ne répond pas, l'habitant lit « difficulté technique
 * momentanée » et la mairie n'en savait rien, sauf à tomber dessus dans la liste
 * des questions — et sans jamais la cause, restée dans les logs Render.
 *
 * ⛔ On n'enregistre QUE la cause : ni la question, ni l'appareil, ni l'heure.
 * Le journal des questions est optionnel (RGPD) ; ce compteur, lui, ne l'est pas.
 * ⛔ Jamais le message brut de l'erreur : on n'écrit que des libellés d'ici.
 */
const { redisPipeline, redisLRange } = require("./redis");

const CLE = "mat:mel:echecs";
const MAX = 500;
const TTL_SECONDES = 30 * 24 * 60 * 60;

/** Traduit une erreur d'appel à Mistral en cause lisible par la mairie. */
function causeEchec(err) {
  const status = err?.response?.status;
  if (status === 401 || status === 403) return `clé Mistral refusée (HTTP ${status})`;
  if (status === 402) return "crédit Mistral épuisé (HTTP 402)";
  if (status === 429) return "quota ou débit Mistral dépassé (HTTP 429)";
  if (status >= 500) return `panne chez Mistral (HTTP ${status})`;
  if (status) return `requête refusée par Mistral (HTTP ${status})`;
  if (/^(ECONNABORTED|ETIMEDOUT)$/.test(err?.code || "")) return "Mistral trop lent (délai dépassé)";
  if (/^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ERR_NETWORK)$/.test(err?.code || "")) return "Mistral injoignable (réseau)";
  if (/MISTRAL_API_KEY manquante/.test(err?.message || "")) return "clé Mistral absente";
  if (/Réponse Mistral vide/.test(err?.message || "")) return "réponse vide de Mistral";
  return "erreur interne du serveur";
}

/**
 * Message d'erreur tel que Mistral l'écrit (« Requests rate limit exceeded »…) :
 * lui seul dit QUELLE limite un 429 a touchée. Mistral le met dans `message` (à
 * plat), pas dans `error`. ⛔ Pour l'admin et les logs seulement, jamais la file.
 */
function messageMistral(err) {
  const d = err?.response?.data;
  const m = d?.message ?? d?.error?.message ?? d?.error ?? d?.detail;
  if (!m) return "";
  return (typeof m === "string" ? m : JSON.stringify(m)).replace(/\s+/g, " ").trim().slice(0, 300);
}

/** Ajoute un échec à la file. Best-effort : ne lève jamais, ne retarde pas la réponse. */
async function noterEchec(err) {
  try {
    await redisPipeline([
      ["RPUSH", CLE, JSON.stringify({ cause: causeEchec(err) })],
      ["LTRIM", CLE, String(-MAX), "-1"],
      ["EXPIRE", CLE, String(TTL_SECONDES)]
    ]);
  } catch (e) { console.warn("mel:echecs:", e.message); }
}

/** Échecs depuis le dernier mail : { total, causes: [[cause, n], …] }, la plus fréquente d'abord. */
async function lireEchecs() {
  const n = {};
  const lus = await redisLRange(CLE, 0, -1);
  for (const e of lus) { const c = e.cause || "cause inconnue"; n[c] = (n[c] || 0) + 1; }
  return { total: lus.length, causes: Object.entries(n).sort((a, b) => b[1] - a[1]) };
}

/** Retire les `total` échecs annoncés ; ceux arrivés pendant l'envoi restent pour demain. */
async function viderEchecs(total) {
  if (total > 0) await redisPipeline([["LTRIM", CLE, String(total), "-1"]]);
}

module.exports = { CLE, causeEchec, messageMistral, noterEchec, lireEchecs, viderEchecs };
