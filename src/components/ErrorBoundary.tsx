import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Icon } from '@/components/m3';

interface Props {
    children: React.ReactNode;
    /** Changing this value clears the error (e.g. switching screen). */
    resetKey?: unknown;
    onGoHome?: () => void;
}

interface State {
    error: Error | null;
}

// eslint-disable-next-line react-refresh/only-export-components -- private fallback next to the class boundary
const Fallback = ({ error, onRetry, onGoHome }: { error: Error; onRetry: () => void; onGoHome?: () => void }) => {
    const { t } = useTranslation();
    return (
        <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-error-container text-on-error-container">
                <Icon name="error" size={28} />
            </div>
            <div>
                <h2 className="text-title-large text-on-surface">{t('errorTitle')}</h2>
                <p className="mt-1 max-w-sm text-body-medium text-on-surface-variant">{t('errorDesc')}</p>
                <p className="mt-2 font-mono text-body-small text-on-surface-variant/70">{error.message}</p>
            </div>
            <div className="flex gap-2">
                {onGoHome && <Button variant="text" onClick={onGoHome}>{t('home')}</Button>}
                <Button icon="replay" onClick={onRetry}>{t('retry')}</Button>
            </div>
        </div>
    );
};

/** Contains rendering errors to one screen instead of blanking the whole app. */
export class ErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('UI error:', error, info.componentStack);
        window.ipcRenderer?.send('log', `UI error: ${error.message}`);
    }

    componentDidUpdate(prev: Props) {
        if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
    }

    render() {
        if (this.state.error) {
            return (
                <Fallback
                    error={this.state.error}
                    onRetry={() => this.setState({ error: null })}
                    onGoHome={this.props.onGoHome && (() => { this.setState({ error: null }); this.props.onGoHome!(); })}
                />
            );
        }
        return this.props.children;
    }
}
