import { KokoroTTS, env } from 'kokoro-js';

let tts: Awaited<ReturnType<typeof KokoroTTS.from_pretrained>> | null = null;
let initPromise: Promise<void> | null = null;

const IDB_NAME = 'gm_coach_voice_chunks';
const IDB_STORE = 'chunks';
const CACHE_NAME = 'voice-models-v1';

function openChunkDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getSavedChunks(key: string): Promise<Uint8Array[]> {
  try {
    const db = await openChunkDb();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveChunks(key: string, chunks: Uint8Array[]): Promise<void> {
  try {
    const db = await openChunkDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(chunks, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IDB errors
  }
}

async function clearChunks(key: string): Promise<void> {
  try {
    const db = await openChunkDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

/**
 * Resumable HTTP Range downloader -> IndexedDB chunks -> Cache Storage promotion.
 */
async function resumableFetchToCache(
  url: string,
  cacheKey: string,
  onProgress: (loaded: number, total: number) => void
): Promise<boolean> {
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(CACHE_NAME);
    const existing = await cache.match(url);
    if (existing) return true;
  }

  const saved = await getSavedChunks(cacheKey);
  let offset = saved.reduce((sum, c) => sum + c.byteLength, 0);

  const headers: HeadersInit = offset > 0 ? { Range: `bytes=${offset}-` } : {};
  const res = await fetch(url, { headers });
  if (!res.ok && res.status !== 206) {
    return false;
  }

  const chunks = res.status === 206 ? [...saved] : [];
  if (res.status !== 206) offset = 0;

  const contentLen = Number(res.headers.get('content-length') || 0);
  const totalBytes = offset + contentLen;

  const reader = res.body?.getReader();
  if (!reader) return false;

  let loaded = offset;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      await saveChunks(cacheKey, chunks);
      onProgress(loaded, totalBytes > 0 ? totalBytes : loaded);
    }
  }

  const merged = new Blob(chunks as BlobPart[], { type: 'application/octet-stream' });
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(url, new Response(merged, { status: 200 }));
  }
  await clearChunks(cacheKey);
  return true;
}

async function ensureInit(supabaseBucketUrl?: string | null) {
  if (tts) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!supabaseBucketUrl) {
      throw new Error('Supabase voice-models bucket URL is not configured.');
    }

    // Attempt resumable download of split model files from Supabase Storage (under 50 MB each)
    const part1Url = `${supabaseBucketUrl}/kokoro-q8.part1`;
    const part2Url = `${supabaseBucketUrl}/kokoro-q8.part2`;

    const partProgress = { p1Loaded: 0, p1Total: 44 * 1024 * 1024, p2Loaded: 0, p2Total: 44 * 1024 * 1024 };
    const reportCombined = () => {
      const sumLoaded = partProgress.p1Loaded + partProgress.p2Loaded;
      const sumTotal = partProgress.p1Total + partProgress.p2Total;
      const pct = Math.min(95, Math.round((sumLoaded / Math.max(1, sumTotal)) * 100));
      self.postMessage({
        type: 'progress',
        progress: pct,
        loadedMb: Math.round((sumLoaded / (1024 * 1024)) * 10) / 10,
        totalMb: Math.round((sumTotal / (1024 * 1024)) * 10) / 10,
      });
    };

    const ok1 = await resumableFetchToCache(part1Url, 'kokoro-q8.part1', (l, t) => {
      partProgress.p1Loaded = l;
      if (t > 0) partProgress.p1Total = t;
      reportCombined();
    });
    const ok2 = ok1
      ? await resumableFetchToCache(part2Url, 'kokoro-q8.part2', (l, t) => {
          partProgress.p2Loaded = l;
          if (t > 0) partProgress.p2Total = t;
          reportCombined();
        })
      : false;

    if (!ok1 || !ok2) {
      throw new Error(
        'Voice model files not found in Supabase voice-models bucket. Using Standard Voice.'
      );
    }

    // Point Transformers.js remoteHost to Supabase voice-models bucket (zero Hugging Face URLs)
    const runtimeEnv = env as unknown as Record<string, unknown>;
    runtimeEnv.remoteHost = `${supabaseBucketUrl}/`;
    runtimeEnv.remotePathTemplate = '{model}/';

    tts = await KokoroTTS.from_pretrained('kokoro-q8', {
      dtype: 'q8',
      device: 'wasm',
    });

    // Only emit ready after ONNX session finishes initializing in memory
    self.postMessage({ type: 'ready' });
  })();

  return initPromise;
}

self.onmessage = async (e: MessageEvent) => {
  const msg = e.data as
    | { type: 'init'; supabaseBucketUrl?: string | null }
    | { type: 'speak'; id: number; text: string; voice: string; supabaseBucketUrl?: string | null };

  if (msg.type === 'init') {
    try {
      await ensureInit(msg.supabaseBucketUrl);
    } catch (err) {
      initPromise = null;
      self.postMessage({
        type: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (msg.type === 'speak') {
    try {
      await ensureInit(msg.supabaseBucketUrl);
      if (!tts) return;
      const result = await tts.generate(msg.text, {
        voice: msg.voice as Parameters<typeof tts.generate>[1] extends { voice?: infer V } ? V : never,
      });
      const samples = new Float32Array(result.audio);
      self.postMessage(
        {
          type: 'audio',
          id: msg.id,
          samples,
          sampleRate: result.sampling_rate || 24000,
        },
        { transfer: [samples.buffer] }
      );
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: msg.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
};
