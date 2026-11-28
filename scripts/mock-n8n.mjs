#!/usr/bin/env node
// Optional local fallback that mimics the n8n WF-2 webhook contract. Dev only - never deployed.
// Usage: MOCK_N8N_SECRET=local-mock-only node scripts/mock-n8n.mjs   (listens on 127.0.0.1:5679)
// Special message markers for testing: "#slow" (no answer for 58 s -> timeout), "#garbage" (non-JSON answer).
import http from "node:http";

const PORT = Number(process.env.MOCK_N8N_PORT ?? 5679);
const SECRET = process.env.MOCK_N8N_SECRET ?? "local-mock-only";

// Same order numbers and emails as the seed migration.
const ORDERS = {
  "HT-10421": "maria.petrova@example.com",
  "HT-10422": "georgi.ivanov@example.com",
  "HT-10423": "elena.d@example.com",
  "HT-10424": "n.stoyanov@example.com",
  "HT-10425": "anna.schmidt@example.de",
  "HT-10426": "ivan.kolev@example.com",
  "HT-10427": "desi.marinova@example.com",
  "HT-10428": "p.georgiev@example.com",
  "HT-10429": "eliankurtev@gmail.com",
  "HT-10430": "eliankurtev@gmail.com",
};

let counter = 100;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

http
  .createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/webhook/support-ticket") return send(res, 404, { message: "not found" });
    if (req.headers["x-webhook-secret"] !== SECRET) return send(res, 403, { message: "Authorization data is wrong!" });

    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return send(res, 400, { ok: false, code: "VALIDATION" });
      }
      console.log("[mock-n8n] received", { orderNumber: body.orderNumber, locale: body.locale, length: body.message?.length });

      if (String(body.message).includes("#slow")) return setTimeout(() => send(res, 200, { ok: true }), 58_000);
      if (String(body.message).includes("#garbage")) {
        res.writeHead(500, { "Content-Type": "text/html" });
        return res.end("<html>Workflow could not be started at http://internal-n8n/</html>");
      }
      if (ORDERS[body.orderNumber] !== body.email) return send(res, 404, { ok: false, code: "ORDER_NOT_FOUND" });

      const number = `SD-${String(counter++).padStart(6, "0")}`;
      const expectedResponse = body.locale === "en" ? "within 1 business day" : "до 1 работен ден";
      send(res, 200, { ok: true, ticket: { number, expectedResponse } });
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`[mock-n8n] listening on http://127.0.0.1:${PORT}`));
