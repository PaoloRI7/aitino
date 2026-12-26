import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.js";
import { OpenRouter, freeTextModel } from "./openrouter.js";
import { defaultSettings, normalizeSettings } from "./settings.js";
import { parseStudy, studyRequest, chatRequest, renderStudyPrompt } from "./schemas.js";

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
test("ordered fallback uses second free model and charges a single quota unit", async () => {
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
  assert.equal(store.usage().used, 1);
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
test("shared provider limits trigger fallback and expose cooldown once all models are busy", async (t) => {
  let calls = 0;
  const { router, store } = setup(async (url) =>
    url.endsWith("/models")
      ? json({ data: catalog })
      : (++calls,
        new Response(
          JSON.stringify({
            error: {
              message: "shared daily limit",
              metadata: { limit_source: "upstream_provider_shared_pool" },
            },
          }),
          { status: 429, headers: { "Retry-After": "30" } },
        )),
  );
  t.after(() => store.close());
  const input = { text: "Documento", images: [] };
  await assert.rejects(router.run("text", input, "a"), {
    status: 503,
    code: "AI_UNAVAILABLE",
    retryAfter: 30,
  });
  await assert.rejects(router.run("text", input, "a"), {
    status: 503,
    code: "AI_UNAVAILABLE",
  });
  assert.equal(calls, 2);
  // La prima richiesta fallisce ma addebita una sola unita'; la seconda, con
  // tutti i modelli in cooldown, non ne addebita nessuna.
  assert.equal(store.usage().used, 1);
});

test("a broken catalog returns a retryable error without charging quota", async (t) => {
  const { router, store } = setup(
    async () => new Response("<html>Unavailable</html>"),
  );
  t.after(() => store.close());
  await assert.rejects(
    router.run("text", { text: "Documento", images: [] }, "a"),
    { status: 503, code: "CATALOG_UNAVAILABLE", retryAfter: 30 },
  );
  assert.equal(store.usage().used, 0);
});

test("incomplete model output is distinguished from provider downtime", async (t) => {
  const { router, store } = setup(async (url) =>
    url.endsWith("/models")
      ? json({ data: catalog })
      : json({
          choices: [{ finish_reason: "length", message: { content: "{" } }],
        }),
  );
  t.after(() => store.close());
  await assert.rejects(
    router.run("text", { text: "Documento", images: [] }, "a"),
    { status: 503, code: "AI_INCOMPLETE" },
  );
  assert.equal(store.usage().used, 1);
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

test("dashboard settings reject paid ids until paid models are enabled", () => {
  assert.throws(
    () => normalizeSettings({ models: { text: ["openai/gpt-4o"] } }),
    /pagamento/,
  );
  const enabled = normalizeSettings({
    models: { text: ["openai/gpt-4o"] },
    allowPaidModels: true,
  });
  assert.equal(enabled.allowPaidModels, true);
  assert.deepEqual(enabled.models.text, ["openai/gpt-4o"]);
  // Le altre fasi restano sui valori predefiniti.
  assert.deepEqual(enabled.models.vision, defaultSettings().models.vision);
  assert.throws(
    () => normalizeSettings({ models: { text: [] } }),
    /almeno un modello/,
  );
  assert.throws(() => normalizeSettings({ maxAttempts: 99 }), /tentativi/);
  assert.throws(
    () => normalizeSettings({ limits: { daily: 0 } }),
    /limite "daily"/,
  );
});

test("paid models run only after the dashboard enables them", async (t) => {
  const store = new Store(":memory:");
  const settings = {
    models: {
      text: ["openai/gpt-4o"],
      vision: [],
      chat: [],
      speech: [],
    },
    allowPaidModels: true,
    maxAttempts: 3,
    limits: { daily: 45, minute: 15, perUser: 12 },
  };
  let request = null;
  const router = new OpenRouter({
    key: "test-only",
    store,
    settings,
    models: { text: [], vision: [], speech: [] },
    fetcher: async (url, options) => {
      if (url.endsWith("/models"))
        return json({
          data: [model("test/best:free"), model("openai/gpt-4o", true, "0.01")],
        });
      request = JSON.parse(options.body);
      return json({
        model: request.model,
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(valid) },
          },
        ],
      });
    },
  });
  t.after(() => store.close());
  const result = await router.run("text", { text: "Documento", images: [] }, "a");
  assert.equal(request.model, "openai/gpt-4o");
  // Senza il limite di prezzo il provider puo' spendere credito.
  assert.equal(request.provider.max_price, undefined);
  assert.equal(result.model, "openai/gpt-4o");
});

test("a paid model is reached even when free candidates fill the attempt budget", async (t) => {
  const store = new Store(":memory:");
  const free = ["a/best:free", "a/second:free", "a/third:free"];
  const paid = "openai/gpt-4o";
  const seen = [];
  const router = new OpenRouter({
    key: "test-only",
    store,
    settings: {
      models: { text: [...free, paid], vision: [], chat: [], speech: [] },
      allowPaidModels: true,
      maxAttempts: 3,
      limits: { daily: 45, minute: 15, perUser: 12 },
    },
    models: { text: [], vision: [], speech: [] },
    fetcher: async (url, options) => {
      if (url.endsWith("/models"))
        return json({
          data: [...free.map((id) => model(id)), model(paid, true, "0.01")],
        });
      const body = JSON.parse(options.body);
      seen.push(body.model);
      if (body.model !== paid) return new Response("busy", { status: 503 });
      return json({
        model: body.model,
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(valid) },
          },
        ],
      });
    },
  });
  t.after(() => store.close());
  const result = await router.run("text", { text: "Documento", images: [] }, "a");
  // I tre gratuiti sarebbero i primi per ordine, ma il modello a pagamento
  // occupa l'ultimo tentativo disponibile e viene quindi provato.
  assert.equal(result.model, paid);
  assert.deepEqual(seen, [free[0], free[1], paid]);
  assert.equal(store.usage().used, 1);
});

test("without the dashboard toggle the same paid model is never used", async (t) => {
  const store = new Store(":memory:");
  const router = new OpenRouter({
    key: "test-only",
    store,
    fetcher: async (url) =>
      url.endsWith("/models")
        ? json({ data: [model("openai/gpt-4o", true, "0.01")] })
        : assert.fail("Nessuna richiesta al provider era attesa"),
  });
  t.after(() => store.close());
  await assert.rejects(
    router.run("text", { text: "Documento", images: [] }, "a"),
    { code: "NO_COMPATIBLE_MODEL" },
  );
  assert.equal(store.usage().used, 0);
});

test("dashboard settings validate prompts, counts, and role limits", () => {
  const next = normalizeSettings({
    prompts: { study: "Nuovo prompt {{quiz}}", chat: "Tutor breve" },
    counts: { quiz: 8, flashcards: 10, keyPoints: 6 },
    roles: {
      free: { maxPages: 2, perUser: 5 },
      premium: { maxPages: 10, perUser: 100 },
    },
  });
  assert.equal(next.prompts.study, "Nuovo prompt {{quiz}}");
  assert.deepEqual(next.counts, { quiz: 8, flashcards: 10, keyPoints: 6 });
  assert.deepEqual(next.roles.free, { maxPages: 2, perUser: 5, allowAudio: true });
  assert.deepEqual(next.roles.premium, { maxPages: 10, perUser: 100, allowAudio: true });
  const restricted = normalizeSettings({ roles: { free: { allowAudio: false } } }, next);
  assert.equal(normalizeSettings({}, restricted).roles.free.allowAudio, false);
  assert.equal(restricted.roles.premium.allowAudio, true);
  assert.throws(() => normalizeSettings({ roles: { free: { allowAudio: "false" } } }));
  // Un aggiornamento parziale mantiene le altre sezioni sui valori correnti.
  assert.deepEqual(next.limits, defaultSettings().limits);
  assert.throws(
    () => normalizeSettings({ prompts: { study: "   " } }),
    /prompt "study"/,
  );
  assert.throws(() => normalizeSettings({ counts: { quiz: 1 } }), /"quiz"/);
  assert.throws(
    () => normalizeSettings({ roles: { free: { maxPages: 0 } } }),
    /free\.maxPages/,
  );
});

test("study prompt placeholders follow the configured counts", () => {
  assert.equal(
    renderStudyPrompt("quiz={{quiz}} carte={{flashcards}} punti={{keyPoints}}", {
      quiz: 7,
      flashcards: 9,
      keyPoints: 5,
    }),
    "quiz=7 carte=9 punti=5",
  );
  // I segnaposto sconosciuti restano intatti; i valori mancanti usano il default.
  assert.equal(renderStudyPrompt("x={{altro}}"), "x={{altro}}");
  assert.equal(renderStudyPrompt("q={{quiz}}"), "q=5");
});

test("role per-user limit is enforced on reserve and stays isolated per actor", () => {
  const store = new Store(":memory:", { daily: 100, minute: 15, perUser: 12 });
  store.reserve("a", Date.now(), 1);
  assert.throws(() => store.reserve("a", Date.now(), 1), /tuo budget/);
  // Un secondo utente con un limite di ruolo più alto non è penalizzato.
  store.reserve("b", Date.now(), 5);
  assert.equal(store.usage().used, 2);
  store.close();
});

test("configured prompt and counts reach the model request", async (t) => {
  const store = new Store(":memory:");
  let request = null;
  const router = new OpenRouter({
    key: "test-only",
    store,
    settings: {
      models: { text: ["test/best:free"], vision: [], chat: [], speech: [] },
      allowPaidModels: false,
      maxAttempts: 1,
      limits: { daily: 45, minute: 15, perUser: 12 },
      prompts: { study: "PROMPT-DASHBOARD con {{quiz}} domande", chat: "TUTOR" },
      counts: { quiz: 7, flashcards: 6, keyPoints: 4 },
      roles: {
        free: { maxPages: 4, perUser: 12 },
        premium: { maxPages: 8, perUser: 60 },
      },
    },
    fetcher: async (url, options) => {
      if (url.endsWith("/models")) return json({ data: catalog });
      request = JSON.parse(options.body);
      return json({
        model: request.model,
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(valid) },
          },
        ],
      });
    },
  });
  t.after(() => store.close());
  await router.run(
    "text",
    { text: "Documento di prova sufficientemente lungo.", images: [] },
    "a",
    undefined,
    { perUserLimit: 12 },
  );
  assert.match(request.messages[0].content, /PROMPT-DASHBOARD con 7 domande/);
});
