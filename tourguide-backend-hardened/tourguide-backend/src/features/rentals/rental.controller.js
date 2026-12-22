const Rental = require("./rental.model");
const { parseJSONField, ownedBy, page: pageOf, paged } = require("../../shared/utils/listing");

exports.getAllRentals = async (req, res, next) => {
  try {
    const { category } = req.query;
    // Availability is date-based (see inventory ledger), so list everything that has stock at all.
    const filter = { isActive: true, totalStock: { $gt: 0 } };
    if (category) filter.category = String(category);

    const p = pageOf(req.query);
    const [items, total] = await Promise.all([
      Rental.find(filter).sort({ averageRating: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Rental.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) { next(err); }
};

exports.getRentalById = async (req, res, next) => {
  try {
    const item = await Rental.findOne({ _id: req.params.id, isActive: true }).populate("owner", "firstName lastName");
    if (!item) return res.status(404).json({ success: false, message: "Rental item not found." });
    res.json({ success: true, data: item });
  } catch (err) { next(err); }
};

exports.createRental = async (req, res, next) => {
  try {
    const body = req.body;
    const images = (req.files?.images || []).map((f) => f.path);
    const rental = await Rental.create({
      owner: req.user._id,
      name: body.name,
      description: body.description,
      category: body.category,
      brand: body.brand,
      condition: body.condition,
      pricing: { perDay: body.pricePerDay, deposit: body.deposit },
      totalStock: body.totalStock,
      availableStock: body.totalStock,
      images,
      specifications: parseJSONField(body.specifications, "specifications", {}),
      pickupLocation: body.pickupLocation,
    });
    res.status(201).json({ success: true, message: "Rental item listed.", data: rental });
  } catch (err) { next(err); }
};

exports.updateRental = async (req, res, next) => {
  try {
    const item = await Rental.findOne(ownedBy(req.user, req.params.id));
    if (!item) return res.status(404).json({ success: false, message: "Not found or not yours." });

    const body = req.body;
    const fields = ["name", "description", "category", "brand", "condition", "pickupLocation"];
    fields.forEach((k) => { if (body[k] !== undefined) item[k] = body[k]; });
    if (body.pricePerDay) item.pricing.perDay = body.pricePerDay;
    if (body.deposit !== undefined) item.pricing.deposit = body.deposit;
    if (body.totalStock) {
      item.totalStock = body.totalStock;
      item.availableStock = body.totalStock;
    }
    if (req.files?.images?.length) item.images = [...item.images, ...req.files.images.map((f) => f.path)];

    await item.save();
    res.json({ success: true, message: "Rental updated.", data: item });
  } catch (err) { next(err); }
};

exports.deleteRental = async (req, res, next) => {
  try {
    const item = await Rental.findOne(ownedBy(req.user, req.params.id));
    if (!item) return res.status(404).json({ success: false, message: "Not found or not yours." });
    item.isActive = false;
    await item.save();
    res.json({ success: true, message: "Rental listing removed." });
  } catch (err) { next(err); }
};

exports.getMyRentals = async (req, res, next) => {
  try {
    const items = await Rental.find(req.user.role === "admin" ? {} : { owner: req.user._id }).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};
