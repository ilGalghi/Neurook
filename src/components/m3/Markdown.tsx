import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';

/** Markdown renderer styled with the M3 type scale (used for AI responses). */
export const Markdown = ({ children, className, compact }: { children: string; className?: string; compact?: boolean }) => (
    <div className={cn(compact ? 'text-body-medium' : 'text-body-large', 'break-words', className)}>
        <ReactMarkdown
            components={{
                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                em: ({ children }) => <em className="italic">{children}</em>,
                ul: ({ children }) => <ul className="mb-2 ml-5 list-disc space-y-1 last:mb-0">{children}</ul>,
                ol: ({ children }) => <ol className="mb-2 ml-5 list-decimal space-y-1 last:mb-0">{children}</ol>,
                li: ({ children }) => <li>{children}</li>,
                code: ({ children }) => <code className="rounded-xs bg-surface-container-highest px-1 font-mono text-[0.9em]">{children}</code>,
                h1: ({ children }) => <h3 className="mb-2 mt-3 text-title-medium first:mt-0">{children}</h3>,
                h2: ({ children }) => <h3 className="mb-2 mt-3 text-title-medium first:mt-0">{children}</h3>,
                h3: ({ children }) => <h4 className="mb-1 mt-2 text-title-small first:mt-0">{children}</h4>,
            }}
        >
            {children}
        </ReactMarkdown>
    </div>
);
