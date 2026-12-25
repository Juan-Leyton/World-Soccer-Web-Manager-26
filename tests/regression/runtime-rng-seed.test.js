import { describe, it, expect, vi, afterEach } from "vitest";
import { createSeededRng } from "../../src/core/rng.js";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("../../src/core/rng.js");
});

async function loadModuleAndCaptureSeeds(modulePath) {
  const capturedSeeds = [];
  vi.resetModules();
  vi.doMock("../../src/core/rng.js", async () => {
    const actual = await vi.importActual("../../src/core/rng.js");
    return {
      ...actual,
      createSeededRng: vi.fn((...args) => {
        capturedSeeds.push(args[0]);
        return actual.createSeededRng(...args);
      })
    };
  });
  await import(modulePath);
  return capturedSeeds;
}

describe("Semilla RNG dinámica en runtime (Micro-bloque 2)", () => {
  it("match-live.js no usa la semilla fija 1337 ni reutiliza la misma semilla entre cargas", async () => {
    const first = await loadModuleAndCaptureSeeds("../../src/engine/match-live.js");
    const second = await loadModuleAndCaptureSeeds("../../src/engine/match-live.js");

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect(first[0]).toBeDefined();
    expect(second[0]).toBeDefined();
    expect(first[0]).not.toBe(1337);
    expect(second[0]).not.toBe(1337);
    expect(first[0]).not.toBe(second[0]);
  });

  it("season-transition.js no usa la semilla fija 1337 ni reutiliza la misma semilla entre cargas", async () => {
    const first = await loadModuleAndCaptureSeeds("../../src/engine/season-transition.js");
    const second = await loadModuleAndCaptureSeeds("../../src/engine/season-transition.js");

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect(first[0]).toBeDefined();
    expect(second[0]).toBeDefined();
    expect(first[0]).not.toBe(1337);
    expect(second[0]).not.toBe(1337);
    expect(first[0]).not.toBe(second[0]);
  });

  it("createSeededRng(1337) y el valor por defecto en src/core/rng.js siguen siendo 100% deterministas", () => {
    const rngA = createSeededRng(1337);
    const rngB = createSeededRng(1337);
    const rngDefault = createSeededRng();

    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());
    const seqDefault = Array.from({ length: 10 }, () => rngDefault());

    expect(seqA).toEqual(seqB);
    expect(seqDefault).toEqual(seqA);
  });
});
