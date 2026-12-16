import { deliverContact } from './_deliver.js';

// Vercel serverless function: POST /api/contact sends the contact form to Telegram.
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    const { status, json } = await deliverContact(req.body, process.env);
    return res.status(status).json(json);
}
