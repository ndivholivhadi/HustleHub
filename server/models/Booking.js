const mongoose = require('mongoose');

const BOOKING_STATUSES = ['confirmed', 'cancelled'];

const bookingSchema = new mongoose.Schema(
    {
        gigId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Gig',
            required: true,
            index: true
        },

        gigTitle: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 100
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
            enum: BOOKING_STATUSES,
            default: 'confirmed'
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model('Booking', bookingSchema);
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;
