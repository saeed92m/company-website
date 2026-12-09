import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../src/pages/admin/index.astro", import.meta.url), "utf8");

test("admin record form exposes the submit control used by the edit workflow", () => {
  assert.match(page, /<button class="btn" type="submit">ثبت اطلاعات<\/button>/);
  assert.match(page, /form\.querySelector\("button\[type=submit\]"\)/);
});
