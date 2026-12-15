import { KokoroTTS } from 'kokoro-js';

let tts: Awaited<ReturnType<typeof KokoroTTS.from_pretrained>> | null = null;
let initPromise: Promise<void> | null = null;

async function ensureInit() {
  if (tts) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    const tryLoad = async (device: 'webgpu' | 'wasm') => {
      return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q4',
        device,
        progress_callback: (info: { progress?: number; status?: string }) => {
          if (typeof info?.progress === 'number') {
            self.postMessage({
              type: 'progress',
              progress: Math.round(info.progress),
            });
          }
        },
      });
    };

    try {
      tts = await tryLoad(hasWebGpu ? 'webgpu' : 'wasm');
    } catch {
      tts = await tryLoad('wasm');
    }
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
