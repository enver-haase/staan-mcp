#!/usr/bin/env node
// Minimal MCP server (stdio) for the Staan web search API.
// API shape taken from Open WebUI's Staan integration:
//   GET https://api.staan.ai/v2/search/web?q=...&market=...[&extra_snippets=true&max_snippets=N]
//   Authorization: Bearer <STAAN_API_KEY>
//   -> { web: { results: [ { title, url, snippet, extra_snippets?: [ { chunk } ] } ] } }
//
// Config (environment):
//   STAAN_API_KEY   required
//   STAAN_MARKET    default market, e.g. "de-de" (default "de-de")
//   STAAN_TIMEOUT_MS request timeout (default 20000)

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API_URL = "https://api.staan.ai/v2/search/web";
const DEFAULT_MARKET = process.env.STAAN_MARKET || "de-de";
const TIMEOUT_MS = Number(process.env.STAAN_TIMEOUT_MS) || 20000;

const textResult = (text, isError = false) => ({
  content: [{ type: "text", text }],
  ...(isError ? { isError: true } : {}),
});

async function staanSearch({ query, market, count, maxSnippets }) {
  const apiKey = process.env.STAAN_API_KEY;
  if (!apiKey) {
    throw new Error("STAAN_API_KEY ist nicht gesetzt (Umgebungsvariable).");
  }

  const params = new URLSearchParams({ q: query, market: market || DEFAULT_MARKET });
  if (maxSnippets && maxSnippets > 0) {
    params.set("extra_snippets", "true");
    params.set("max_snippets", String(maxSnippets));
  }

  const response = await fetch(`${API_URL}?${params}`, {
    method: "GET",
    headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    // Never echo request headers (they contain the key); body is the API's own error text.
    const body = (await response.text()).slice(0, 500);
    throw new Error(`Staan API antwortete mit HTTP ${response.status}: ${body}`);
  }

  const data = await response.json();
  const results = data?.web?.results ?? [];
  return results.slice(0, count);
}

function formatResults(query, results) {
  if (results.length === 0) return `Keine Ergebnisse für: ${query}`;
  return results
    .map((r, i) => {
      const lines = [`${i + 1}. ${r.title ?? "(ohne Titel)"}`, `   URL: ${r.url ?? ""}`];
      if (r.snippet) lines.push(`   ${r.snippet}`);
      for (const extra of r.extra_snippets ?? []) {
        if (extra?.chunk) lines.push(`   > ${extra.chunk}`);
      }
      return lines.join("\n");
    })
    .join("\n\n");
}

const server = new McpServer({ name: "staan", version: "0.1.0" });

server.registerTool(
  "web_search",
  {
    title: "Websuche (Staan, EU)",
    description:
      "Sucht im Web über die Staan-API (europäischer Suchindex, Daten bleiben in der EU). " +
      "Liefert Titel, URL und Textausschnitt je Treffer. Für mehr Inhalt pro Treffer max_snippets > 0 setzen " +
      "(dann lädt Staan die Seiten und liefert die passendsten Abschnitte; kostet mehr). " +
      "Um eine gefundene Seite vollständig zu lesen, danach ein Abruf-Werkzeug (z. B. webfetch) verwenden.",
    inputSchema: {
      query: z.string().min(1).describe("Suchanfrage"),
      market: z
        .string()
        .optional()
        .describe(`Sprache-Land-Paar, z. B. "de-de" oder "en-us" (Standard: ${DEFAULT_MARKET})`),
      count: z.number().int().min(1).max(20).optional().describe("Anzahl Treffer (1-20, Standard 8)"),
      max_snippets: z
        .number()
        .int()
        .min(0)
        .max(10)
        .optional()
        .describe("Zusätzliche relevante Textabschnitte je Treffer (0 = aus, Standard 0)"),
    },
  },
  async ({ query, market, count, max_snippets }) => {
    try {
      const results = await staanSearch({
        query,
        market,
        count: count ?? 8,
        maxSnippets: max_snippets ?? 0,
      });
      return textResult(formatResults(query, results));
    } catch (error) {
      const msg = error?.name === "TimeoutError" ? `Zeitüberschreitung nach ${TIMEOUT_MS} ms` : error.message;
      return textResult(`Fehler bei der Staan-Suche: ${msg}`, true);
    }
  }
);

await server.connect(new StdioServerTransport());
