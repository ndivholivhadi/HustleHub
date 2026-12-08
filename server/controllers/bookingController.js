const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Transaction = require('../models/Transaction');
const Gig = require('../models/Gig');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

function toPublicBooking(booking) {
    const gig = booking.gigId;
    const client = booking.clientId;
    const freelancer = booking.freelancerId;

    const gigPopulated = gig && typeof gig === 'object' && gig._id !== undefined && gig.title !== undefined;
    const clientPopulated = client && typeof client === 'object' && client.name !== undefined;
    const freelancerPopulated =
        freelancer && typeof freelancer === 'object' && freelancer.name !== undefined;

    let gigId = null;
    if (gigPopulated) gigId = gig._id.toString();
    else if (gig) gigId = String(gig);

    return {
        id: booking._id.toString(),
        gigId,
        gigTitle: booking.gigTitle || (gigPopulated ? gig.title : undefined),
        clientId: clientPopulated ? client._id.toString() : String(client),
        clientName: clientPopulated ? client.name : undefined,
        freelancerId: freelancerPopulated ? freelancer._id.toString() : String(freelancer),
        freelancerName: freelancerPopulated ? freelancer.name : undefined,
        amount: booking.amount,
        status: booking.status,
        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt
    };
}

function canAccessBooking(user, booking) {
    if (user.role === 'admin') return true;
    const clientId = booking.clientId._id
        ? booking.clientId._id.toString()
        : booking.clientId.toString();
    const freelancerId = booking.freelancerId._id
        ? booking.freelancerId._id.toString()
        : booking.freelancerId.toString();

    if (user.role === 'client' && clientId === user.id) return true;
    if (user.role === 'freelancer' && freelancerId === user.id) return true;
    return false;
}

async function createBooking(req, res) {
    const { gigId } = req.body;

    const gig = await Gig.findById(gigId);
    if (!gig) {
        throw new AppError('Gig not found', 404);
    }

    if (gig.freelancerId.toString() === req.user.id) {
        throw new AppError('You cannot book your own gig', 403);
    }

    const session = await mongoose.startSession();
    let booking;
    let transaction;
    try {
        await session.withTransaction(async () => {
            const created = await Booking.create(
                [
                    {
                        gigId: gig._id,
                        gigTitle: gig.title,
                        clientId: req.user.id,
                        freelancerId: gig.freelancerId,
                        amount: gig.price,
                        status: 'confirmed'
                    }
                ],
                { session }
            );
            booking = created[0];
            const createdTransactions = await Transaction.create(
                [
                    {
                        bookingId: booking._id,
                        clientId: booking.clientId,
                        freelancerId: booking.freelancerId,
                        amount: booking.amount,
                        status: 'completed'
                    }
                ],
                { session }
            );
            transaction = createdTransactions[0];
        });
    } catch (error) {
        logger.error('booking_failed', {
            gigId: gig._id.toString(),
            clientId: req.user.id,
            error: error.message,
            stack: error.stack
        });
        throw error;
    } finally {
        await session.endSession();
    }

    logger.info('booking_created', {
        bookingId: booking._id.toString(),
        gigId: gig._id.toString(),
        clientId: req.user.id,
        freelancerId: gig.freelancerId.toString(),
        amount: booking.amount
    });
    logger.info('transaction_created', {
        transactionId: transaction._id.toString(),
        bookingId: booking._id.toString(),
        amount: transaction.amount,
        status: transaction.status
    });

    const populated = await Booking.findById(booking._id)
        .populate('gigId', 'title')
        .populate('clientId', 'name')
        .populate('freelancerId', 'name');

    return res.status(201).json({
        success: true,
        data: { booking: toPublicBooking(populated) }
    });
}

async function listBookings(req, res) {
    const filter = {};

    if (req.user.role === 'client') {
        filter.clientId = req.user.id;
    } else if (req.user.role === 'freelancer') {
        filter.freelancerId = req.user.id;
    }

    const bookings = await Booking.find(filter)
        .sort({ createdAt: -1 })
        .populate('gigId', 'title')
        .populate('clientId', 'name')
        .populate('freelancerId', 'name');

    return res.status(200).json({
        success: true,
        data: { bookings: bookings.map(toPublicBooking) }
    });
}

async function getBooking(req, res) {
    const booking = await Booking.findById(req.params.id)
        .populate('gigId', 'title')
        .populate('clientId', 'name')
        .populate('freelancerId', 'name');

    if (!booking) {
        throw new AppError('Booking not found', 404);
    }

    if (!canAccessBooking(req.user, booking)) {
        throw new AppError('You do not have access to this booking', 403);
    }

    return res.status(200).json({
        success: true,
        data: { booking: toPublicBooking(booking) }
    });
}

module.exports = {
    createBooking,
    listBookings,
    getBooking,
    toPublicBooking,
    canAccessBooking
};
