/**
 * Lightweight M3 touch ripple. Any element with the `.state-layer` class gets an
 * expanding ripple from the pointer position. Installed once at startup.
 */
export const installRipple = () => {
    const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('.state-layer');
        if (!target || target.matches(':disabled, [aria-disabled="true"], [data-no-ripple]')) return;

        const rect = target.getBoundingClientRect();
        const size = Math.hypot(rect.width, rect.height) * 2;
        const ripple = document.createElement('span');
        ripple.className = 'm3-ripple';
        ripple.style.width = ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
        target.appendChild(ripple);

        const release = () => {
            ripple.classList.add('m3-ripple-out');
            setTimeout(() => ripple.remove(), 300);
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
        };
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
};
