/**
 * Android hardware back button support.
 *
 * Components register a handler while they are "open" (dialogs, sheets…); the
 * most recently registered one wins. When none is registered the app-level
 * fallback runs (e.g. go back to Home, then exit).
 */
import { useEffect, useRef } from 'react';

type Handler = () => void;
const stack: { id: number; handler: { current: Handler } }[] = [];
let nextId = 1;

/** Runs the top-most handler. Returns false when nothing handled the event. */
export const handleBack = (): boolean => {
    const top = stack[stack.length - 1];
    if (!top) return false;
    top.handler.current();
    return true;
};

/** Registers `handler` for the back button while `active` is true. */
export const useBackHandler = (active: boolean, handler: Handler) => {
    const ref = useRef(handler);
    useEffect(() => { ref.current = handler; });
    useEffect(() => {
        if (!active) return;
        const id = nextId++;
        stack.push({ id, handler: ref });
        return () => {
            const i = stack.findIndex(e => e.id === id);
            if (i >= 0) stack.splice(i, 1);
        };
    }, [active]);
};

/** Installs the Capacitor back-button listener (no-op on web / Electron). */
export const installAndroidBackButton = async (fallback: () => void) => {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return () => {};
    const { App } = await import('@capacitor/app');
    const sub = await App.addListener('backButton', () => {
        if (!handleBack()) fallback();
    });
    return () => { sub.remove(); };
};
