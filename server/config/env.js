require('dotenv').config();

const required = ['JWT_SECRET', 'MONGO_URI'];
required.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
});

if (process.env.NODE_ENV === 'production' &&
    (Buffer.byteLength(process.env.JWT_SECRET) < 32 ||
     process.env.JWT_SECRET === '827eba4801943653a2b5bb0ed9e9f373df445864103af949dee023456f112366')) {
  throw new Error('Production requires a fresh JWT_SECRET of at least 32 bytes');
}

function positiveInteger(name, fallback) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

module.exports = {
  port: process.env.PORT || 8081,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  mongoUri: process.env.MONGO_URI,
  sslKeyPath: process.env.SSL_KEY_PATH || './certs/key.pem',
  sslCertPath: process.env.SSL_CERT_PATH || './certs/cert.pem',
  // number of proxies in front of the api (nginx in docker = 1). 0 = none, req.ip is the socket
  trustProxy: process.env.TRUST_PROXY ? positiveInteger('TRUST_PROXY', 1) : 0,
  // account lockout: this many wrong passwords in a row locks the account
  lockoutMaxAttempts: positiveInteger('LOCKOUT_MAX_ATTEMPTS', 5),
  lockoutMinutes: positiveInteger('LOCKOUT_MINUTES', 15),
};