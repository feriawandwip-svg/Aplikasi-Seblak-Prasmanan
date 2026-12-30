import './bootstrap';
import '../css/app.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';

const appName = import.meta.env.VITE_APP_NAME || 'Seblak Prasmanan';

createInertiaApp({
    title: (title) => (title ? `${title} — ${appName}` : appName),
    resolve: (name) =>
        resolvePageComponent(`./Pages/${name}.jsx`, import.meta.glob('./Pages/**/*.jsx')),
    setup({ el, App, props }) {
        // Flag publik non-sensitif untuk mengaktifkan pelaporan telemetri klien
        // hanya ketika server mengaktifkan TELEMETRY_ENABLED.
        window.__SBL_TELEMETRY__ = Boolean(props.initialPage?.props?.telemetryEnabled === true);
        createRoot(el).render(<App {...props} />);
    },
    progress: { color: 'var(--sp-primary)' },
});
