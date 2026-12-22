const Hotel  = require("./hotel.model");
const Booking = require("../bookings/booking.model");
const { deleteAssets, extractPublicId } = require("../../integrations/cloudinary/cleanup");
const { ciContains } = require("../../shared/utils/regex");
const { parseJSONField, parseList, ownedBy, page: pageOf, paged, pickCondition } = require("../../shared/utils/listing");
const { AppError } = require("../../core/errors/AppError");
const { FEATURES } = require("./hotel.model");

const pick = (files, field) => (files?.[field] || []).map(f => f.path);

// ── PUBLIC ────────────────────────────────────────────────────────────────
exports.getAllHotels = async (req, res, next) => {
  try {
    const { district, category, feature } = req.query;
    const filter = { isActive: true };
    if (district) filter["location.district"] = ciContains(district);   // regex-escaped
    if (category) filter.category = String(category);
    if (feature)  filter.features = String(feature);

    const p = pageOf(req.query);
    const [hotels, total] = await Promise.all([
      Hotel.find(filter).sort({ averageRating: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Hotel.countDocuments(filter),
    ]);
    paged(res, hotels, total, p);
  } catch (err) { next(err); }
};

exports.getHotelById = async (req, res, next) => {
  try {
    const hotel = await Hotel.findOne({ _id: req.params.id, isActive: true })
      .populate("owner", "firstName lastName");
    if (!hotel) return res.status(404).json({ success: false, message: "Hotel not found." });

    // Attach reviews from bookings
    const reviews = await Booking.find({
      service: hotel._id, serviceType: "hotel", "review.rating": { $exists: true },
    }).populate("user", "firstName lastName").select("review createdAt user").limit(20);

    res.json({ success: true, data: { ...hotel.toObject(), reviews } });
  } catch (err) { next(err); }
};

// ── PARTNER ───────────────────────────────────────────────────────────────
exports.createHotel = async (req, res, next) => {
  try {
    const body  = req.body;
    const files = req.files || {};

    const roomTypes = parseJSONField(body.roomTypes, "roomTypes", []);
    if (!Array.isArray(roomTypes)) throw new AppError('"roomTypes" must be a list.', 400);
    const features = parseList(body.features).filter((f) => FEATURES.includes(f));

    const hotel = await Hotel.create({
      owner:       req.user._id,
      name:        body.name,
      description: body.description,
      category:    body.category    || "hotel",
      starRating:  body.starRating  ? parseInt(body.starRating) : undefined,
      location: {
        district: body.district,
        address:  body.address,
        coordinates: body.lat && body.lng
          ? { lat: parseFloat(body.lat), lng: parseFloat(body.lng) } : undefined,
      },
      features,
      roomTypes,
      coverImage:        pick(files, "coverImage")[0] || null,
      roomImages:        pick(files, "roomImages"),
      surroundingImages: pick(files, "surroundingImages"),
      areaImages:        pick(files, "areaImages"),
      foodImages:        pick(files, "foodImages"),
      images:            pick(files, "images"),
      policies: {
        checkIn:      body.checkIn      || "12:00",
        checkOut:     body.checkOut     || "11:00",
        cancellation: body.cancellation,
      },
      contactPhone: body.contactPhone,
      contactEmail: body.contactEmail,
    });

    res.status(201).json({ success: true, message: "Hotel listed successfully.", data: hotel });
  } catch (err) { next(err); }
};

exports.updateHotel = async (req, res, next) => {
  try {
    const hotel = await Hotel.findOne(ownedBy(req.user, req.params.id));
    if (!hotel) return res.status(404).json({ success: false, message: "Hotel not found or not yours." });

    const body  = req.body;
    const files = req.files || {};

    if (body.name)        hotel.name        = body.name;
    if (body.description) hotel.description = body.description;
    if (body.category)    hotel.category    = body.category;
    if (body.starRating)  hotel.starRating  = parseInt(body.starRating);
    if (body.district)    hotel.location.district = body.district;
    if (body.address)     hotel.location.address  = body.address;
    if (body.contactPhone) hotel.contactPhone = body.contactPhone;
    if (body.contactEmail) hotel.contactEmail = body.contactEmail;
    if (body.checkIn)     hotel.policies.checkIn  = body.checkIn;
    if (body.checkOut)    hotel.policies.checkOut = body.checkOut;
    if (body.cancellation) hotel.policies.cancellation = body.cancellation;
    if (body.features)    hotel.features  = parseList(body.features).filter((f) => FEATURES.includes(f));
    if (body.roomTypes) {
      const rt = parseJSONField(body.roomTypes, "roomTypes", []);
      if (!Array.isArray(rt)) throw new AppError('"roomTypes" must be a list.', 400);
      hotel.roomTypes = rt;
    }

    const newCover = pick(files, "coverImage")[0];
    if (newCover) {
      // Delete the old cover image from Cloudinary — it's being replaced
      if (hotel.coverImage) {
        deleteAssets([extractPublicId(hotel.coverImage)], "image").catch(() => {});
      }
      hotel.coverImage = newCover;
    }

    ["roomImages","surroundingImages","areaImages","foodImages","images"].forEach(field => {
      const imgs = pick(files, field);
      if (imgs.length) hotel[field] = [...(hotel[field] || []), ...imgs];
    });

    await hotel.save();
    res.json({ success: true, message: "Hotel updated.", data: hotel });
  } catch (err) { next(err); }
};

exports.deleteHotel = async (req, res, next) => {
  try {
    const hotel = await Hotel.findOne(ownedBy(req.user, req.params.id));
    if (!hotel) return res.status(404).json({ success: false, message: "Hotel not found or not yours." });
    hotel.isActive = false;
    await hotel.save();
    res.json({ success: true, message: "Hotel listing removed." });
  } catch (err) { next(err); }
};

exports.getMyHotels = async (req, res, next) => {
  try {
    const hotels = await Hotel.find(req.user.role === "admin" ? {} : { owner: req.user._id }).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, data: hotels });
  } catch (err) { next(err); }
};

exports.addConditionUpdate = async (req, res, next) => {
  try {
    const hotel = await Hotel.findOne(ownedBy(req.user, req.params.id));
    if (!hotel) return res.status(404).json({ success: false, message: "Not found." });
    hotel.conditionUpdates.push(pickCondition(req.body));
    if (hotel.conditionUpdates.length > 10) hotel.conditionUpdates = hotel.conditionUpdates.slice(-10);
    await hotel.save();
    res.json({ success: true, data: hotel.conditionUpdates });
  } catch (err) { next(err); }
};
