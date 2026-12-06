const mongoose = require('mongoose');

const TRANSACTION_STATUSES = ['completed', 'refunded'];

const transactionSchema = new mongoose.Schema(
    {
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Booking',
            required: true,
            unique: true,
            index: true
        },

        clientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },

        freelancerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            max: 1000000
        },

        status: {
            type: String,
            enum: TRANSACTION_STATUSES,
            default: 'completed'
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model('Transaction', transactionSchema);
module.exports.TRANSACTION_STATUSES = TRANSACTION_STATUSES;
