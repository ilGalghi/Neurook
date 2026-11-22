import { useEffect, useRef, useState, useCallback } from 'react';

export interface EngineEvaluation {
    cp?: number;
    mate?: number;
    depth: number;
    bestMove?: string;
    /** Principal variation (UCI moves separated by spaces). */
    pvh?: string;
    /** FEN of the position this evaluation belongs to. */
    fen?: string;
}

/** Stockfish 18 Lite, single-threaded WASM build (works without COOP/COEP headers). */
export const ENGINE_NAME = 'Stockfish 18';
const ENGINE_URL = `${import.meta.env.BASE_URL}stockfish/stockfish-18-lite-single.js`;

/**
 * Runs Stockfish in a Web Worker and exposes the latest evaluation of the
 * current search.
 *
 * Searches are serialized: starting a new search while another one is running
 * sends `stop` first, and the `bestmove`/`info` lines of the stopped search are
 * discarded, so a stale best move can never be applied to a new position.
 */
export const useStockfish = () => {
    const workerRef = useRef<Worker | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [evaluation, setEvaluation] = useState<EngineEvaluation | null>(null);
    /** A search is running. */
    const searchingRef = useRef(false);
    /** Number of stopped searches whose output must still be ignored. */
    const ignoreRef = useRef(0);
    /**
     * Commands held back until the stopped search has answered: the single-threaded
     * WASM build drops a `go` that arrives while the previous search is still unwinding.
     */
    const queueRef = useRef<string[]>([]);
    const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    /** Watchdog: re-issues the current search if its bestmove never arrives. */
    const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const positionFenRef = useRef<string | undefined>(undefined);
    const lastSearchRef = useRef<{ position: string; go: string; timeout: number } | null>(null);

    useEffect(() => {
        const worker = new Worker(ENGINE_URL);

        worker.onerror = (err) => {
            console.error("Stockfish Worker Error:", err);
        };

        worker.onmessage = (e) => {
            const line = String(e.data);

            if (line === 'uciok') {
                worker.postMessage('isready');
                return;
            }
            if (line === 'readyok') {
                setIsReady(true);
                return;
            }

            // Output of a search we already stopped → drop it, then send what was queued.
            if (ignoreRef.current > 0) {
                if (line.startsWith('bestmove')) {
                    ignoreRef.current--;
                    if (ignoreRef.current === 0) flushQueue();
                }
                return;
            }

            // Example: info depth 10 seldepth 14 multipv 1 score cp 32 nodes 5321 nps 123000 time 43 pv e2e4 e7e5
            if (line.startsWith('info depth')) {
                // Skill Level / UCI_LimitStrength use MultiPV internally: only the main line is the evaluation.
                const multipv = line.match(/ multipv (\d+)/);
                if (multipv && multipv[1] !== '1') return;
                // Bound scores (upperbound/lowerbound) are not final values.
                if (/ (upper|lower)bound/.test(line)) return;

                const depthMatch = line.match(/depth (\d+)/);
                const scoreMatch = line.match(/score cp (-?\d+)/);
                const mateMatch = line.match(/score mate (-?\d+)/);
                const pvMatch = line.match(/ pv (.+)/);

                if (depthMatch && (scoreMatch || mateMatch)) {
                    setEvaluation(prev => ({
                        ...prev,
                        depth: parseInt(depthMatch[1]),
                        cp: scoreMatch ? parseInt(scoreMatch[1]) : undefined,
                        mate: mateMatch ? parseInt(mateMatch[1]) : undefined,
                        pvh: pvMatch ? pvMatch[1] : prev?.pvh,
                        fen: positionFenRef.current,
                    }));
                }
                return;
            }

            if (line.startsWith('bestmove')) {
                searchingRef.current = false;
                if (watchdogRef.current) { clearTimeout(watchdogRef.current); watchdogRef.current = null; }
                const move = line.split(' ')[1];
                // "(none)" = no legal moves (mate / stalemate)
                if (move && move !== '(none)') {
                    setEvaluation(prev => prev ? ({ ...prev, bestMove: move, fen: positionFenRef.current }) : { depth: 0, bestMove: move, fen: positionFenRef.current });
                }
            }
        };

        workerRef.current = worker;
        worker.postMessage('uci');

        return () => {
            worker.terminate();
            workerRef.current = null;
            if (watchdogRef.current) clearTimeout(watchdogRef.current);
            if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
        };
     
    }, []);

    function flushQueue() {
        if (flushTimerRef.current) { clearTimeout(flushTimerRef.current); flushTimerRef.current = null; }
        const queued = queueRef.current;
        queueRef.current = [];
        queued.forEach(cmd => workerRef.current?.postMessage(cmd));
    }

    const sendCommand = useCallback((cmd: string) => {
        if (ignoreRef.current > 0 && cmd !== 'stop') {
            queueRef.current.push(cmd);
            // Safety net: never wait more than 1.5 s for the stopped search to answer.
            if (!flushTimerRef.current) {
                flushTimerRef.current = setTimeout(() => {
                    flushTimerRef.current = null;
                    ignoreRef.current = 0;
                    flushQueue();
                }, 1500);
            }
            return;
        }
        workerRef.current?.postMessage(cmd);
     
    }, []);

    const stop = useCallback(() => {
        if (searchingRef.current) {
            sendCommand('stop');
            ignoreRef.current++;
            searchingRef.current = false;
        }
    }, [sendCommand]);

    const setPosition = useCallback((fen: string) => {
        // UCI requires the engine to be idle before changing position.
        stop();
        positionFenRef.current = fen;
        const cmd = `position fen ${fen}`;
        lastSearchRef.current = { position: cmd, go: '', timeout: 0 };
        sendCommand(cmd);
    }, [sendCommand, stop]);

    const go = useCallback((options: { depth?: number, movetime?: number } = { depth: 20 }) => {
        stop();
        // New search: keep the last score for the UI, drop the previous best move / line.
        setEvaluation(prev => prev ? { cp: prev.cp, mate: prev.mate, depth: 0 } : null);
        let cmd = 'go';
        if (options.depth) cmd += ` depth ${options.depth}`;
        if (options.movetime) cmd += ` movetime ${options.movetime}`;
        searchingRef.current = true;
        sendCommand(cmd);

        // Watchdog: if no bestmove arrives in time, the command was lost — search again.
        const timeout = (options.movetime ?? 8000) + 4000;
        if (lastSearchRef.current) lastSearchRef.current = { ...lastSearchRef.current, go: cmd, timeout };
        if (watchdogRef.current) clearTimeout(watchdogRef.current);
        const arm = (retries: number) => {
            watchdogRef.current = setTimeout(() => {
                const last = lastSearchRef.current;
                if (!searchingRef.current || !last) return;
                console.warn('Stockfish: no answer, restarting the search');
                ignoreRef.current = 0;
                queueRef.current = [];
                workerRef.current?.postMessage('stop');
                ignoreRef.current = 1; // the stop may still produce a stale bestmove
                sendCommand(last.position);
                sendCommand(last.go);
                if (retries > 0) arm(retries - 1);
            }, timeout);
        };
        arm(2);
    }, [sendCommand, stop]);

    const setSkillLevel = useCallback((level: number) => {
        sendCommand(`setoption name Skill Level value ${level}`);
    }, [sendCommand]);

    return {
        isReady,
        evaluation,
        setPosition,
        go,
        stop,
        setSkillLevel,
        sendCommand
    };
};
