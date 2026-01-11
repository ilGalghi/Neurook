import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiService {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;

    constructor(apiKey?: string) {
        if (apiKey) {
            this.init(apiKey);
        }
    }

    init(apiKey: string) {
        if (!apiKey) {
            console.warn("GeminiService: apiKey is empty");
            return;
        }
        console.log("GeminiService: Initializing with key", apiKey.substring(0, 4) + '...');
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    }

    async getAnalysis(fen: string, evalData: any, history: string[]) {
        if (!this.model) throw new Error("API Key not set");

        const prompt = `
        Act as a Chess Grandmaster Tutor. The user playing against the engine is always White. 
        Analyze this position: FEN: ${fen}
        Engine Evaluation: ${JSON.stringify(evalData)}
        History: ${history.join(' ')}
        
        Provide a concise, helpful comment on the position, pointing out plans or tactical themes.
        keep it short (max 3 sentences).
        `;

        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    }

    async analyzeBestMove(fen: string, bestMove: string, evalData: any, language: string = 'en') {
        if (!this.model) throw new Error("API Key not set");

        const isItalian = language.startsWith('it');

        const prompt = `
        Act as a Chess Grandmaster Tutor. The user playing against the engine is always White.
        Position FEN: ${fen}
        The engine suggests playing: ${bestMove}
        Engine Evaluation: ${JSON.stringify(evalData)}
        
        Explain why ${bestMove} is a good move in this position.
        Explain the tactical or positional idea behind it.
        Keep it concise (max 3 sentences).
        
        IMPORTANT: Answer in ${isItalian ? 'ITALIAN' : 'ENGLISH'}.
        Target audience: ${isItalian ? 'Italian' : 'English'} chess player.
        Use clear and natural ${isItalian ? 'Italian' : 'English'} chess terminology.
        Format your response using Markdown (bold for key terms or moves).
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            throw e;
        }
    }

    async analyzeUserMove(fen: string, lastMove: string, evalData: any, language: string = 'en') {
        if (!this.model) throw new Error("API Key not set");

        const isItalian = language.startsWith('it');

        const prompt = `
        Act as a Chess Grandmaster Tutor. The user playing against the engine is always White.
        Current Position FEN: ${fen}
        The last move played was: ${lastMove}
        Engine Evaluation: ${JSON.stringify(evalData)}
        
        Analyze this specific move (${lastMove}).
        Was it a good move, a mistake, or a blunder?
        Explain WHY in 2-3 sentences.
        
        IMPORTANT: Answer in ${isItalian ? 'ITALIAN' : 'ENGLISH'}.
        Target audience: ${isItalian ? 'Italian' : 'English'} chess player.
        Use clear and natural ${isItalian ? 'Italian' : 'English'} chess terminology.
        Format your response using Markdown (bold for key terms or moves).
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            throw e;
        }
    }

    async chat(message: string, context: { fen: string, pgn: string, evalData: any, gameStatus?: { isOver: boolean, winner: string | null, reason: string | null } }) {
        if (!this.model) {
            console.error("GeminiService: API Key not set or model initialization failed.");
            window.ipcRenderer?.send('log', "GeminiService: API Key missing or init failed");
            throw new Error("API Key not set");
        }

        let gameStatusInfo = "";
        if (context.gameStatus?.isOver) {
            gameStatusInfo = `
            The game is OVER.
            Result: ${context.gameStatus.winner ? (context.gameStatus.winner === 'white' ? 'White won' : 'Black won') : 'Draw'}.
            Reason: ${context.gameStatus.reason}.
            `;
        }

        const prompt = `
         Context: 
         Current FEN: ${context.fen}
         Game History (PGN): ${context.pgn}
         Eval: ${JSON.stringify(context.evalData)}
         The user playing against the engine is always White.
         ${gameStatusInfo}
         User Question: ${message}
         
         Answer as a Chess Tutor.
         `;

        console.log('Gemini Request Prompt:', prompt);
        window.ipcRenderer?.send('log', `Gemini Request: ${message}`);
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            window.ipcRenderer?.send('log', `Gemini Response length: ${response.text().length}`);
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            window.ipcRenderer?.send('log', `Gemini API Error: ${e.message}`);
            throw e;
        }
    }
}

export const geminiService = new GeminiService();
