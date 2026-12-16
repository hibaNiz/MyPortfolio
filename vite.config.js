import { defineConfig, loadEnv } from 'vite';
import { deliverContact } from './api/_deliver.js';

// In `npm run dev`, answer POST /api/contact the same way the Vercel function does.
function contactApi(env) {
    return {
        name: 'contact-api',
        configureServer(server) {
            server.middlewares.use('/api/contact', (req, res) => {
                const reply = (status, json) => {
                    res.statusCode = status;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify(json));
                };
                if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
                let raw = '';
                req.on('data', chunk => { raw += chunk; });
                req.on('end', async () => {
                    let body;
                    try { body = JSON.parse(raw); } catch { return reply(400, { error: 'Invalid request.' }); }
                    const { status, json } = await deliverContact(body, env);
                    reply(status, json);
                });
            });
        },
    };
}

export default defineConfig(({ mode }) => ({
    // The empty prefix loads TELEGRAM_* for the dev server only; nothing here reaches the page.
    plugins: [contactApi(loadEnv(mode, process.cwd(), ''))],
}));
