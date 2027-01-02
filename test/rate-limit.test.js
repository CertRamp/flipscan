import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../rate-limit.js";

test("full key capacity does not reset existing quotas", () => {
  let time = 0;
  const limiter = createRateLimiter({ limit: 2, maxKeys: 2, windowMs: 100, now: () => time });

  assert.equal(limiter.allow("a"), true);
  assert.equal(limiter.allow("a"), true);
  assert.equal(limiter.allow("b"), true);
  assert.equal(limiter.allow("c"), false);
  assert.equal(limiter.allow("a"), false);
  assert.equal(limiter.allow("b"), true);
  assert.equal(limiter.allow("b"), false);

  time = 100;
  assert.equal(limiter.allow("c"), true);
  assert.equal(limiter.allow("a"), true);
});

test("expired keys are removed independently at the window boundary", () => {
  let time = 0;
  const limiter = createRateLimiter({ limit: 1, maxKeys: 2, windowMs: 100, now: () => time });

  assert.equal(limiter.allow("a"), true);
  time = 50;
  assert.equal(limiter.allow("b"), true);
  time = 100;
  assert.equal(limiter.allow("c"), true);
  assert.equal(limiter.allow("b"), false);
  assert.equal(limiter.allow("a"), false);
  time = 150;
  assert.equal(limiter.allow("b"), true);
});

test("rejects invalid limiter configuration", () => {
  assert.throws(() => createRateLimiter({ limit: 0 }), RangeError);
  assert.throws(() => createRateLimiter({ windowMs: 0 }), RangeError);
  assert.throws(() => createRateLimiter({ maxKeys: 0 }), RangeError);
});
