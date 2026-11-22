
interface Window {
    ipcRenderer: {
        send(channel: string, ...args: any[]): void;
        on(channel: string, func: (...args: any[]) => void): void;
        off(channel: string, func: (...args: any[]) => void): void;
        invoke(channel: string, ...args: any[]): Promise<any>;
    };
}

/** App version from package.json (injected by Vite `define`). */
declare const __APP_VERSION__: string;
