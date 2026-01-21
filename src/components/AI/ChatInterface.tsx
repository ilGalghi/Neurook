import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { geminiService } from '@/lib/ai/gemini';
import Markdown from 'react-markdown';

export interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
}

interface ChatInterfaceProps {
    messages: ChatMessage[];
    onSendMessage: (message: string) => void;
    loading: boolean;
}

export const ChatInterface = ({ 
    messages,
    onSendMessage,
    loading
}: ChatInterfaceProps) => {
    const [input, setInput] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [hasKey, setHasKey] = useState(false);

    // Ref for auto-scrolling - use container ref instead of end element
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        if (messagesContainerRef.current) {
            messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
        }
    }, [messages]);

    useEffect(() => {
        const envKey = import.meta.env.VITE_GEMINI_API_KEY;
        const localKey = localStorage.getItem('GEMINI_API_KEY');
        const key = envKey || localKey;

        if (key) {
            geminiService.init(key);
            setApiKey(key);
            setHasKey(true);
        }
    }, []);

    const saveKey = () => {
        if (apiKey.trim()) {
            localStorage.setItem('GEMINI_API_KEY', apiKey);
            geminiService.init(apiKey);
            setHasKey(true);
        }
    };

    const handleSend = () => {
        if (!input.trim() || !hasKey) return;
        onSendMessage(input);
        setInput('');
    };

    return (
        <div className="flex flex-col h-full min-h-[300px] sm:min-h-[400px] bg-card border rounded-md overflow-hidden">
            <div className="bg-muted p-2 border-b font-bold flex justify-between items-center">
                <span>AI Tutor</span>
                {!hasKey && <span className="text-xs text-destructive">No API Key</span>}
            </div>

            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
                {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`rounded-lg p-3 max-w-[95%] text-sm ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                            {m.role === 'ai' ? (
                                <Markdown
                                    components={{
                                        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                        strong: ({ children }) => <strong className="font-bold">{children}</strong>,
                                        em: ({ children }) => <em className="italic">{children}</em>,
                                        ul: ({ children }) => <ul className="list-disc ml-4 mb-2">{children}</ul>,
                                        ol: ({ children }) => <ol className="list-decimal ml-4 mb-2">{children}</ol>,
                                        li: ({ children }) => <li className="mb-1">{children}</li>,
                                        code: ({ children }) => <code className="bg-muted px-1 rounded font-mono text-xs">{children}</code>,
                                        h1: ({ children }) => <h1 className="font-bold text-lg mb-2">{children}</h1>,
                                        h2: ({ children }) => <h2 className="font-bold text-base mb-2">{children}</h2>,
                                        h3: ({ children }) => <h3 className="font-bold mb-1">{children}</h3>,
                                    }}
                                >
                                    {m.content}
                                </Markdown>
                            ) : (
                                m.content
                            )}
                        </div>
                    </div>
                ))}
                {loading && <div className="text-xs text-muted-foreground animate-pulse">Thinking...</div>}
            </div>

            <div className="p-2 border-t flex flex-col gap-2">
                {!hasKey ? (
                    <div className="flex gap-2">
                        <input
                            className="flex-1 bg-transparent border rounded px-2 py-1 text-sm"
                            type="password"
                            placeholder="Enter Gemini API Key"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                        />
                        <Button size="sm" onClick={saveKey}>Save</Button>
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <input
                            className="flex-1 bg-transparent border rounded px-2 py-1 text-sm outline-none focus:ring-1 ring-ring"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Ask..."
                            disabled={loading}
                            autoComplete="on"
                            autoCorrect="on"
                            autoCapitalize="sentences"
                            spellCheck={true}
                            inputMode="text"
                        />
                        <Button size="sm" onClick={handleSend} disabled={loading}>Send</Button>
                    </div>
                )}
            </div>
        </div>
    );
};
