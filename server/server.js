const fs = require("fs");
const path = require("path");
const https = require("https");
const app = require("./app");

const {
    port,
    nodeEnv,
    sslKeyPath,
    sslCertPath
} = require("./config/env");

const connectDB = require("./config/db");
const logger = require("./config/logger");

const certPath = path.resolve(sslCertPath);
const keyPath = path.resolve(sslKeyPath);

if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
    logger.error('HTTPS certificate not found. Create one with: npm run certs');
    process.exit(1);
}

const sslOptions = {
    cert: fs.readFileSync(certPath),
    key: fs.readFileSync(keyPath)
};

async function startServer() {
    await connectDB();

    https.createServer(sslOptions, app).listen(port, () => {
        logger.info('api_started', { port, nodeEnv, url: `https://localhost:${port}` });
    });
}

startServer();