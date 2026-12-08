const Transaction = require('../models/Transaction');
const { AppError } = require('../middleware/errorHandler');
const { estimateIncomeTax } = require('../utils/tax');

function toPublicTransaction(transaction) {
    const client = transaction.clientId;
    const freelancer = transaction.freelancerId;
    const booking = transaction.bookingId;

    const clientPopulated = client && typeof client === 'object' && client.name !== undefined;
    const freelancerPopulated =
        freelancer && typeof freelancer === 'object' && freelancer.name !== undefined;
    const bookingPopulated = booking && typeof booking === 'object' && booking._id !== undefined;

    return {
        id: transaction._id.toString(),
        bookingId: bookingPopulated ? booking._id.toString() : String(booking),
        clientId: clientPopulated ? client._id.toString() : String(client),
        clientName: clientPopulated ? client.name : undefined,
        freelancerId: freelancerPopulated ? freelancer._id.toString() : String(freelancer),
        freelancerName: freelancerPopulated ? freelancer.name : undefined,
        amount: transaction.amount,
        status: transaction.status,
        createdAt: transaction.createdAt,
        updatedAt: transaction.updatedAt
    };
}

function canAccessTransaction(user, transaction) {
    if (user.role === 'admin') return true;
    const clientId = transaction.clientId._id
        ? transaction.clientId._id.toString()
        : transaction.clientId.toString();
    const freelancerId = transaction.freelancerId._id
        ? transaction.freelancerId._id.toString()
        : transaction.freelancerId.toString();

    if (user.role === 'client' && clientId === user.id) return true;
    if (user.role === 'freelancer' && freelancerId === user.id) return true;
    return false;
}

async function listTransactions(req, res) {
    const filter = {};

    if (req.user.role === 'client') {
        filter.clientId = req.user.id;
    } else if (req.user.role === 'freelancer') {
        filter.freelancerId = req.user.id;
    }

    const transactions = await Transaction.find(filter)
        .sort({ createdAt: -1 })
        .populate('clientId', 'name')
        .populate('freelancerId', 'name');

    return res.status(200).json({
        success: true,
        data: { transactions: transactions.map(toPublicTransaction) }
    });
}

async function getTransaction(req, res) {
    const transaction = await Transaction.findById(req.params.id)
        .populate('clientId', 'name')
        .populate('freelancerId', 'name');

    if (!transaction) {
        throw new AppError('Transaction not found', 404);
    }

    if (!canAccessTransaction(req.user, transaction)) {
        throw new AppError('You do not have access to this transaction', 403);
    }

    return res.status(200).json({
        success: true,
        data: { transaction: toPublicTransaction(transaction) }
    });
}

function roundMoney(amount) {
    return Math.round(amount * 100) / 100;
}

function monthKey(date) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Johannesburg',
        year: 'numeric',
        month: '2-digit'
    }).formatToParts(date);
    const year = parts.find((part) => part.type === 'year').value;
    const month = parts.find((part) => part.type === 'month').value;
    return `${year}-${month}`;
}

async function getIncome(req, res) {
    const transactions = await Transaction.find({
        freelancerId: req.user.id,
        status: 'completed'
    });

    const totalIncome = roundMoney(transactions.reduce((sum, tx) => sum + tx.amount, 0));
    const currentMonth = monthKey(new Date());
    const monthTransactions = transactions.filter((tx) => monthKey(tx.createdAt) === currentMonth);
    const monthIncome = roundMoney(monthTransactions.reduce((sum, tx) => sum + tx.amount, 0));
    const tax = estimateIncomeTax({ totalIncome, monthIncome });

    return res.status(200).json({
        success: true,
        data: {
            income: {
                totalIncome,
                monthIncome,
                bookingCount: transactions.length,
                monthBookingCount: monthTransactions.length,
                estimatedTax: tax.annual.payable,
                tax
            }
        }
    });
}

module.exports = {
    listTransactions,
    getTransaction,
    getIncome,
    toPublicTransaction
};
