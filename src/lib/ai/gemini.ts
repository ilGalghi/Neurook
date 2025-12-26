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
        this.model = this.genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    }

    async getAnalysis(fen: string, evalData: any, history: string[]) {
        if (!this.model) throw new Error("API Key not set");

        const prompt = `
        Act as a Chess Grandmaster Tutor. 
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

    async chat(message: string, context: { fen: string, evalData: any }) {
        if (!this.model) {
            console.error("GeminiService: API Key not set or model initialization failed.");
            window.ipcRenderer?.send('log', "GeminiService: API Key missing or init failed");
            throw new Error("API Key not set");
        }

        const prompt = `
         Context: FEN: ${context.fen}, Eval: ${JSON.stringify(context.evalData)}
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
