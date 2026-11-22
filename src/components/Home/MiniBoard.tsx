import React from 'react';
import { useTheme } from '@/lib/theme/ThemeProvider';

// SVG piece components for consistent styling
const PieceSVGs: Record<string, (color: 'white' | 'black') => React.ReactNode> = {
    K: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <g fill={c === 'white' ? '#fff' : '#000'} stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22.5 11.63V6M20 8h5"/>
                <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill={c === 'white' ? '#fff' : '#000'} strokeLinecap="butt"/>
                <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill={c === 'white' ? '#fff' : '#000'}/>
                <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/>
            </g>
        </svg>
    ),
    Q: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <g fill={c === 'white' ? '#fff' : '#000'} stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinejoin="round">
                <circle cx="6" cy="12" r="2.5"/>
                <circle cx="14" cy="9" r="2.5"/>
                <circle cx="22.5" cy="8" r="2.5"/>
                <circle cx="31" cy="9" r="2.5"/>
                <circle cx="39" cy="12" r="2.5"/>
                <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-3.5-7-5.5 10-5.5-10-3.5 7-7.5-11.5L9 26z" strokeLinecap="butt"/>
                <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" strokeLinecap="butt"/>
                <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/>
            </g>
        </svg>
    ),
    R: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <g fill={c === 'white' ? '#fff' : '#000'} stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinejoin="round">
                <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" strokeLinecap="butt"/>
                <path d="M34 14l-3 3H14l-3-3"/>
                <path d="M31 17v12.5H14V17" strokeLinecap="butt" strokeLinejoin="miter"/>
                <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
                <path d="M11 14h23" fill="none" strokeLinejoin="miter"/>
            </g>
        </svg>
    ),
    B: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <g fill={c === 'white' ? '#fff' : '#000'} stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
                <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
                <circle cx="22.5" cy="8" r="2.5"/>
                <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" strokeLinejoin="miter"/>
            </g>
        </svg>
    ),
    N: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <g fill="none" stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinejoin="round">
                <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill={c === 'white' ? '#fff' : '#000'}/>
                <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill={c === 'white' ? '#fff' : '#000'}/>
                <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill={c === 'white' ? '#000' : '#fff'} stroke={c === 'white' ? '#000' : '#fff'}/>
                <path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill={c === 'white' ? '#000' : '#fff'} stroke={c === 'white' ? '#000' : '#fff'}/>
            </g>
        </svg>
    ),
    P: (c) => (
        <svg viewBox="0 0 45 45" className="w-full h-full">
            <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill={c === 'white' ? '#fff' : '#000'} stroke={c === 'white' ? '#000' : '#fff'} strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
    ),
};

interface MiniBoardProps {
    fen: string;
    /** Squares to highlight (e.g. last move). */
    highlight?: string[];
    /** Side shown at the bottom. */
    orientation?: 'w' | 'b';
}

// Parse FEN to get board state
const parseFen = (fen: string): (string | null)[][] => {
    const board: (string | null)[][] = [];
    const rows = fen.split(' ')[0].split('/');
    
    for (const row of rows) {
        const boardRow: (string | null)[] = [];
        for (const char of row) {
            if (/\d/.test(char)) {
                for (let i = 0; i < parseInt(char); i++) {
                    boardRow.push(null);
                }
            } else {
                boardRow.push(char);
            }
        }
        board.push(boardRow);
    }
    return board;
};

export const MiniBoard: React.FC<MiniBoardProps> = ({ fen, highlight, orientation = 'w' }) => {
    const parsed = parseFen(fen);
    const { boardColors } = useTheme();
    // Board seen from Black: flip both ranks and files
    const rows = orientation === 'b' ? parsed.map(r => [...r].reverse()).reverse() : parsed;

    return (
        <div className="grid grid-cols-8 w-full h-full">
            {rows.map((row, rowIndex) => (
                row.map((piece, colIndex) => {
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    const file = orientation === 'b' ? 7 - colIndex : colIndex;
                    const rank = orientation === 'b' ? rowIndex + 1 : 8 - rowIndex;
                    const square = String.fromCharCode(97 + file) + rank;
                    const lit = highlight?.includes(square);
                    const pieceType = piece?.toUpperCase() as keyof typeof PieceSVGs;
                    const pieceColor = piece && piece === piece.toUpperCase() ? 'white' : 'black';

                    return (
                        <div
                            key={`${rowIndex}-${colIndex}`}
                            className="relative aspect-square flex items-center justify-center p-[2px]"
                            style={{ backgroundColor: isLight ? boardColors.light : boardColors.dark }}
                        >
                            {lit && <span className="absolute inset-0 bg-yellow-300/55" />}
                            <span className="relative h-full w-full">
                                {piece && PieceSVGs[pieceType] && PieceSVGs[pieceType](pieceColor)}
                            </span>
                        </div>
                    );
                })
            ))}
        </div>
    );
};
