const { matchedData } = require('express-validator');

const Gig = require('../models/Gig');
const { AppError } = require('../middleware/errorHandler');

const DEFAULT_LIMIT = 12;

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


function toPublicGig(gig) {
    const owner = gig.freelancerId;
    const populated = owner && typeof owner === 'object' && owner.name !== undefined;

    return {
        id: gig._id.toString(),
        title: gig.title,
        description: gig.description,
        price: gig.price,
        category: gig.category,
        freelancerId: populated ? owner._id.toString() : String(owner),
        freelancerName: populated ? owner.name : undefined,
        createdAt: gig.createdAt,
        updatedAt: gig.updatedAt,
    };
}


async function findOwnedGig(gigId, userId) {
    const gig = await Gig.findById(gigId);

    if (!gig) {
        throw new AppError('Gig not found', 404);
    }

    if (gig.freelancerId.toString() !== userId) {
        throw new AppError('You can only change your own gigs', 403);
    }

    return gig;
}

async function listGigs(req, res) {
  
    const query = matchedData(req, { locations: ['query'] });
    const { category, freelancerId, search, minPrice, maxPrice } = query;
    const page = query.page || 1;
    const limit = query.limit || DEFAULT_LIMIT;

    const filter = {};

    if (category) filter.category = category;
    if (freelancerId) filter.freelancerId = freelancerId;

    if (search) {
        const pattern = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ title: pattern }, { description: pattern }];
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
        filter.price = {};
        if (minPrice !== undefined) filter.price.$gte = minPrice;
        if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    const [gigs, total] = await Promise.all([
        Gig.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .populate('freelancerId', 'name'),
        Gig.countDocuments(filter),
    ]);

    return res.status(200).json({
        success: true,
        data: {
            gigs: gigs.map(toPublicGig),
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    });
}

async function getGig(req, res) {
    const gig = await Gig.findById(req.params.id).populate('freelancerId', 'name');

    if (!gig) {
        throw new AppError('Gig not found', 404);
    }

    return res.status(200).json({
        success: true,
        data: { gig: toPublicGig(gig) },
    });
}

async function createGig(req, res) {
    const { title, description, price, category } = req.body;

    const gig = await Gig.create({
        title,
        description,
        price,
        category,
        freelancerId: req.user.id,
    });

    return res.status(201).json({
        success: true,
        data: { gig: toPublicGig(gig) },
    });
}

async function updateGig(req, res) {
    const gig = await findOwnedGig(req.params.id, req.user.id);

    for (const field of ['title', 'description', 'price', 'category']) {
        if (req.body[field] !== undefined) {
            gig[field] = req.body[field];
        }
    }

    await gig.save();

    return res.status(200).json({
        success: true,
        data: { gig: toPublicGig(gig) },
    });
}

async function deleteGig(req, res) {
    const gig = await findOwnedGig(req.params.id, req.user.id);

    await gig.deleteOne();

    return res.status(200).json({
        success: true,
        data: { id: req.params.id },
    });
}

module.exports = {
    listGigs,
    getGig,
    createGig,
    updateGig,
    deleteGig,
};