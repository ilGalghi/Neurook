import React from 'react';

// Piece unicode symbols
const PIECE_SYMBOLS: Record<string, string> = {
    'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
    'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
};

interface MiniBoardProps {
    fen: string;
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

export const MiniBoard: React.FC<MiniBoardProps> = ({ fen }) => {
    const board = parseFen(fen);
    
    return (
        <div className="grid grid-cols-8 w-full h-full">
            {board.map((row, rowIndex) => (
                row.map((piece, colIndex) => {
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    return (
                        <div
                            key={`${rowIndex}-${colIndex}`}
                            className={`aspect-square flex items-center justify-center text-[0.5rem] sm:text-xs
                                       ${isLight ? 'bg-[#e9edcc]' : 'bg-[#779954]'}`}
                        >
                            {piece && (
                                <span className={piece === piece.toUpperCase() ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]' : 'text-black'}>
                                    {PIECE_SYMBOLS[piece]}
                                </span>
                            )}
                        </div>
                    );
                })
            ))}
        </div>
    );
};
