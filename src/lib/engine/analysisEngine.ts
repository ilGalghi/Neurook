/**
 * Secondary Stockfish instance used for "what if" questions (e.g. the AI tutor
 * checking a move the user mentions). Independent from the game engine, created
 * lazily and reused; requests are queued and each one is time-capped.
 */
export interface QuickEval {
    /** Score from the side to move, in centipawns (undefined if mate). */
    cp?: number;
    mate?: number;
    depth: number;
    /** Principal variation, UCI moves. */
    pv: string;
}

const ENGINE_URL = `${import.meta.env.BASE_URL}stockfish/stockfish-18-lite-single.js`;

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let queue: Promise<unknown> = Promise.resolve();

const getWorker = (): Promise<Worker> => {
    if (!worker) {
        worker = new Worker(ENGINE_URL);
        const w = worker;
        ready = new Promise<void>((resolve, reject) => {
            const onMsg = (e: MessageEvent) => {
                if (e.data === 'readyok') { w.removeEventListener('message', onMsg); resolve(); }
                if (e.data === 'uciok') w.postMessage('isready');
            };
            w.addEventListener('message', onMsg);
            w.addEventListener('error', reject, { once: true });
            w.postMessage('uci');
        });
    }
    return ready!.then(() => worker!);
};

const run = async (fen: string, depth: number, movetime: number): Promise<QuickEval> => {
    const w = await getWorker();
    return new Promise(resolve => {
        let last: QuickEval = { depth: 0, pv: '' };
        const onMsg = (e: MessageEvent) => {
            const line = String(e.data);
            if (line.startsWith('info depth') && !/ multipv [2-9]/.test(line) && !/(upper|lower)bound/.test(line)) {
                const d = line.match(/depth (\d+)/);
                const cp = line.match(/score cp (-?\d+)/);
                const mate = line.match(/score mate (-?\d+)/);
                const pv = line.match(/ pv (.+)/);
                if (d && (cp || mate)) last = { depth: +d[1], cp: cp ? +cp[1] : undefined, mate: mate ? +mate[1] : undefined, pv: pv ? pv[1] : last.pv };
            } else if (line.startsWith('bestmove')) {
                w.removeEventListener('message', onMsg);
                resolve(last);
            }
        };
        w.addEventListener('message', onMsg);
        w.postMessage('setoption name UCI_LimitStrength value false');
        w.postMessage('setoption name Skill Level value 20');
        w.postMessage(`position fen ${fen}`);
        w.postMessage(`go depth ${depth} movetime ${movetime}`);
    });
};

/** Full-strength evaluation of a position (queued, time-capped). */
export const quickEvaluate = (fen: string, depth = 14, movetime = 1500): Promise<QuickEval> => {
    const job = queue.then(() => run(fen, depth, movetime));
    queue = job.catch(() => undefined);
    return job;
};
