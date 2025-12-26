import { useEffect, useRef, useState, useCallback } from 'react';

export interface EngineEvaluation {
    cp?: number;
    mate?: number;
    depth: number;
    bestMove?: string;
    pvh?: string; // Principal Variation
}

export const useStockfish = () => {
    const workerRef = useRef<Worker | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [evaluation, setEvaluation] = useState<EngineEvaluation | null>(null);

    useEffect(() => {
        // Initialize worker
        // Initialize worker
        // We use stockfish.wasm.js which loads stockfish.wasm
        // We construct the worker pointing to the public file. 
        // In Vite dev and production, files in public/ are served at root.
        let workerUrl = '/stockfish/stockfish.wasm.js';

        // Handle weird base path issues if necessary, but starting with root relative is standard.
        const worker = new Worker(workerUrl);

        worker.onerror = (err) => {
            console.error("Stockfish Worker Error:", err);
        };

        worker.onmessage = (e) => {
            const line = e.data;
            // console.log('SF: ' + line); // Debug

            if (line === 'uciok') {
                setIsReady(true);
            }
            if (line === 'readyok') {
                // Engine ready
            }

            // Parse evaluation
            // Example: info depth 10 seldepth 14 multipv 1 score cp 32 nodes 5321 nps 123000 tbhits 0 time 43 pv e2e4 e7e5
            if (line.startsWith('info depth')) {
                const depthMatch = line.match(/depth (\d+)/);
                const scoreMatch = line.match(/score cp (-?\d+)/);
                const mateMatch = line.match(/score mate (-?\d+)/);
                const pvMatch = line.match(/ pv (.+)/);

                if (depthMatch) {
                    setEvaluation(prev => ({
                        ...prev,
                        depth: parseInt(depthMatch[1]),
                        cp: scoreMatch ? parseInt(scoreMatch[1]) : prev?.cp,
                        mate: mateMatch ? parseInt(mateMatch[1]) : undefined, // If mate found, cp is usually undefined or irrelevant
                        pvh: pvMatch ? pvMatch[1] : prev?.pvh
                    }));
                }
            }

            if (line.startsWith('bestmove')) {
                const parts = line.split(' ');
                if (parts[1]) {
                    setEvaluation(prev => prev ? ({ ...prev, bestMove: parts[1] }) : { depth: 0, bestMove: parts[1] });
                }
            }
        };

        workerRef.current = worker;

        // Init UCI
        worker.postMessage('uci');

        return () => {
            worker.terminate();
        };
    }, []);

    const sendCommand = useCallback((cmd: string) => {
        if (workerRef.current) {
            workerRef.current.postMessage(cmd);
        }
    }, []);

    const setPosition = useCallback((fen: string) => {
        sendCommand(`position fen ${fen}`);
    }, [sendCommand]);

    const go = useCallback((options: { depth?: number, movetime?: number } = { depth: 20 }) => {
        let cmd = 'go';
        if (options.depth) cmd += ` depth ${options.depth}`;
        if (options.movetime) cmd += ` movetime ${options.movetime}`;
        sendCommand(cmd);
    }, [sendCommand]);

    const stop = useCallback(() => {
        sendCommand('stop');
    }, [sendCommand]);

    const setSkillLevel = useCallback((level: number) => {
        // Skill Level is usually 0-20
        sendCommand(`setoption name Skill Level value ${level}`);
        // Optionally Limit Strength if needed for lower ELO
        // sendCommand('setoption name UCI_LimitStrength value true');
        // sendCommand(`setoption name UCI_Elo value ${elo}`);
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
