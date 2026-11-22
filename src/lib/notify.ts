/** Tiny app-wide snackbar bus: any module can show a message; App renders it. */
export type NotifyTone = 'default' | 'error' | 'warning' | 'success';

export interface NotifyDetail {
    message: string;
    tone?: NotifyTone;
}

const EVENT = 'caissa:notify';

export const notify = (message: string, tone: NotifyTone = 'default') =>
    window.dispatchEvent(new CustomEvent<NotifyDetail>(EVENT, { detail: { message, tone } }));

export const onNotify = (handler: (d: NotifyDetail) => void) => {
    const listener = (e: Event) => handler((e as CustomEvent<NotifyDetail>).detail);
    window.addEventListener(EVENT, listener);
    return () => window.removeEventListener(EVENT, listener);
};
