const SecurityEvent = require('../models/SecurityEvent');

async function recordSecurityEvent(req, type, { userId, email, detail } = {}) {
    try {
        await SecurityEvent.create({
            type,
            userId: userId || null,
            email,
            ip: req.ip,
            userAgent: String(req.get('user-agent') || '').slice(0, 200),
            detail: detail ? String(detail).slice(0, 200) : undefined,
        });
    } catch (error) {
        console.error('Security audit write failed:', error.name);
    }
}

module.exports = { recordSecurityEvent };