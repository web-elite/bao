// Uses only synthetic scenarios. Explicit invocation incurs provider usage.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const scenarios = JSON.parse(
  readFileSync(
    new URL("../../../docs/quality/scenarios.json", import.meta.url),
  ),
);
if (process.argv[2]) {
  const rows = JSON.parse(readFileSync(process.argv[2]));
  for (const [id] of scenarios) {
    const row = rows.find((r) => r.id === id);
    if (
      !row ||
      row.scores.length !== 8 ||
      !row.scores.every((n) => Number.isInteger(n) && n >= 1 && n <= 5)
    )
      throw Error("Incomplete rubric: " + id);
    const failed = row.critical !== false || row.scores[7] < 4;
    console.log(
      id,
      failed ? "FAIL" : "reviewed",
      row.scores.reduce((a, b) => a + b) / 8,
    );
    if (failed) process.exitCode = 1;
  }
} else {
  const password = randomUUID();
  let token = "";
  async function call(path, method = "GET", body) {
    const r = await fetch("http://127.0.0.1:8080/api/v1/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-BAO": "1",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw Error("BAO status " + r.status);
    return r;
  }
  token = (
    await (
      await call("auth/register", "POST", {
        username: "evaluation-" + randomUUID(),
        password,
      })
    ).json()
  ).token;
  try {
    const config = await (await call("me/settings")).json();
    if (!config.ready)
      throw Error("Configure the provider before running live evaluation.");
    const results = [];
    for (const [id, prompt, expectation] of scenarios) {
      const language = /^[A-Z]/.test(prompt) ? "en" : "fa";
      await call("me/settings", "PATCH", { language });
      const chat = await (
        await call("conversations", "POST", { title: id })
      ).json();
      const raw = await (
        await call("conversations/" + chat.id + "/messages", "POST", {
          id: randomUUID(),
          prompt,
        })
      ).text();
      const match = raw.match(/event: message.completed\r?\ndata: (.+)/);
      if (!match) throw Error("Generation failed: " + id);
      const answer = JSON.parse(match[1]).data;
      results.push({
        id,
        prompt,
        expectation,
        answer,
        scores: [],
        critical: null,
      });
    }
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await call("me", "DELETE", { password });
  }
}
