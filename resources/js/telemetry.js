/**
 * Pelapor event telemetri klien (opt-in). Hanya aktif bila server membagikan
 * `telemetryEnabled = true` melalui props Inertia; tidak pernah mengirim data
 * pelanggan, isi keranjang, atau token.
 */
export function reportClientEvent(payload) {
    if (typeof window === 'undefined' || !window.__SBL_TELEMETRY__) return;

    try {
        const body = JSON.stringify(payload);
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            const blob = new Blob([body], { type: 'application/json' });
            navigator.sendBeacon('/api/telemetry', blob);
            return;
        }
        if (typeof fetch === 'function') {
            fetch('/api/telemetry', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body,
                keepalive: true,
            }).catch(() => {});
        }
    } catch {
        // Telemetri klien tidak boleh mengganggu alur aplikasi.
    }
}

export function kodeAman(value) {
    return typeof value === 'string' && /^[a-z0-9_]{1,40}$/.test(value) ? value : undefined;
}
