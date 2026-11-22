import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chess } from 'chess.js';
import { MiniBoard } from '@/components/Home/MiniBoard';
import { IconButton } from '@/components/m3';

interface LinePlayerProps {
    /** Starting position (default: initial position). */
    fen?: string;
    /** SAN moves to animate. */
    moves: string[];
    orientation?: 'w' | 'b';
    /** ms per move */
    speed?: number;
    className?: string;
}

/**
 * Small looping board that plays a line move by move, like a GIF.
 * Pure CSS board (no drag & drop, no animation library), paused when off-screen.
 */
export const LinePlayer = ({ fen, moves, orientation = 'w', speed = 1100, className }: LinePlayerProps) => {
    const { t } = useTranslation();
    // Pre-compute every position of the line
    const frames = useMemo(() => {
        const chess = new Chess(fen);
        const list: { fen: string; san?: string; from?: string; to?: string; label?: string }[] = [{ fen: chess.fen() }];
        for (const san of moves) {
            const moveNo = chess.moveNumber();
            const white = chess.turn() === 'w';
            try {
                const m = chess.move(san);
                list.push({ fen: chess.fen(), san: m.san, from: m.from, to: m.to, label: `${moveNo}${white ? '.' : '...'} ${m.san}` });
            } catch {
                break;
            }
        }
        return list;
    }, [fen, moves]);

    const [i, setI] = useState(0);
    const [playing, setPlaying] = useState(true);
    const [visible, setVisible] = useState(false);
    const ref = useRef<HTMLDivElement>(null);


    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    useEffect(() => {
        if (!playing || !visible || frames.length < 2) return;
        // hold the final position a bit longer before looping
        const delay = i === frames.length - 1 ? speed * 2.5 : i === 0 ? speed * 1.2 : speed;
        const timer = setTimeout(() => setI(n => (n + 1) % frames.length), delay);
        return () => clearTimeout(timer);
    }, [i, playing, visible, frames.length, speed]);

    const frame = frames[Math.min(i, frames.length - 1)];

    return (
        <div ref={ref} className={className}>
            <div className="aspect-square w-full overflow-hidden rounded-md shadow-elevation-1">
                <MiniBoard fen={frame.fen} orientation={orientation} highlight={frame.from ? [frame.from, frame.to!] : undefined} />
            </div>
            {frames.length > 1 && (
                <div className="mt-1 flex items-center gap-1">
                    <IconButton
                        size="sm"
                        iconSize={20}
                        icon={playing ? 'pause' : 'play_arrow'}
                        label={playing ? t('pause') : t('playLine')}
                        onClick={() => setPlaying(p => !p)}
                    />
                    <IconButton size="sm" iconSize={20} icon="replay" label={t('restart')} onClick={() => { setI(0); setPlaying(true); }} />
                    <span title={t('startPosition')} className="ml-auto truncate font-mono text-label-medium text-on-surface-variant">
                        {frame.label ? `${frame.label} · ` : ''}{i}/{frames.length - 1}
                    </span>
                </div>
            )}
        </div>
    );
};
