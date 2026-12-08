const { matchedData } = require('express-validator');

const SecurityEvent = require('../models/SecurityEvent');

const DEFAULT_LIMIT = 50;

function toPublicEvent(event) {
    return {
        id: event._id.toString(),
        type: event.type,
        userId: event.userId ? event.userId.toString() : null,
        email: event.email,
        ip: event.ip,
        userAgent: event.userAgent,
        detail: event.detail,
        createdAt: event.createdAt,
    };
}

async function listSecurityEvents(req, res) {
    const { type, limit } = matchedData(req, { locations: ['query'] });

    const filter = type ? { type } : {};

    const events = await SecurityEvent.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit || DEFAULT_LIMIT);

    return res.status(200).json({
        success: true,
        data: { events: events.map(toPublicEvent) },
    });
}

module.exports = { listSecurityEvents };