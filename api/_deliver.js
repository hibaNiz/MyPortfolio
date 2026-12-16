// Shared by the Vercel function (api/contact.js) and the Vite dev server (vite.config.js).
// The bot token only ever lives on the server, never in the page.

const limits = { name: 100, email: 200, subject: 200, message: 4000 };

export async function deliverContact(body, env) {
    const fields = {};
    for (const [key, max] of Object.entries(limits)) {
        const value = typeof body?.[key] === 'string' ? body[key].trim() : '';
        if (!value) return { status: 400, json: { error: `Please fill in your ${key}.` } };
        if (value.length > max) return { status: 400, json: { error: `Your ${key} is too long.` } };
        fields[key] = value;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
        return { status: 400, json: { error: 'Please enter a valid email address.' } };
    }
    // Hidden field that people never see; bots that fill it get a quiet success.
    if (body?.website) return { status: 200, json: { ok: true } };

    const token = env.TELEGRAM_BOT_TOKEN;
    const chatId = env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return { status: 500, json: { error: 'Messages are not set up yet.' } };

    const text = [
        '📬 New portfolio message',
        '',
        `From: ${fields.name} <${fields.email}>`,
        `Subject: ${fields.subject}`,
        '',
        fields.message,
    ].join('\n');

    try {
        const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
        });
        if (!response.ok) return { status: 502, json: { error: 'The message could not be delivered. Please try again.' } };
    } catch {
        return { status: 502, json: { error: 'The message could not be delivered. Please try again.' } };
    }
    return { status: 200, json: { ok: true } };
}
