import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { geminiService } from '@/lib/ai/gemini';
import { Chip, Icon, IconButton, Markdown, TextField } from '@/components/m3';
import { ReportAiButton } from '@/components/AI/ReportAiButton';
import { cn } from '@/lib/utils';
import { localStore } from '@/lib/storage';
import { useAiAllowed } from '@/lib/age';

export interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
    /** Written by Gemini (not an app message such as an opening announcement): can be reported. */
    generated?: boolean;
}

/** Sentinel for the tutor's greeting, rendered in the current UI language. */
export const AI_GREETING = '__ai_greeting__';

interface ChatInterfaceProps {
    messages: ChatMessage[];
    onSendMessage: (message: string) => void;
    loading: boolean;
    /** Suggested questions shown while the conversation is empty. */
    suggestions?: string[];
    className?: string;
}

export const ChatInterface = ({
    messages,
    onSendMessage,
    loading,
    suggestions: customSuggestions,
    className,
}: ChatInterfaceProps) => {
    const { t } = useTranslation();
    const aiAllowed = useAiAllowed();
    const [input, setInput] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [hasKey, setHasKey] = useState(false);
    // Reported answers are hidden (can be shown again); objects are stable per conversation
    const [hidden, setHidden] = useState<Set<ChatMessage>>(() => new Set());
    const toggleHidden = (m: ChatMessage, hide: boolean) => setHidden(prev => {
        const next = new Set(prev);
        if (hide) next.add(m); else next.delete(m);
        return next;
    });

    // Ref for auto-scrolling
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (messagesContainerRef.current) {
            messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
        }
    }, [messages, loading]);

    useEffect(() => {
        const key = localStorage.getItem('GEMINI_API_KEY');
        if (key) {
            geminiService.init(key);
            setApiKey(key);
            setHasKey(true);
        }
    }, []);

    const saveKey = () => {
        if (apiKey.trim()) {
            localStore.setItem('GEMINI_API_KEY', apiKey.trim());
            geminiService.init(apiKey.trim());
            setHasKey(true);
        }
    };

    const handleSend = (text = input) => {
        if (!text.trim() || !hasKey || !aiAllowed || loading) return;
        onSendMessage(text);
        setInput('');
    };

    const suggestions = customSuggestions ?? [t('chatSuggest1'), t('chatSuggest2'), t('chatSuggest3')];
    const onlyGreeting = messages.length <= 1;

    return (
        <div className={cn('flex h-full min-h-[420px] flex-col', className)}>
            <div ref={messagesContainerRef} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                {messages.map((m, i) => {
                    if (!aiAllowed && m.content === AI_GREETING) return null;
                    const isUser = m.role === 'user';
                    const content = m.content === AI_GREETING ? t('aiGreeting') : m.content;
                    return (
                        <div key={i} className={cn('flex items-end gap-2 animate-fade-in', isUser ? 'justify-end' : 'justify-start')}>
                            {!isUser && (
                                <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container', m.generated && 'mb-[34px]')}>
                                    <Icon name="wand_stars" size={18} />
                                </div>
                            )}
                            <div className={cn('flex max-w-[85%] flex-col', isUser ? 'items-end' : 'items-start')}>
                                <div
                                    className={cn(
                                        'px-4 py-2.5',
                                        isUser
                                            ? 'rounded-[20px] rounded-br-xs bg-primary text-on-primary'
                                            : 'rounded-[20px] rounded-bl-xs bg-surface-container-highest text-on-surface',
                                    )}
                                >
                                    {isUser ? <p className="text-body-medium">{content}</p>
                                        : hidden.has(m) ? (
                                            <p className="flex flex-wrap items-center gap-x-2 text-body-medium italic text-on-surface-variant">
                                                {t('aiReportHidden')}
                                                <button type="button" onClick={() => toggleHidden(m, false)} className="state-layer rounded-full px-2 py-1 not-italic text-label-large text-primary">
                                                    {t('aiReportShow')}
                                                </button>
                                            </p>
                                        )
                                        : <Markdown compact>{content}</Markdown>}
                                </div>
                                {m.generated && (
                                    <ReportAiButton
                                        text={m.content}
                                        source="chat"
                                        question={messages[i - 1]?.role === 'user' ? messages[i - 1].content : undefined}
                                        onReported={() => toggleHidden(m, true)}
                                        className="-ml-1 mt-0.5"
                                    />
                                )}
                            </div>
                        </div>
                    );
                })}
                {loading && (
                    <div className="flex items-end gap-2">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
                            <Icon name="wand_stars" size={18} />
                        </div>
                        <div className="m3-typing flex items-center gap-1 rounded-[20px] rounded-bl-xs bg-surface-container-highest px-4 py-3.5" aria-label={t('aiThinking')}>
                            <span className="size-1.5 rounded-full bg-on-surface-variant" />
                            <span className="size-1.5 rounded-full bg-on-surface-variant" />
                            <span className="size-1.5 rounded-full bg-on-surface-variant" />
                        </div>
                    </div>
                )}
                {aiAllowed && hasKey && onlyGreeting && !loading && (
                    <div className="mt-2 flex flex-wrap gap-2 pl-10">
                        {suggestions.map(s => (
                            <Chip key={s} kind="suggestion" onClick={() => handleSend(s)}>{s}</Chip>
                        ))}
                    </div>
                )}
            </div>

            <div className="border-t border-outline-variant p-3">
                {!aiAllowed ? (
                    <p className="flex items-start gap-2 px-1 py-2 text-body-small text-on-surface-variant" data-ai-adults-only>
                        <Icon name="lock" size={16} className="mt-0.5 shrink-0" /> {t('aiAdultsOnly')}
                    </p>
                ) : !hasKey ? (
                    <div className="flex flex-col gap-2">
                        <p className="flex items-center gap-2 px-1 text-body-small text-error">
                            <Icon name="key" size={16} /> {t('chatNeedsKey')}
                        </p>
                        <div className="flex items-center gap-2">
                            <TextField
                                label={t('apiKeyLabel')}
                                type="password"
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && saveKey()}
                                className="font-mono"
                            />
                            <IconButton icon="check" variant="filled" label={t('save')} onClick={saveKey} disabled={!apiKey.trim()} />
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center gap-2">
                        <div className="flex h-12 flex-1 items-center rounded-full bg-surface-container-highest px-4 focus-within:outline-2 focus-within:outline-primary">
                            <input
                                className="w-full bg-transparent text-body-large text-on-surface outline-none placeholder:text-on-surface-variant"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                placeholder={t('askAi')}
                                disabled={loading}
                                autoComplete="on"
                                autoCorrect="on"
                                autoCapitalize="sentences"
                                spellCheck={true}
                                inputMode="text"
                            />
                        </div>
                        <IconButton
                            icon="send"
                            variant="filled"
                            size="lg"
                            className="size-12"
                            label={t('send')}
                            onClick={() => handleSend()}
                            disabled={loading || !input.trim()}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
