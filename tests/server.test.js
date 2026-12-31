import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
process.env.DATA_DIR = mkdtempSync(tmpdir() + "/shares-");
const app = (await import("../server.js")).default;
test("anonymous snapshots, validation, readback, throttling", async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const url = "http://localhost:" + server.address().port + "/api/share";
  const post = (data) =>
    fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: ["movie-2"], ...data }),
    });
  for (const data of [{ name: "List" }, { review: "A delight" }]) {
    const { id } = await (await post(data)).json();
    assert.deepEqual(await (await fetch(url + "/" + id)).json(), {
      ids: ["movie-2"],
      ...data,
    });
  }
  for (const bad of [
    { review: "<img>" },
    { name: "https://spam.com" },
    { ids: [] },
    { review: "x".repeat(501) },
  ])
    assert.equal((await post(bad)).status, 400);
  assert.equal((await post({ name: "list" })).status, 429);
  assert.equal((await fetch(url + "/bad")).status, 404);
});
