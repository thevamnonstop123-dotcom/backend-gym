"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

test("teammate-owned plan services remain active under their original filenames", () => {
  assert.doesNotThrow(() => require.resolve("../../src/services/membershipPlan.service"));
  assert.doesNotThrow(() => require.resolve("../../src/services/dailyPassPlan.service"));
  assert.doesNotThrow(() => require.resolve("../../src/services/promotion.service"));
});

test("central model registration uses teammate-owned plan model filenames", () => {
  const index = fs.readFileSync(path.join(__dirname, "../../src/models/index.js"), "utf8");
  assert.match(index, /\["MembershipPlan", "membershipPlan"\]/);
  assert.match(index, /\["DailyPass", "dailyPass"\]/);
});

test("plan entities have one canonical teammate-owned model factory", () => {
  const modelsDirectory = path.join(__dirname, "../../src/models");
  assert.equal(fs.existsSync(path.join(modelsDirectory, "dailyPass.model.js")), true);
  assert.equal(fs.existsSync(path.join(modelsDirectory, "membershipPlan.model.js")), true);
  assert.equal(fs.existsSync(path.join(modelsDirectory, "daily-pass.model.js")), false);
  assert.equal(fs.existsSync(path.join(modelsDirectory, "membership-plan.model.js")), false);
});

test("central model initialization is the only association owner for teammate models", () => {
  const modelsDirectory = path.join(__dirname, "../../src/models");
  for (const filename of ["dailyPass.model.js", "membershipPlan.model.js", "promotion.model.js"]) {
    const source = fs.readFileSync(path.join(modelsDirectory, filename), "utf8");
    assert.doesNotMatch(source, /\.associate\s*=/);
  }
});
