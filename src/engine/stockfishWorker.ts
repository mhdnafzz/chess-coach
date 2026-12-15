import type { Color } from 'chess.js';
import type { EvalScore } from '../types/chess';

export interface EngineLine {
  multipv: number;
  depth: number;
  score: EvalScore;
  pv: string[];
}

export interface EngineEvalResult {
  bestMove: string;
  lines: EngineLine[];
  primaryScore: EvalScore;
  primaryPv: string[];
  secondBestScore?: EvalScore;
}

interface PendingCommand {
  resolve: (result: EngineEvalResult) => void;
  reject: (err: Error) => void;
  turn: Color;
  linesMap: Map<number, EngineLine>;
}

/**
 * Single-threaded Stockfish WASM Web Worker wrapper.
 * Loads `/stockfish/stockfish.js` (and its adjacent `.wasm` file) from `public/stockfish/`.
 * Serializes all UCI `go` commands through a strict queue so concurrent evaluations never collide.
 */
export class StockfishService {
  private worker: Worker | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private queue: Array<() => void> = [];
  private busy = false;
  private current: PendingCommand | null = null;

  async init(): Promise<void> {
    if (this.ready && this.worker) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = new Worker('/stockfish/stockfish.js');
        this.worker = worker;

        let uciOk = false;
        const timeout = window.setTimeout(() => {
          if (!this.ready) {
            reject(new Error('Stockfish worker timed out during initialization.'));
          }
        }, 20000);

        worker.onmessage = (e: MessageEvent) => {
          const line = typeof e.data === 'string' ? e.data : String(e.data ?? '');
          if (!uciOk && line === 'uciok') {
            uciOk = true;
            worker.postMessage('isready');
            return;
          }
          if (!this.ready && line === 'readyok') {
            this.ready = true;
            window.clearTimeout(timeout);
            resolve();
            return;
          }
          this.handleEngineLine(line);
        };

        worker.onerror = (err) => {
          window.clearTimeout(timeout);
          const msg = err.message || 'Failed to load Stockfish Web Worker';
          if (!this.ready) {
            reject(new Error(msg));
          } else if (this.current) {
            this.current.reject(new Error(msg));
            this.current = null;
            this.finishTask();
          }
        };

        worker.postMessage('uci');
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return this.initPromise;
  }

  private handleEngineLine(line: string) {
    if (!this.current) return;

    if (line.startsWith('info ') && line.includes(' pv ')) {
      const parsed = this.parseInfoLine(line, this.current.turn);
      if (parsed) {
        this.current.linesMap.set(parsed.multipv, parsed);
      }
    } else if (line.startsWith('bestmove ')) {
      const parts = line.trim().split(/\s+/);
      const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      const lines = Array.from(this.current.linesMap.values()).sort(
        (a, b) => a.multipv - b.multipv
      );

      const primary = lines[0];
      const second = lines[1];

      const result: EngineEvalResult = {
        bestMove: bestMove || primary?.pv[0] || '',
        lines,
        primaryScore: primary?.score ?? { type: 'cp', value: 0 },
        primaryPv: primary?.pv ?? (bestMove ? [bestMove] : []),
        secondBestScore: second?.score,
      };

      const { resolve } = this.current;
      this.current = null;
      resolve(result);
      this.finishTask();
    }
  }

  private parseInfoLine(line: string, turn: Color): EngineLine | null {
    const depthMatch = line.match(/\bdepth\s+(\d+)/);
    const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
    const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
    const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
    const pvMatch = line.match(/\bpv\s+(.+)$/);

    if (!pvMatch || (!cpMatch && !mateMatch)) return null;

    const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;
    const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
    const pv = pvMatch[1].trim().split(/\s+/);

    const sign = turn === 'w' ? 1 : -1;
    let score: EvalScore;
    if (mateMatch) {
      score = { type: 'mate', value: parseInt(mateMatch[1], 10) * sign };
    } else {
      score = { type: 'cp', value: parseInt(cpMatch![1], 10) * sign };
    }

    return { multipv, depth, score, pv };
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        this.busy = true;
        fn().then(resolve, reject);
      };
      if (!this.busy) {
        run();
      } else {
        this.queue.push(run);
      }
    });
  }

  private finishTask() {
    this.busy = false;
    const next = this.queue.shift();
    if (next) next();
  }

  async evaluatePosition(
    fen: string,
    depth = 12,
    multiPv = 1
  ): Promise<EngineEvalResult> {
    await this.init();
    const turn: Color = fen.split(' ')[1] === 'b' ? 'b' : 'w';

    return this.enqueue<EngineEvalResult>(() => {
      return new Promise<EngineEvalResult>((resolve, reject) => {
        if (!this.worker) {
          this.finishTask();
          reject(new Error('Stockfish worker not initialized'));
          return;
        }
        this.current = {
          resolve,
          reject,
          turn,
          linesMap: new Map(),
        };
        this.worker.postMessage(`setoption name MultiPV value ${multiPv}`);
        this.worker.postMessage('setoption name UCI_LimitStrength value false');
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth}`);
      });
    });
  }

  async getBotMove(
    fen: string,
    options: { elo: number; depth: number; noiseChance: number }
  ): Promise<{ moveUci: string; evalScore: EvalScore }> {
    await this.init();
    const turn: Color = fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const useMultiPv = options.elo < 1600 || options.noiseChance > 0 ? 5 : 2;
    const effectiveDepth =
      options.elo <= 500 ? Math.min(options.depth, 4) : options.depth;

    const result = await this.enqueue<EngineEvalResult>(() => {
      return new Promise<EngineEvalResult>((resolve, reject) => {
        if (!this.worker) {
          this.finishTask();
          reject(new Error('Stockfish worker not initialized'));
          return;
        }
        this.current = {
          resolve,
          reject,
          turn,
          linesMap: new Map(),
        };
        this.worker.postMessage(`setoption name MultiPV value ${useMultiPv}`);
        if (options.elo < 2400) {
          const clampedElo = Math.max(1320, Math.min(2850, options.elo));
          this.worker.postMessage('setoption name UCI_LimitStrength value true');
          this.worker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
        } else {
          this.worker.postMessage('setoption name UCI_LimitStrength value false');
        }
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${effectiveDepth}`);
      });
    });

    // Elo-weighted MultiPV candidate selection
    let chosenMove = result.bestMove;
    if (result.lines.length > 1) {
      const roll = Math.random();
      if (options.elo <= 500) {
        // 300-500 Elo: pick across top 4-5 candidate moves with natural beginner oversights
        const weights = [0.24, 0.24, 0.22, 0.18, 0.12].slice(0, result.lines.length);
        const total = weights.reduce((a, b) => a + b, 0);
        let acc = 0;
        for (let i = 0; i < weights.length; i++) {
          acc += weights[i] / total;
          if (roll <= acc) {
            chosenMove = result.lines[i]?.pv[0] || chosenMove;
            break;
          }
        }
      } else if (options.elo <= 1200) {
        // 750-1200 Elo: favor top 2-3 candidate moves
        const weights = [0.55, 0.28, 0.17].slice(0, result.lines.length);
        const total = weights.reduce((a, b) => a + b, 0);
        let acc = 0;
        for (let i = 0; i < weights.length; i++) {
          acc += weights[i] / total;
          if (roll <= acc) {
            chosenMove = result.lines[i]?.pv[0] || chosenMove;
            break;
          }
        }
      } else if (options.elo < 1600 && roll < 0.18) {
        chosenMove = result.lines[1]?.pv[0] || chosenMove;
      }
    }

    return {
      moveUci: chosenMove,
      evalScore: result.primaryScore,
    };
  }

  stopCurrent(): void {
    if (this.worker && this.busy) {
      this.worker.postMessage('stop');
    }
  }

  destroy(): void {
    this.queue = [];
    this.current = null;
    this.busy = false;
    this.ready = false;
    this.initPromise = null;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const stockfish = new StockfishService();
