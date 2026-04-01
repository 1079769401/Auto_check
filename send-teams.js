/**
 * send-teams.js
 * 
 * Send Teams channel alert via Workflow Webhook.
 * 
 * Setup (1 min, no admin approval needed):
 *   1. Open Teams -> Workflows (left sidebar)
 *   2. Search "webhook" -> click "Send webhook alerts to a channel"
 *   3. Name it (e.g. "PT Alert"), pick your channel, click "Add workflow"
 *   4. Copy the webhook URL, paste below in WEBHOOK_URL
 * 
 * Usage:
 *   node send-teams.js          (send alert)
 *   node send-teams.js --test   (send test message)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

// ============================================================
// PASTE YOUR WEBHOOK URL HERE
const WEBHOOK_URL = '';
// ============================================================

const FAILURE_HISTORY_FILE = path.join(__dirname, 'failure-history.json');

function buildCard() {
    const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    let history = [];
    try {
        if (fs.existsSync(FAILURE_HISTORY_FILE)) {
            history = JSON.parse(fs.readFileSync(FAILURE_HISTORY_FILE, 'utf8'));
        }
    } catch (e) { /* ignore */ }

    const rows = history.map(r =>
        `| ${r.id} | ${r.time} | ${r.hasScreenshot ? 'Yes' : 'No'} |`
    ).join('\n');

    return {
        type: 'message',
        attachments: [{
            contentType: 'application/vnd.microsoft.card.adaptive',
            contentUrl: null,
            content: {
                '$schema': 'http://adaptivecards.io/schemas/adaptive-card.json',
                type: 'AdaptiveCard',
                version: '1.4',
                body: [
                    { type: 'TextBlock', text: '\u{1F6A8} PT Production Decision Fields Check - FAILED', weight: 'Bolder', size: 'Large', color: 'Attention', wrap: true },
                    { type: 'TextBlock', text: 'PT Error Alert - Production', weight: 'Bolder', size: 'Medium', color: 'Attention' },
                    { type: 'FactSet', facts: [
                        { title: 'Total Errors', value: '1' },
                        { title: 'Products Affected', value: 'decision new client field is empty.' },
                        { title: 'Field Range', value: 'Account Location / Revenue Shift / Reporting Time Zone' }
                    ]},
                    { type: 'TextBlock', text: '---', color: 'Accent', spacing: 'Medium' },
                    { type: 'TextBlock', text: 'Current Failure Details', weight: 'Bolder', size: 'Medium', color: 'Attention' },
                    { type: 'FactSet', facts: [
                        { title: 'Time', value: timestamp },
                        { title: 'Test', value: 'PT_check.test.ts' }
                    ]},
                    { type: 'TextBlock', text: '---', color: 'Accent', spacing: 'Medium' },
                    { type: 'TextBlock', text: 'Failure History (' + history.length + ' total failures)', weight: 'Bolder', size: 'Medium', color: 'Attention' },
                    { type: 'TextBlock', text: 'Cleanup: ' + FAILURE_HISTORY_FILE.replace(/\\/g, '/'), size: 'Small', color: 'Accent', fontType: 'Monospace', wrap: true },
                    { type: 'TextBlock', text: '| # | Time | Screenshot |\n|---|------|------|\n' + (rows || '| - | No history | - |'), fontType: 'Monospace', size: 'Small', wrap: true }
                ]
            }
        }]
    };
}

function post(webhookUrl, payload) {
    return new Promise((resolve, reject) => {
        const parsed = new URL(webhookUrl);
        const lib = parsed.protocol === 'https:' ? https : http;
        const body = JSON.stringify(payload);
        const req = lib.request({
            hostname: parsed.hostname,
            port: parsed.port,
            path: parsed.pathname + parsed.search,
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
        }, (res) => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => res.statusCode < 300 ? resolve(data) : reject(new Error('HTTP ' + res.statusCode + ': ' + data)));
        });
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

async function main() {
    if (!WEBHOOK_URL) {
        console.log('[Teams] Webhook URL not set. Edit send-teams.js line 25.');
        process.exit(0);
    }
    if (process.argv.includes('--test')) {
        await post(WEBHOOK_URL, { type: 'message', attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', contentUrl: null, content: { '$schema': 'http://adaptivecards.io/schemas/adaptive-card.json', type: 'AdaptiveCard', version: '1.4', body: [{ type: 'TextBlock', text: 'PT Alert Webhook test OK!', weight: 'Bolder', color: 'Good' }] } }] });
        console.log('[Teams] Test message sent!');
        return;
    }
    await post(WEBHOOK_URL, buildCard());
    console.log('[Teams] Alert sent!');
}

main().catch(err => { console.error('[Teams] ERROR:', err.message); process.exit(1); });
