import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawn } from "node:child_process";

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("HTTP auth, health check, and API rate limit work together", async t => {
  const port = await freePort();
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), APP_PASSWORD: "integration-test-password", OPENAI_API_KEY: "not-used-by-invalid-input" },
    stdio: ["ignore", "ignore", "pipe"]
  });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", chunk => { stderr += chunk; });
  t.after(() => {
    child.kill("SIGTERM");
  });

  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error(`server exited early: ${stderr}`);
    try {
      const response = await fetch(`${base}/healthz`);
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, `server did not become ready: ${stderr}`);

  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  assert.equal((await fetch(`${base}/`)).status, 401);

  const authorization = `Basic ${Buffer.from("tester:integration-test-password").toString("base64")}`;
  for (let i = 0; i < 20; i++) {
    const response = await fetch(`${base}/api/analyze`, {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: "{}"
    });
    assert.equal(response.status, 400, `request ${i + 1} should reach input validation`);
  }

  const limited = await fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { authorization, "content-type": "application/json" },
    body: "{}"
  });
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).error, /Scanlimit erreicht/);
});
