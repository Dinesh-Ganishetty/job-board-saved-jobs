import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function withServer(run) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const savedJobsPath = join(dir, "saved-jobs.json");
  const server = createApp({ savedJobsPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base, savedJobsPath);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(dir, { recursive: true, force: true });
  }
}

test("saved jobs API supports save, list, duplicate save and remove", async () => {
  await withServer(async (base) => {
    let response = await fetch(`${base}/api/saved`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);

    response = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j2" }),
    });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).job.id, "j2");

    response = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j2" }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).alreadySaved, true);

    response = await fetch(`${base}/api/saved`);
    assert.deepEqual((await response.json()).map((job) => job.id), ["j2"]);

    response = await fetch(`${base}/api/saved/j2`, { method: "DELETE" });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).success, true);

    response = await fetch(`${base}/api/saved`);
    assert.deepEqual(await response.json(), []);
  });
});

test("unknown job IDs and malformed save requests return clear errors", async () => {
  await withServer(async (base) => {
    let response = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "not-a-job" }),
    });
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /Unknown job ID/);

    response = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: "{",
    });
    assert.equal(response.status, 400);

    response = await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 400);
  });
});

test("saved jobs persist in the JSON file and unknown removals return 404", async () => {
  await withServer(async (base, savedJobsPath) => {
    await fetch(`${base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    });
    assert.deepEqual(JSON.parse(await readFile(savedJobsPath, "utf8")), ["j1"]);

    const response = await fetch(`${base}/api/saved/j3`, { method: "DELETE" });
    assert.equal(response.status, 404);
  });
});
