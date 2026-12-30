import test from "node:test";
import assert from "node:assert/strict";
import { deckIndex, deckWheel, galleryWheel, swipeDirection } from "../src/deck-input.ts";

test("wheel movement accumulates and input during cooldown is discarded", () => {
  const steps = [];
  const wheel = deckWheel((direction) => steps.push(direction));
  const send = (deltaY, now, deltaMode = 0) =>
    wheel({deltaY, deltaMode, preventDefault() {}}, now);
  send(23, 0);
  assert.deepEqual(steps, []);
  send(1, 1);
  send(2000, 580);
  send(-1, 581, 1);
  assert.deepEqual(steps, [1, -1]);
});

test("one long gallery stroke moves once, then a fresh stroke works", () => {
  const steps = [];
  const wheel = galleryWheel((d) => steps.push(d));
  const send = (deltaY, now) =>
    wheel({ deltaY, deltaMode: 0, preventDefault() {} }, now);
  for (let t = 0; t <= 2000; t += 40) send(120, t);
  send(30, 2140);
  send(5, 2270);
  assert.deepEqual(steps, [1]);
  send(100, 2450);
  assert.deepEqual(steps, [1, 1]);
  for (let t = 3100; t <= 4500; t += 20) send(-50, t);
  assert.deepEqual(steps, [1, 1, -1]);
});

test("pinch zoom passes through and each deck has its own cooldown", () => {
  const steps = [];
  const a = deckWheel((d) => steps.push(d));
  const b = deckWheel((d) => steps.push(d));
  const event = {deltaY: 120, deltaMode: 0, preventDefault() {}};
  a({...event, ctrlKey: true, preventDefault: assert.fail}, 0);
  a(event, 1);
  b(event, 1);
  assert.deepEqual(steps, [1, 1]);
});

test("swipes move one position and stop at the ends", () => {
  assert.equal(swipeDirection(25), 0);
  assert.equal(swipeDirection(-26), -1);
  assert.equal(swipeDirection(500), 1);
  assert.equal(deckIndex(0, 4, -1), 0);
  assert.equal(deckIndex(3, 4, 1), 3);
  assert.equal(deckIndex(2, 4, -1), 1);
});

test("fresh gallery strokes work during the animation and over momentum", () => {
  const steps = [];
  const wheel = galleryWheel((d) => steps.push(d));
  const send = (deltaY, now) =>
    wheel({ deltaY, deltaMode: 0, preventDefault() {} }, now);
  send(100, 0);
  send(100, 130);
  send(80, 160);
  send(40, 200);
  send(15, 240);
  send(4, 290);
  send(12, 310);
  send(20, 330);
  send(-50, 390);
  assert.deepEqual(steps, [1, 1, 1, -1]);
});
