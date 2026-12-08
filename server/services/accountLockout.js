const User = require('../models/User');
const { lockoutMaxAttempts, lockoutMinutes } = require('../config/env');

const LOCK_MS = lockoutMinutes * 60 * 1000;

function isLocked(user, now = new Date()) {
    return Boolean(user.lockUntil) && new Date(user.lockUntil).getTime() > now.getTime();
}

function secondsRemaining(user, now = new Date()) {
    if (!isLocked(user, now)) return 0;
    return Math.ceil((new Date(user.lockUntil).getTime() - now.getTime()) / 1000);
}

async function recordFailedLogin(user) {
    const updated = await User.findByIdAndUpdate(
        user._id,
        { $inc: { failedLoginAttempts: 1 } },
        { returnDocument: 'after' }
    );

    if (!updated || (updated.failedLoginAttempts || 0) < lockoutMaxAttempts) {
        return { locked: false, lockUntil: null };
    }

    const lockUntil = new Date(Date.now() + LOCK_MS);

    const result = await User.updateOne(
        { _id: user._id, failedLoginAttempts: { $gte: lockoutMaxAttempts } },
        { $set: { lockUntil, failedLoginAttempts: 0 } }
    );

    return { locked: result.modifiedCount === 1, lockUntil };
}

// used after a successful login and when a lock has run out
async function clearFailedLogins(user) {
    await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockUntil: null } }
    );
}

module.exports = {
    isLocked,
    secondsRemaining,
    recordFailedLogin,
    clearFailedLogins,
};