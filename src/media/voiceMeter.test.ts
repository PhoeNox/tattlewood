// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { measureVoice, VOICE_LEVEL } from "./voiceMeter";

class FakeNode {
  readonly connected: unknown[] = [];
  readonly gain = { value: 1 };

  connect(next: unknown) {
    this.connected.push(next);
    return next;
  }
}

class FakeWorkletNode extends FakeNode {
  static last: FakeWorkletNode;
  readonly port: { onmessage?: (message: { data: unknown }) => void } = {};
  readonly name: string;
  private readonly context: FakeContext;

  constructor(context: FakeContext, name: string) {
    super();
    this.context = context;
    this.name = name;
    FakeWorkletNode.last = this;
  }

  /** A context that does not run reports nothing. */
  measure(level: number) {
    if (this.context.state === "running") this.arrive(level);
  }

  /** What was on its way when the context stopped. */
  arrive(level: number) {
    this.port.onmessage?.({ data: level });
  }
}

class FakeContext {
  static last: FakeContext;
  state = startState;
  resumes = 0;
  private readonly listeners: (() => void)[] = [];
  readonly destination = new FakeNode();
  readonly modules: string[] = [];
  readonly audioWorklet = {
    addModule: (address: string) => {
      this.modules.push(address);
      return loadModule();
    },
  };
  readonly sources: { stream: unknown; node: FakeNode }[] = [];

  constructor() {
    if (isBroken) throw new Error("no audio");
    FakeContext.last = this;
  }

  addEventListener(_type: "statechange", listener: () => void) {
    this.listeners.push(listener);
  }

  /** As a browser does, by itself. */
  become(state: string) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  resume() {
    this.resumes += 1;
    if (isResumable) this.become("running");
    return isResumable
      ? Promise.resolve()
      : Promise.reject(new DOMException("needs a click", "NotAllowedError"));
  }

  createGain() {
    return new FakeNode();
  }

  createMediaStreamSource(stream: unknown) {
    const node = new FakeNode();
    this.sources.push({ stream, node });
    return node;
  }

  close() {
    this.state = "closed";
    return Promise.resolve();
  }
}

const sound = { id: "own voice" } as MediaStream;
let loadModule: () => Promise<void>;
let startState: string;
let isResumable: boolean;
let isBroken: boolean;

beforeEach(() => {
  loadModule = () => Promise.resolve();
  startState = "running";
  isResumable = true;
  isBroken = false;
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:meter");
  vi.spyOn(URL, "revokeObjectURL").mockReturnValue();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function measuring() {
  const meter = measureVoice(sound);
  await vi.waitFor(() => expect(FakeContext.last.sources).toHaveLength(1));
  return { meter, context: FakeContext.last, worklet: FakeWorkletNode.last };
}

test("only the own sound is measured, in a worklet that is loaded from a source of its own", async () => {
  const { context, worklet } = await measuring();

  expect(context.modules).toEqual(["blob:meter"]);
  expect(context.sources.map(({ stream }) => stream)).toEqual([sound]);
  expect(context.sources[0].node.connected).toEqual([worklet]);
});

test("a level from VOICE_LEVEL on is a voice, a lower one is none, and the browser plays nothing of it", async () => {
  const { meter, context, worklet } = await measuring();
  expect(get(meter.speaking)).toBe(false);

  worklet.measure(VOICE_LEVEL);
  expect(get(meter.speaking)).toBe(true);
  worklet.measure(VOICE_LEVEL / 2);
  expect(get(meter.speaking)).toBe(false);

  const [unheard] = worklet.connected as FakeNode[];
  expect(unheard.gain.value).toBe(0);
  expect(unheard.connected).toEqual([context.destination]);
});

test("whoever stops measuring speaks no longer, and what was still on its way is ignored", async () => {
  const { meter, context, worklet } = await measuring();
  worklet.measure(1);

  meter.stop();
  expect(get(meter.speaking)).toBe(false);
  expect(context.state).toBe("closed");
  worklet.measure(1);

  expect(get(meter.speaking)).toBe(false);
});

test("whoever stops before the worklet is loaded neither fails nor measures", async () => {
  let failLoading = () => {};
  loadModule = () => new Promise((_, reject) => {
    failLoading = () => reject(new DOMException("closed", "InvalidStateError"));
  });
  const meter = measureVoice(sound);
  meter.stop();
  failLoading();
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(get(meter.speaking)).toBe(false);
  expect(FakeContext.last.sources).toEqual([]);
});

test("nobody speaks while the context does not run, and it is resumed whenever the browser stops it", async () => {
  isResumable = false;
  const { meter, context, worklet } = await measuring();
  worklet.measure(1);
  expect(get(meter.speaking)).toBe(true);

  context.become("interrupted");

  expect(get(meter.speaking)).toBe(false);
  expect(context.resumes).toBeGreaterThan(1);
  worklet.arrive(1);
  expect(get(meter.speaking)).toBe(false);

  isResumable = true;
  context.become("suspended");
  expect(context.state).toBe("running");
  worklet.measure(1);
  expect(get(meter.speaking)).toBe(true);
});

test("a context that was created suspended is resumed at once", async () => {
  startState = "suspended";
  const { meter, worklet } = await measuring();

  worklet.measure(1);

  expect(get(meter.speaking)).toBe(true);
});

test("a microphone that cannot be measured is simply never heard speaking", async () => {
  isBroken = true;
  const failing = measureVoice(sound);
  expect(get(failing.speaking)).toBe(false);
  expect(() => failing.stop()).not.toThrow();
  isBroken = false;

  loadModule = () => Promise.reject(new DOMException("no worklets", "AbortError"));
  const unloaded = measureVoice(sound);
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(get(unloaded.speaking)).toBe(false);
  expect(FakeContext.last.state).toBe("closed");
  expect(() => unloaded.stop()).not.toThrow();
});
