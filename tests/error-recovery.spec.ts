import { expect, test, type Page } from "@playwright/test";

async function openUpload(page: Page, count = 1) {
  await page.addInitScript((pages) => {
    const image =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=";
    localStorage.setItem(
      "aitino_current_session",
      JSON.stringify({
        processedPages: Array.from({ length: pages }, (_, index) => ({
          id: String(index),
          processedUrl: image,
          base64: image,
        })),
        studyContent: null,
        chatHistory: [],
        currentSessionId: null,
        activeTab: "summary",
        timestamp: Date.now(),
      }),
    );
  }, count);
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Carica le pagine e studia più veloce con Aitino.",
    }),
  ).toBeVisible();
}

test("401: nessun retry automatico, le pagine restano e si può accedere", async ({
  page,
}) => {
  await page.clock.install();
  let calls = 0;
  await page.route("**/api/study", async (route) => {
    calls++;
    await route.fulfill({
      status: 401,
      json: { error: "Accedi per usare l’AI." },
    });
  });
  await openUpload(page);
  await page.getByRole("button", { name: "Studia Ora" }).click();
  await expect(page.getByRole("alert")).toHaveText("Accedi per usare l’AI.");
  await expect(page.getByAltText("Pagina scansionata")).toBeVisible();
  await page.getByRole("button", { name: "Accedi per studiare" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Chiudi autenticazione" }).click();
  // Il vecchio ciclo ripartiva dopo tre secondi.
  await page.clock.fastForward(4_000);
  expect(calls).toBe(1);
});

test("429 e 503: l’attesa non invia richieste e il 503 permette di riprovare", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/study", async (route) => {
    calls++;
    if (calls === 1) {
      await route.fulfill({
        status: 429,
        headers: { "Retry-After": "30" },
        json: { error: "Attendi per la quota gratuita." },
      });
    } else {
      await route.fulfill({
        status: 503,
        json: { error: "Modelli gratuiti occupati." },
      });
    }
  });
  await page.clock.install();
  await openUpload(page);
  await page.getByRole("button", { name: "Studia Ora" }).click();
  const retry = page.getByRole("button", { name: "Riprova", exact: true });
  await expect(retry).toBeDisabled();
  await expect(page.getByText(/Puoi riprovare dalle/)).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(retry).toBeEnabled();
  expect(calls).toBe(1);
  await retry.click();
  await expect(page.getByRole("alert")).toHaveText(
    "Modelli gratuiti occupati.",
  );
  await expect(page.getByAltText("Pagina scansionata")).toBeVisible();
  expect(calls).toBe(2);
});

test("il caricamento mostra il limite effettivo di quattro pagine", async ({
  page,
}) => {
  await page.route("**/api/me", route => route.fulfill({ json: { maxPages: 4 } }));
  await openUpload(page, 4);
  await expect(page.getByText("Max 4 pagine")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Aggiungi pagina" }),
  ).toHaveCount(0);
});

test("il limite del piano permette di inviare più di quattro pagine", async ({ page }) => {
  await page.route("**/api/me", route => route.fulfill({ json: { maxPages: 6 } }));
  await page.route("**/api/study", async (route) => {
    expect(route.request().postDataJSON().images).toHaveLength(5);
    await route.fulfill({ status: 503, json: { error: "Provider non disponibile." } });
  });
  await openUpload(page, 5);
  await expect(page.getByRole("button", { name: "Aggiungi pagina" })).toBeVisible();
  await page.getByRole("button", { name: "Studia Ora" }).click();
  await expect(page.getByRole("alert")).toHaveText("Provider non disponibile.");
});

test("il tutor conserva la domanda fallita e il materiale si può salvare senza audio", async ({ page }) => {
  let calls = 0;
  const exceptions: Error[] = [];
  page.on('pageerror', error => exceptions.push(error));
  await page.addInitScript(() => {
    localStorage.setItem('aitino_current_session', JSON.stringify({
      processedPages: [],
      studyContent: { title: 'Acqua', fullText: 'Il ciclo dell’acqua', summary: 'Il Sole riscalda l’acqua.', keyPoints: [], flashcards: [], quiz: [] },
      chatHistory: [
        { role: 'user', text: 'Che cos’è il ciclo dell’acqua?' },
        { role: 'model', text: 'È un ciclo **naturale**. <em>Fonte</em>' },
      ],
      currentSessionId: null,
      activeTab: 'qa',
      timestamp: Date.now(),
    }));
  });
  await page.route('**/api/chat', async route => {
    calls++;
    expect(route.request().postDataJSON().messages).toEqual([
      { role: 'user', content: 'Che cos’è il ciclo dell’acqua?' },
      { role: 'assistant', content: 'È un ciclo **naturale**. <em>Fonte</em>' },
      { role: 'user', content: 'Da dove viene il vapore?' },
    ]);
    await route.fulfill(calls === 1
      ? { status: 503, json: { error: 'Tutor momentaneamente non disponibile.' } }
      : { json: { text: 'L’acqua riscaldata evapora.' } });
  });
  await page.goto('/');
  await expect(page.getByText('<em>Fonte</em>', { exact: false })).toBeVisible();
  await expect(page.locator('strong').getByText('naturale', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salva Sessione' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Condividi Sessione' })).toBeEnabled();
  const question = page.getByPlaceholder('Fai una domanda per chiarimenti...');
  await question.fill('Da dove viene il vapore?');
  await question.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Tutor momentaneamente non disponibile.');
  await expect(page.getByText('Da dove viene il vapore?', { exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Riprova la domanda' }).click();
  await expect(page.getByText('L’acqua riscaldata evapora.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(calls).toBe(2);
  expect(exceptions).toEqual([]);
});

test("Iscritti non ripete una richiesta fallita e permette di riprovare", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('aitino-admin-token', 'token-di-test'));
  await page.route('**/services/supabaseClient.ts*', route => route.fulfill({
    contentType: 'text/javascript',
    body: `const session = { access_token: 'test', user: { id: 'test', email: 'test@example.invalid' } };
      export const supabase = { auth: {
        onAuthStateChange(callback) {
          queueMicrotask(() => callback('INITIAL_SESSION', session));
          return { data: { subscription: { unsubscribe() {} } } };
        },
        getUser: async () => ({ data: { user: null } }),
      } };`,
  }));
  await page.route('**/api/me', route => route.fulfill({ json: { maxPages: 4 } }));
  const settings = {
    models: { text: [], vision: [], chat: [], speech: [] },
    limits: { daily: 45, minute: 15, perUser: 12 },
    prompts: { study: '', chat: '' },
    counts: { quiz: 5, flashcards: 6, keyPoints: 4 },
    roles: { free: { maxPages: 4, perUser: 12 }, premium: { maxPages: 8, perUser: 60 } },
  };
  await page.route('**/api/admin/settings', route => route.fulfill({
    json: {
      settings, defaults: settings, catalog: {},
      quota: { used: 0, limit: 45, remaining: 45, resetsAt: new Date().toISOString() },
      aiConfigured: true, usersConfigured: true,
    },
  }));
  let calls = 0;
  await page.route('**/api/admin/users', route => route.fulfill(++calls === 1
    ? { status: 502, json: { error: 'Iscritti non disponibili.' } }
    : { json: { users: [], roles: ['free', 'premium'] } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu utente' }).click();
  await page.getByRole('button', { name: 'Impostazioni', exact: true }).click();
  await page.getByRole('tab', { name: 'Iscritti' }).click();
  await expect(page.getByText('Iscritti non disponibili.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aggiorna' })).toBeEnabled();
  expect(calls).toBe(1);
  await page.getByRole('button', { name: 'Aggiorna' }).click();
  await expect(page.getByText('Iscritti non disponibili.')).toHaveCount(0);
  expect(calls).toBe(2);
});
