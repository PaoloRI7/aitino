import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.js";

test(
  "il server applica il permesso audio salvato prima del provider e della quota",
  { timeout: 20000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "aitino-audio-"));
    const path = join(dir, "settings.sqlite");
    const store = new Store(path);
    store.writeSettings({ roles: { free: { allowAudio: false } } });
    store.close();
    const probe = createServer().listen(0, "127.0.0.1");
    await once(probe, "listening");
    const port = probe.address().port;
    await new Promise((resolve) => probe.close(resolve));
    const child = spawn(process.execPath, ["server/index.js"], {
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: String(port),
        AI_ALLOW_GUEST: "true",
        AITINO_DATA_PATH: path,
        OPENROUTER_API_KEY: "",
        SUPABASE_URL: "",
        ADMIN_TOKEN: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const exited = once(child, "exit");
    try {
      await Promise.race([
        once(child.stdout, "data"),
        exited.then(() => {
          throw Error("Server non avviato");
        }),
      ]);
      const url = `http://127.0.0.1:${port}`;
      assert.equal(
        (await (await fetch(`${url}/api/me`)).json()).allowAudio,
        false,
      );
      const response = await fetch(`${url}/api/speech`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Una lezione di prova." }),
      });
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, "AUDIO_DISABLED");
      const saved = new Store(path);
      try {
        assert.equal(saved.usage().used, 0);
      } finally {
        saved.close();
      }
    } finally {
      child.kill();
      await exited;
      await rm(dir, { force: true, recursive: true });
    }
  },
);
