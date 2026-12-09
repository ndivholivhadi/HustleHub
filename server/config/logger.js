const path = require('node:path');
const winston = require('winston');

// One logger for the whole api. Every line is json with a timestamp so it can
// be searched in Loki, the console gets a readable version in development.
//
// LOG_LEVEL   debug | info | warn | error (default info)
// LOG_DIR     where app.log and error.log go (default ./logs). not used in tests
// LOKI_URL    Grafana Cloud Loki url, e.g. https://logs-prod-012.grafana.net
// LOKI_USER   the numeric user id from Grafana Cloud
// LOKI_API_KEY  an access policy token with logs:write

const LEVELS = ['error', 'warn', 'info', 'http', 'debug'];

function pickLevel(env) {
    const wanted = String(env.LOG_LEVEL || '').toLowerCase();
    return LEVELS.includes(wanted) ? wanted : 'info';
}

function consoleFormat(env) {
    if (env.NODE_ENV === 'production') {
        return winston.format.combine(winston.format.timestamp(), winston.format.json());
    }

    // development: "12:01:33 info login_success userId=... email=..."
    return winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const extra = Object.keys(meta)
                .filter((key) => key !== 'stack' && key !== 'service')
                .map((key) => `${key}=${typeof meta[key] === 'object' ? JSON.stringify(meta[key]) : meta[key]}`)
                .join(' ');
            const stack = meta.stack ? `\n${meta.stack}` : '';
            return `${timestamp} ${level} ${message}${extra ? ' ' + extra : ''}${stack}`;
        })
    );
}

function buildTransports(env) {
    const transports = [
        new winston.transports.Console({
            format: consoleFormat(env),
            // tests only print failures
            level: env.NODE_ENV === 'test' ? 'error' : undefined,
        }),
    ];

    if (env.NODE_ENV !== 'test') {
        const dir = env.LOG_DIR || path.resolve(__dirname, '../logs');
        const fileFormat = winston.format.combine(winston.format.timestamp(), winston.format.json());
        // 5 x 5mb per file, winston rotates them itself
        transports.push(
            new winston.transports.File({ dirname: dir, filename: 'app.log', format: fileFormat, maxsize: 5 * 1024 * 1024, maxFiles: 5 }),
            new winston.transports.File({ dirname: dir, filename: 'error.log', level: 'error', format: fileFormat, maxsize: 5 * 1024 * 1024, maxFiles: 5 })
        );
    }

    if (env.LOKI_URL) {
        // loaded only when needed so local runs don't need it set up
        const LokiTransport = require('winston-loki');
        transports.push(
            new LokiTransport({
                host: env.LOKI_URL,
                basicAuth: env.LOKI_USER && env.LOKI_API_KEY ? `${env.LOKI_USER}:${env.LOKI_API_KEY}` : undefined,
                labels: { app: 'hustlehub-api', env: env.NODE_ENV || 'development' },
                json: true,
                format: winston.format.json(),
                replaceTimestamp: true,
                batching: true,
                interval: 5,
                onConnectionError: (error) => console.error('Loki push failed:', error.message || error),
            })
        );
    }

    return transports;
}

function createLogger(env = process.env) {
    return winston.createLogger({
        level: pickLevel(env),
        defaultMeta: { service: 'hustlehub-api' },
        transports: buildTransports(env),
        exitOnError: false,
    });
}

const logger = createLogger();

module.exports = logger;
module.exports.createLogger = createLogger;
module.exports.pickLevel = pickLevel;
