const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { jwtSecret, jwtExpiresIn } = require('../config/env');
const User = require('../models/User');
const {
    isLocked,
    secondsRemaining,
    recordFailedLogin,
    clearFailedLogins,
} = require('../services/accountLockout');
const { recordSecurityEvent } = require('../services/securityAudit');
const logger = require('../config/logger');

const ALLOWED_ROLES = ['client', 'freelancer'];
const BCRYPT_ROUNDS = 12;

function missingFields(body, fields) {
    return fields.filter((field) => {
        const value = body[field];

        return (
            value === undefined ||
            value === null ||
            String(value).trim() === ''
        );
    });
}

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message,
    });
}

function sendLocked(res, seconds) {
    const minutes = Math.max(1, Math.ceil(seconds / 60));

    res.set('Retry-After', String(seconds));

    return sendError(
        res,
        423,
        `Account temporarily locked after too many failed login attempts. Try again in ${minutes} minute(s).`
    );
}

function toPublicUser(user) {
    return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };
}

async function register(req, res) {
    try {
        const body = req.body || {};

        const missing = missingFields(body, [
            'name',
            'email',
            'password',
        ]);

        if (missing.length) {
            return sendError(
                res,
                400,
                `Missing required field(s): ${missing.join(', ')}`
            );
        }

        const { name, email, password } = body;

        const role = body.role
            ? String(body.role).trim().toLowerCase()
            : 'client';

        if (!ALLOWED_ROLES.includes(role)) {
            return sendError(
                res,
                400,
                `Invalid role. Allowed: ${ALLOWED_ROLES.join(', ')}`
            );
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return sendError(
                res,
                409,
                'An account with this email already exists'
            );
        }

        const hashedPassword = await bcrypt.hash(
            password,
            BCRYPT_ROUNDS
        );

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
        });

        await recordSecurityEvent(req, 'REGISTER_SUCCESS', {
            userId: user._id,
            email: user.email,
        });

        logger.info('register_success', { userId: user._id.toString(), role: user.role, ip: req.ip });

        return res.status(201).json({
            success: true,
            data: {
                user: toPublicUser(user),
            },
        });
    } catch (error) {
        logger.error('register_error', { error: error.message, stack: error.stack });

        return sendError(
            res,
            500,
            'Unable to register user'
        );
    }
}

async function login(req, res) {
    try {
        const body = req.body || {};

        const missing = missingFields(body, [
            'email',
            'password',
        ]);

        if (missing.length) {
            return sendError(
                res,
                400,
                `Missing required field(s): ${missing.join(', ')}`
            );
        }

        const user = await User.findOne({
            email: body.email,
        }).select('+password');

        if (user && isLocked(user)) {
            await recordSecurityEvent(req, 'LOGIN_BLOCKED', {
                userId: user._id,
                email: user.email,
            });

            logger.warn('login_blocked', { userId: user._id.toString(), ip: req.ip, secondsLeft: secondsRemaining(user) });

            return sendLocked(res, secondsRemaining(user));
        }

        if (user && user.lockUntil) {
            await clearFailedLogins(user);
        }

        const passwordMatches = user
            ? await bcrypt.compare(body.password, user.password)
            : false;

        if (!user || !passwordMatches) {
            if (!user) {
                await recordSecurityEvent(req, 'LOGIN_FAILED', {
                    email: body.email,
                });

                // unknown email, logged without the address so the log can't be used to guess accounts
                logger.warn('login_failed', { reason: 'no_such_user', ip: req.ip });

                return sendError(
                    res,
                    401,
                    'Invalid email or password'
                );
            }

            const outcome = await recordFailedLogin(user);

            await recordSecurityEvent(
                req,
                outcome.locked ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
                { userId: user._id, email: user.email }
            );

            logger.warn(outcome.locked ? 'account_locked' : 'login_failed', {
                userId: user._id.toString(),
                reason: 'wrong_password',
                ip: req.ip,
            });

            if (outcome.locked) {
                return sendLocked(res, secondsRemaining(outcome));
            }

            return sendError(
                res,
                401,
                'Invalid email or password'
            );
        }

        if (user.failedLoginAttempts > 0 || user.lockUntil) {
            await clearFailedLogins(user);
        }

        await recordSecurityEvent(req, 'LOGIN_SUCCESS', {
            userId: user._id,
            email: user.email,
        });

        logger.info('login_success', { userId: user._id.toString(), role: user.role, ip: req.ip });

        const token = jwt.sign(
            {
                id: user._id.toString(),
                role: user.role,
            },
            jwtSecret,
            {
                expiresIn: jwtExpiresIn,
            }
        );

        return res.status(200).json({
            success: true,
            data: {
                token,
                user: toPublicUser(user),
            },
        });
    } catch (error) {
        logger.error('login_error', { error: error.message, stack: error.stack });

        return sendError(
            res,
            500,
            'Unable to log in'
        );
    }
}

async function getCurrentUser(req, res) {
    try {
        const user = await User.findById(req.user.id);

        if (!user) {
            return sendError(
                res,
                401,
                'User no longer exists'
            );
        }

        return res.status(200).json({
            success: true,
            data: {
                user: toPublicUser(user),
            },
        });
    } catch (error) {
        logger.error('current_user_error', { error: error.message, stack: error.stack });

        return sendError(
            res,
            500,
            'Unable to load user'
        );
    }
}

module.exports = {
    register,
    login,
    getCurrentUser,
};