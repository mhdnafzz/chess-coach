import { KokoroTTS } from 'kokoro-js';

let tts: Awaited<ReturnType<typeof KokoroTTS.from_pretrained>> | null = null;
let initPromise: Promise<void> | null = null;

// Track per-file download bytes so overall progress % and MB stay smooth and accurate
const fileProgress = new Map<string, { loaded: number; total: number }>();

async function ensureInit() {
  if (tts) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: {
        file?: string;
        loaded?: number;
        total?: number;
        progress?: number;
        status?: string;
      }) => {
        if (info?.file && typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
          fileProgress.set(info.file, { loaded: info.loaded, total: info.total });
          let sumLoaded = 0;
          let sumTotal = 0;
          for (const entry of fileProgress.values()) {
            sumLoaded += entry.loaded;
            sumTotal += entry.total;
          }
          const pct = sumTotal > 0 ? Math.min(99, Math.round((sumLoaded / sumTotal) * 100)) : 0;
          self.postMessage({
            type: 'progress',
            progress: pct,
            loadedMb: Math.round((sumLoaded / (1024 * 1024)) * 10) / 10,
            totalMb: Math.round((sumTotal / (1024 * 1024)) * 10) / 10,
          });
        } else if (typeof info?.progress === 'number') {
          self.postMessage({
            type: 'progress',
            progress: Math.min(99, Math.round(info.progress)),
            loadedMb: 0,
            totalMb: 88.6,
          });
        }
      },
    });
    self.postMessage({ type: 'ready' });
  })();

  return initPromise;
}

self.onmessage = async (e: MessageEvent) => {
  const msg = e.data as
    | { type: 'init' }
    | { type: 'speak'; id: number; text: string; voice: string };

  if (msg.type === 'init') {
    try {
      await ensureInit();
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
      await ensureInit();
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
