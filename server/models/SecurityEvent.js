const mongoose = require('mongoose');

const EVENT_TYPES = [
    'REGISTER_SUCCESS',
    'LOGIN_SUCCESS',
    'LOGIN_FAILED',
    'LOGIN_BLOCKED',
    'ACCOUNT_LOCKED',
    'ACCESS_DENIED',
];

const RETENTION_SECONDS = 60 * 60 * 24 * 90;

const securityEventSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            required: true,
            enum: EVENT_TYPES
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
            index: true
        },

        email: {
            type: String,
            lowercase: true,
            trim: true,
            maxlength: 254
        },

        ip: { type: String, maxlength: 64 },
        userAgent: { type: String, maxlength: 200 },
        detail: { type: String, maxlength: 200 }
    },
    {
        timestamps: { createdAt: true, updatedAt: false }
    }
);

securityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });
securityEventSchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model('SecurityEvent', securityEventSchema);
module.exports.EVENT_TYPES = EVENT_TYPES;