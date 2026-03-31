import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, AlertTriangle, CheckCircle2, AlertCircle } from 'lucide-react';

export type ToastVariant = 'default' | 'destructive' | 'success' | 'warning';

interface ToastProps {
    message: string;
    isVisible: boolean;
    duration?: number;
    onClose: () => void;
    variant?: ToastVariant;
}

const VARIANT_STYLES: Record<ToastVariant, { bg: string; icon: React.ReactNode }> = {
    default:     { bg: 'bg-primary text-primary-foreground border-primary/20',          icon: <Info className="w-5 h-5 shrink-0" /> },
    destructive: { bg: 'bg-red-600 text-white border-red-500/40',                        icon: <AlertTriangle className="w-5 h-5 shrink-0" /> },
    success:     { bg: 'bg-green-600 text-white border-green-500/40',                    icon: <CheckCircle2 className="w-5 h-5 shrink-0" /> },
    warning:     { bg: 'bg-orange-500 text-white border-orange-400/40',                  icon: <AlertCircle className="w-5 h-5 shrink-0" /> },
};

export const Toast: React.FC<ToastProps> = ({ message, isVisible, duration = 4000, onClose, variant = 'default' }) => {
    const [show, setShow] = useState(isVisible);
    // Keep onClose in a ref so changing the callback reference never resets the timer
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; });

    useEffect(() => {
        setShow(isVisible);
        if (isVisible) {
            const timer = setTimeout(() => {
                setShow(false);
                onCloseRef.current();
            }, duration);
            return () => clearTimeout(timer);
        }
    }, [isVisible, duration]); // onClose intentionally omitted — read via ref

    if (!show) return null;

    const { bg, icon } = VARIANT_STYLES[variant];

    return createPortal(
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-5 duration-300">
            <div className={`${bg} px-6 py-3 rounded-full shadow-lg flex items-center gap-3 border backdrop-blur-sm`}>
                {icon}
                <span className="font-medium text-sm sm:text-base whitespace-nowrap">{message}</span>
            </div>
        </div>,
        document.body
    );
};
