const express = require('express');
const requestLogger = require('./middleware/requestLogger');
const { installSecurity, validateInputShape } = require('./middleware/security');
const { trustProxy } = require('./config/env');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const gigRoutes = require('./routes/gigRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const securityEventRoutes = require('./routes/securityEventRoutes');


const { notFound, errorHandler } = require("./middleware/errorHandler")

// (Validation, HTTPS & Error handling) .

const app = express();

// behind nginx the real client ip is in X-Forwarded-For, otherwise every
// request would rate limit as one address
if (trustProxy) app.set('trust proxy', trustProxy);

installSecurity(app);
app.use(express.json({ limit: '10kb' }));
app.use(validateInputShape);
app.use(requestLogger);

// Routes
app.get('/api/health', (req, res) => res.status(200).json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/gigs', gigRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/security-events', securityEventRoutes);


app.use(notFound)
app.use(errorHandler)

module.exports = app;

