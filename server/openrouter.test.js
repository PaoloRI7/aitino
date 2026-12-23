import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.js";
import { OpenRouter, freeTextModel } from "./openrouter.js";
import { parseStudy, studyRequest, chatRequest } from "./schemas.js";

const valid = {
  title: "Acqua",
  fullText: "Il ciclo dell acqua",
  summary: "Il Sole riscalda l acqua.",
  keyPoints: ["Sole", "Vapore", "Nuvole"],
  flashcards: Array.from({ length: 4 }, (_, i) => ({
    term: `Concetto ${i}`,
    definition: "Definizione",
  })),
  quiz: Array.from({ length: 4 }, () => ({
    question: "Domanda?",
    options: ["A", "B", "C"],
    answer: "A",
    explanation: "Spiegazione",
  })),
};
const model = (id, vision = true, cost = "0") => ({
  id,
  context_length: 100000,
  pricing: { prompt: cost, completion: cost },
  architecture: {
    input_modalities: vision ? ["text", "image"] : ["text"],
    output_modalities: ["text"],
  },
});
const catalog = [model("test/best:free"), model("test/second:free")];
const json = (value) =>
  new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
  });
function setup(fetcher, limits) {
  const store = new Store(":memory:", limits);
  const router = new OpenRouter({
    key: "test-only",
    store,
    fetcher,
    models: {
      text: catalog.map((m) => m.id),
      vision: catalog.map((m) => m.id),
      speech: ["test/tts:free"],
    },
  });
  return { store, router };
}

test("budget global counts every attempt and rejects before spending beyond cap", () => {
  const store = new Store(":memory:", { daily: 2, minute: 10, perUser: 10 });
  store.reserve("a");
  store.reserve("b");
  assert.throws(() => store.reserve("c"), /Budget gratuito/);
  assert.equal(store.usage().used, 2);
  store.close();
});
test("minute and per-user limits cannot be bypassed with another model", () => {
  const store = new Store(":memory:", { daily: 100, minute: 1, perUser: 1 });
  store.reserve("a");
  assert.throws(() => store.reserve("b"), /Pausa breve/);
  assert.throws(() => store.reserve("a", Date.now() + 61000), /tuo budget/);
  store.close();
});
test("price and modality guard reject paid, non-free, and text-only vision models", () => {
  assert.ok(freeTextModel(model("test/good:free")));
  assert.ok(!freeTextModel(model("test/bad:free", true, "0.01")));
  assert.ok(!freeTextModel(model("test/paid")));
  assert.ok(!freeTextModel(model("test/text:free", false), true));
  assert.ok(!freeTextModel({ ...model("test/x:free"), pricing: {} }));
});
test("structured output rejects truncation, wrong answer, and duplicate options", () => {
  assert.deepEqual(
    parseStudy("```json\n" + JSON.stringify(valid) + "\n```"),
    valid,
  );
  assert.throws(() => parseStudy('{"title":"Acqua"'));
  assert.throws(() =>
    parseStudy(
      JSON.stringify({ ...valid, quiz: [{ ...valid.quiz[0], answer: "X" }] }),
    ),
  );
  assert.throws(() =>
    parseStudy(
      JSON.stringify({
        ...valid,
        quiz: Array(4).fill({ ...valid.quiz[0], options: ["A", "A", "B"] }),
      }),
    ),
  );
});
test("input schemas reject remote image URLs, empty sources, and assistant-only chat", () => {
  assert.ok(!studyRequest.safeParse({ text: "", images: [] }).success);
  assert.ok(
    !studyRequest.safeParse({ images: ["https://example.com/photo.jpg"] })
      .success,
  );
  assert.ok(
    !chatRequest.safeParse({
      context: "x",
      messages: [{ role: "assistant", content: "x" }],
    }).success,
  );
});
test("ordered fallback uses second free model, counts failure, and caches subsequent call", async () => {
  let calls = 0;
  const ids = [];
  const { router, store } = setup(async (url, options) => {
    if (url.endsWith("/models"))
      return json({ data: [...catalog, model("test/paid", true, "1")] });
    const payload = JSON.parse(options.body);
    ids.push(payload.model);
    assert.deepEqual(payload.provider.max_price, { prompt: 0, completion: 0 });
    assert.equal(payload.provider.allow_fallbacks, false);
    calls++;
    return calls === 1
      ? new Response("busy", { status: 503 })
      : json({
          model: payload.model,
          choices: [
            {
              finish_reason: "stop",
              message: { content: JSON.stringify(valid) },
            },
          ],
        });
  });
  const input = {
    text: "Un documento di almeno trenta caratteri.",
    images: [],
  };
  const result = await router.run("text", input, "a");
  assert.equal(result.model, "test/second:free");
  assert.equal(store.usage().used, 2);
  assert.equal((await router.run("text", input, "a")).cached, true);
  assert.equal(calls, 2);
  assert.deepEqual(
    ids,
    catalog.map((m) => m.id),
  );
  store.close();
});
test("duplicate in-flight requests consume only one quota attempt", async () => {
  let resolve;
  const pending = new Promise((r) => {
    resolve = r;
  });
  const { router, store } = setup(async (url) => {
    if (url.endsWith("/models")) return json({ data: catalog });
    await pending;
    return json({ choices: [{ message: { content: JSON.stringify(valid) } }] });
  });
  const input = { text: "Un documento", images: [] };
  const a = router.run("text", input, "a");
  const b = router.run("text", input, "a");
  resolve();
  await Promise.all([a, b]);
  assert.equal(store.usage().used, 1);
  store.close();
});
test("invalid key stops immediately without a fallback storm", async () => {
  let calls = 0;
  const { router, store } = setup(async (url) =>
    url.endsWith("/models")
      ? json({ data: catalog })
      : (++calls, new Response("invalid", { status: 401 })),
  );
  await assert.rejects(
    router.run("text", { text: "x", images: [] }, "a"),
    /chiave/,
  );
  assert.equal(calls, 1);
  store.close();
});
test("daily provider limit stops model rotation", async () => {
  let calls = 0;
  const { router, store } = setup(async (url) =>
    url.endsWith("/models")
      ? json({ data: catalog })
      : (++calls, new Response("free-models-per-day", { status: 429 })),
  );
  await assert.rejects(
    router.run("text", { text: "x", images: [] }, "a"),
    /Cambiare modello/,
  );
  assert.equal(calls, 1);
  store.close();
});
test("TTS filters out paid models and shares text quota; successful audio cached", async () => {
  const speech = (id) => ({
    id,
    output_modalities: [
      {
        type: "speech",
        supported_parameters: { response_format: { values: ["mp3"] } },
      },
    ],
  });
  let calls = 0;
  const { router, store } = setup(async (url, options) => {
    if (url.endsWith("/models"))
      return json({ data: [speech("test/paid"), speech("test/tts:free")] });
    assert.equal(JSON.parse(options.body).model, "test/tts:free");
    calls++;
    return new Response(Buffer.alloc(200, 1), {
      headers: { "content-type": "audio/mpeg" },
    });
  });
  const result = await router.run(
    "speech",
    { text: "Il Sole riscalda l acqua." },
    "a",
  );
  assert.equal(result.audio.length, 200);
  assert.equal(store.usage().used, 1);
  assert.equal(
    (await router.run("speech", { text: "Il Sole riscalda l acqua." }, "a"))
      .cached,
    true,
  );
  assert.equal(calls, 1);
  store.close();
});
test("no key means no provider request or quota use", async () => {
  const store = new Store(":memory:");
  const router = new OpenRouter({
    store,
    fetcher: () => assert.fail("No request expected"),
  });
  await assert.rejects(router.run("text", {}, "a"), /non configurato/);
  assert.equal(store.usage().used, 0);
  store.close();
});

test("quota survives restart and rolling window does not reset at midnight", () => {
  const directory = mkdtempSync(join(tmpdir(), "aitino-test-"));
  const path = join(directory, "ledger.sqlite");
  const beforeMidnight = Date.parse("2026-12-23T23:59:59Z");
  let store = new Store(path, { daily: 1, minute: 15, perUser: 12 });
  try {
    store.reserve("a", beforeMidnight);
    store.close();
    store = new Store(path, { daily: 1, minute: 15, perUser: 12 });
    assert.throws(
      () => store.reserve("b", beforeMidnight + 2000),
      /Budget gratuito/,
    );
    store.reserve("b", beforeMidnight + 86400001);
  } finally {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
