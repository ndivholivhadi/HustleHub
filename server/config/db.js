const mongoose = require('mongoose');
const { mongoUri } = require('./env');
const logger = require('./logger');

async function connectDB() {
  try {
    await mongoose.connect(mongoUri);
    logger.info('mongo_connected');
  } catch (error) {
    logger.error('mongo_connection_failed', { error: error.message });
    process.exit(1);
  }
}

module.exports = connectDB;