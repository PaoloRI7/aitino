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

test("Gioca segue lo studio e il logo torna alla home conservando le pagine", async ({ page }) => {
  await openUpload(page);
  const play = page.getByRole('button', { name: 'Gioca alla Biblioteca sospesa' });
  const study = page.getByRole('button', { name: 'Studia Ora' });
  await expect(play).toBeVisible();
  expect((await play.boundingBox())!.y).toBeGreaterThan((await study.boundingBox())!.y);
  await play.click();
  await expect(page.getByRole('application', { name: 'Percorso della biblioteca' })).toBeVisible();
  await expect(page.getByRole('button', {name:'Salta', exact:true})).toBeVisible();
  await expect(page.getByRole('button', {name:'Magia', exact:true})).toBeVisible();
  if (test.info().project.name === 'mobile') {
    await page.screenshot({path: `${process.env.TEMP}/aitino-biblioteca-verticale.png`});
  }
  const home = page.getByRole('link', { name: 'AiTino: torna alla home' });
  await expect(home).toHaveAttribute('href', '/');
  await expect(home.locator('svg[role="img"] .rig-eyes')).toBeVisible();
  await home.focus();
  await home.press('Enter');
  await expect(study).toBeVisible();
  await expect(page.getByAltText('Pagina scansionata')).toBeVisible();
});

test("si superano le prime due barriere con salto e magia senza cambiare corsia", async ({page}, info) => {
  await openUpload(page);
  await page.clock.install({time:new Date("2026-01-01T12:00:00Z")});
  await page.clock.pauseAt(new Date("2026-01-01T12:00:02Z"));
  await page.getByRole("button",{name:"Gioca alla Biblioteca sospesa"}).click();
  const track = page.getByRole("application");
  await expect(track).toBeFocused();
  await page.clock.runFor(2500);
  await expect(page.getByText("Salta ora!")).toBeVisible();
  if (info.project.name === "mobile") await page.getByRole("button",{name:"Salta",exact:true}).tap();
  else await track.press("Space");
  await page.clock.runFor(600);
  await expect(page.getByText("Sigillo: lancia una magia!")).toBeVisible();
  if (info.project.name === "mobile") await page.getByRole("button",{name:"Magia",exact:true}).tap();
  else await track.press("f");
  await page.clock.runFor(150);
  await expect(page.getByText("Sigillo spezzato!")).toBeVisible();
  await page.clock.runFor(1500);
  await expect(page.getByRole("button",{name:"Rigioca"})).toHaveCount(0);
});

test("attesa e partita condividono la stessa richiesta AI", async ({page}, info) => {
  let calls = 0, finish!: () => void;
  const result = new Promise<void>(resolve => {finish = resolve;});
  await page.route('**/api/study', async route => {
    calls++;
    await result;
    await route.fulfill({json:{content:{title:'Scienze',summary:'Una lezione di scienze.',fullText:'Scienze',keyPoints:[],quiz:[],flashcards:[]}}});
  });
  await openUpload(page);
  await page.getByRole('button',{name:'Studia Ora'}).click();
  await expect(page.getByText('Elaborazione in corso')).toBeVisible();
  const track = page.getByRole('application',{name:'Percorso della biblioteca'});
  await expect(track).toHaveCount(0);
  const play = page.getByRole('button',{name:'Gioca mentre aspetti'});
  await play.click(); await expect(track).toBeFocused();
  await track.press('ArrowLeft');
  await track.screenshot({path:info.outputPath('pista.png')});
  await page.getByRole('button',{name:'Esci dal gioco'}).click();
  await expect(track).toHaveCount(0);
  await play.click();
  await expect(page.getByRole('button',{name:'Rigioca'})).toBeVisible({timeout:12000});
  await page.getByRole('button',{name:'Rigioca'}).click();
  await expect(track).toBeFocused();
  finish();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('AiTino ha finito');
  await page.getByRole('button',{name:'Vai allo studio'}).click();
  await expect(page.getByRole('button',{name:'Salva Sessione'})).toBeVisible();
  expect(calls).toBe(1);
});

test("nel riassunto lo swipe verticale scorre e quello orizzontale evidenzia", async ({page}, info) => {
  test.skip(info.project.name !== 'mobile', 'Gesto touch della versione mobile');
  await page.addInitScript(() => localStorage.setItem('aitino_current_session', JSON.stringify({
    processedPages:[], studyContent:{title:'Lettura',summary:Array(80).fill('Le stelle illuminano il cielo.').join('\n\n'),
      fullText:'Le stelle', flashcards:[], quiz:[], keyPoints:[]},chatHistory:[],activeTab:'summary',timestamp:Date.now()
  })));
  await page.route('**/api/me',route=>route.fulfill({json:{maxPages:4,allowAudio:false}}));
  await page.goto('/');
  await expect(page.getByText('Generazione audio non abilitata')).toBeVisible();
  await page.getByRole('button',{name:'Attiva modalità evidenziatore'}).click();
  const prose=page.locator('.prose'), first=prose.locator('p').first();
  await first.scrollIntoViewIfNeeded();
  const rect=(await first.boundingBox())!;
  const cdp=await page.context().newCDPSession(page);
  const swipe=async (x:number,y:number,dx:number,dy:number)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let n=1;n<=12;n++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*n/12,y:y+dy*n/12}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  const y=Math.min(575,Math.max(rect.y+120,340));
  await swipe(rect.x+60,y,2,-120);
  await expect.poll(async ()=>(await first.boundingBox())!.y).toBeLessThan(rect.y-20);
  await expect(prose.locator('mark')).toHaveCount(0);
  await first.scrollIntoViewIfNeeded();
  const line=(await first.boundingBox())!;
  await swipe(line.x+3,line.y+line.height/2,90,0);
  await expect(prose.locator('mark').first()).toBeVisible();
});

test("scanner: contorno dal video, rifinitura e salvataggio senza rete", async ({page}) => {
  await page.addInitScript(() => {
    const frame = document.createElement('canvas');
    frame.width=480; frame.height=360;
    const ctx=frame.getContext('2d')!;
    const paint=()=>{ctx.fillStyle='#222';ctx.fillRect(0,0,480,360);
      ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(90,35);ctx.lineTo(410,65);ctx.lineTo(380,324);ctx.lineTo(65,296);ctx.fill();};
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      const stream=frame.captureStream(8);paint();
      const interval=setInterval(()=>{if (stream.active) paint(); else clearInterval(interval);},120);
      return stream;
    }});
  });
  await openUpload(page,0);
  await page.getByRole('button',{name:'Aggiungi pagina'}).click();
  await expect(page.getByText('Bordi trovati. Puoi scattare.')).toBeVisible();
  await page.getByRole('button',{name:'Scatta',exact:true}).click();
  const handles = page.locator('svg circle[cy][cx][fill="white"]');
  await expect(handles).toHaveCount(4);
  const first=handles.first(), box=await first.boundingBox();
  expect(Number(await first.getAttribute('cx'))).toBeGreaterThan(70);
  await page.mouse.move(box!.x+box!.width/2,box!.y+box!.height/2);
  await page.mouse.down(); await page.mouse.move(box!.x+box!.width/2+8,box!.y+box!.height/2+6); await page.mouse.up();
  await page.getByRole('button',{name:/Conferma e Continua/}).click();
  await expect(page.getByAltText('Pagina scansionata')).toBeVisible();
});

test("fotocamera negata: importa una foto senza contorno e conferma la pagina intera", async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator.mediaDevices,'getUserMedia',{
    value:async()=>{throw new DOMException('Non consentito','NotAllowedError');}
  }));
  await openUpload(page,0);
  await page.getByRole('button',{name:'Aggiungi pagina'}).click();
  await expect(page.getByText(/Fotocamera non disponibile/)).toBeVisible();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button',{name:'Scegli foto'}).click();
  const chooser=await choosing;
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas'); c.width=120;c.height=180;
    const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,120,180);
    return c.toDataURL('image/png').split(',')[1];
  });
  await chooser.setFiles({name:'foglio.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  await page.getByRole('button',{name:/Conferma e Continua/}).click();
  await expect(page.getByAltText('Pagina scansionata')).toBeVisible();
});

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
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Iscritti' }).click();
  await expect(page.getByText('Iscritti non disponibili.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aggiorna' })).toBeEnabled();
  expect(calls).toBe(1);
  await page.getByRole('button', { name: 'Aggiorna' }).click();
  await expect(page.getByText('Iscritti non disponibili.')).toHaveCount(0);
  expect(calls).toBe(2);
});
