import { useEffect, useRef, useState, useCallback } from 'react';

export interface EngineEvaluation {
    cp?: number;
    mate?: number;
    depth: number;
    bestMove?: string;
    /** Principal variation (UCI moves separated by spaces). */
    pvh?: string;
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

            // Output of a search we already stopped → drop it.
            if (ignoreRef.current > 0) {
                if (line.startsWith('bestmove')) ignoreRef.current--;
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
                    }));
                }
                return;
            }

            if (line.startsWith('bestmove')) {
                searchingRef.current = false;
                const move = line.split(' ')[1];
                // "(none)" = no legal moves (mate / stalemate)
                if (move && move !== '(none)') {
                    setEvaluation(prev => prev ? ({ ...prev, bestMove: move }) : { depth: 0, bestMove: move });
                }
            }
        };

        workerRef.current = worker;
        worker.postMessage('uci');

        return () => {
            worker.terminate();
            workerRef.current = null;
        };
    }, []);

    const sendCommand = useCallback((cmd: string) => {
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
        sendCommand(`position fen ${fen}`);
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
