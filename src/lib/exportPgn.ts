import { difficultyToElo } from '@/lib/chess/eval';

export interface PgnMeta {
    playerName?: string;
    playerColor?: 'w' | 'b';
    difficulty?: number;
    result?: 'win' | 'loss' | 'draw';
}

const difficultyToEloLabel = (d: number) => (d === 24 ? 'MAX' : String(difficultyToElo(d)));

/** Keeps only the move text (saved games may already contain PGN headers and a result). */
const moveText = (pgn: string) => pgn
    .replace(/\[[^\]]*\]\s*/g, '')
    .replace(/\s*(1-0|0-1|1\/2-1\/2|\*)\s*$/, '')
    .trim();

export function buildPgn(moves: string, meta: PgnMeta = {}): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const player = meta.playerName || 'Player';
    const elo = meta.difficulty !== undefined ? `Stockfish (ELO ${difficultyToEloLabel(meta.difficulty)})` : 'Stockfish';
    const white = meta.playerColor === 'b' ? elo : player;
    const black = meta.playerColor === 'b' ? player : elo;
    const resultStr = meta.result === 'win'
        ? (meta.playerColor === 'b' ? '0-1' : '1-0')
        : meta.result === 'loss'
            ? (meta.playerColor === 'b' ? '1-0' : '0-1')
            : meta.result === 'draw' ? '1/2-1/2' : '*';

    return (
        `[Event "Caissa Node"]\n` +
        `[Date "${date}"]\n` +
        `[White "${white}"]\n` +
        `[Black "${black}"]\n` +
        `[Result "${resultStr}"]\n\n` +
        `${moveText(moves)} ${resultStr}\n`
    );
}

export const isAndroid = (): boolean =>
    typeof (window as any).Capacitor !== 'undefined';

export async function sharePgn(pgn: string, filename = 'partita.pgn'): Promise<'shared' | 'downloaded' | 'copied'> {
    // On Android (Capacitor), copy to clipboard directly — file downloads don't work well
    if (isAndroid()) {
        await navigator.clipboard.writeText(pgn);
        return 'copied';
    }

    // Try Web Share API with file (native mobile share sheet)
    if (typeof navigator.share === 'function') {
        try {
            const file = new File([pgn], filename, { type: 'application/x-chess-pgn' });
            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], title: 'Chess PGN — Caissa Node' });
                return 'shared';
            }
            // Text-only share (no file support)
            await navigator.share({ text: pgn, title: 'Chess PGN — Caissa Node' });
            return 'shared';
        } catch (e: any) {
            // User cancelled or permission denied — fall through to download
            if (e?.name === 'AbortError') throw e;
        }
    }

    // Desktop: trigger file download
    try {
        const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return 'downloaded';
    } catch {
        // Last resort: clipboard
        await navigator.clipboard.writeText(pgn);
        return 'copied';
    }
}
