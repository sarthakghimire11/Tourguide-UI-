const Transport = require("./transport.model");
const { deleteAssets, extractPublicId } = require("../../integrations/cloudinary/cleanup");
const Booking   = require("../bookings/booking.model");
const { ciContains } = require("../../shared/utils/regex");
const { parseJSONField, parseList, ownedBy, page: pageOf, paged, pickCondition } = require("../../shared/utils/listing");
const { AppError } = require("../../core/errors/AppError");

const splitStops = (v) => (typeof v === "string" && v.trim() ? v.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean) : []);


exports.getAllTransport = async (req, res, next) => {
  try {
    const { from, to, type, date } = req.query;
    const filter = { isActive: true };
    if (from) filter["route.from"] = ciContains(from);
    if (to)   filter["route.to"]   = ciContains(to);
    if (type) filter.type          = String(type);

    // Filter by day of week if a valid date (YYYY-MM-DD) is provided — timezone-independent
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const d = new Date(`${date}T00:00:00Z`);
      if (!Number.isNaN(d.getTime())) filter["schedules.days"] = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getUTCDay()];
    }

    const p = pageOf(req.query);
    const [items, total] = await Promise.all([
      Transport.find(filter).sort({ averageRating: -1, createdAt: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Transport.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) { next(err); }
};

exports.getTransportById = async (req, res, next) => {
  try {
    const item = await Transport.findOne({ _id: req.params.id, isActive: true })
      .populate("owner", "_id firstName lastName");
    if (!item) return res.status(404).json({ success: false, message: "Transport not found." });

    const reviews = await Booking.find({
      service: item._id, serviceType: "transport", "review.rating": { $exists: true },
    }).populate("user","firstName lastName").select("review user createdAt").limit(20);

    res.json({ success: true, data: { ...item.toObject(), reviews } });
  } catch (err) { next(err); }
};


exports.createTransport = async (req, res, next) => {
  try {
    const body   = req.body;
    const images = (req.files?.images || []).map(f => f.path);

    const schedules = parseJSONField(body.schedules, "schedules", []);
    if (!Array.isArray(schedules)) throw new AppError('"schedules" must be a list.', 400);
    const features = parseList(body.features);

    const transport = await Transport.create({
      owner: req.user._id,
      type:  body.type,
      vehicleName:        body.vehicleName,
      registrationNumber: body.registrationNumber,
      totalCapacity:      parseInt(body.totalCapacity || body.capacity || 0),
      route: {
        from:        body.from,
        to:          body.to,
       
        viaStops:    splitStops(body.viaStops),
        distanceKm:  body.distanceKm  ? parseFloat(body.distanceKm)  : undefined,
        durationHrs: body.durationHrs ? parseFloat(body.durationHrs) : undefined,
      },
      supportsRoundTrip: body.supportsRoundTrip !== "false",
      schedules,
      features,
      images,
    });
    res.status(201).json({ success: true, message: "Transport listed.", data: transport });
  } catch (err) { next(err); }
};

exports.updateTransport = async (req, res, next) => {
  try {
    const item = await Transport.findOne(ownedBy(req.user, req.params.id));
    if (!item) return res.status(404).json({ success: false, message: "Not found or not yours." });

    const body = req.body;
    if (body.vehicleName)        item.vehicleName        = body.vehicleName;
    if (body.type)               item.type               = body.type;
    if (body.totalCapacity)      item.totalCapacity      = parseInt(body.totalCapacity);
    if (body.from)               item.route.from         = body.from;
    if (body.to)                 item.route.to           = body.to;
    if (body.viaStops !== undefined) item.route.viaStops = splitStops(body.viaStops);
    if (body.distanceKm)         item.route.distanceKm   = parseFloat(body.distanceKm);
    if (body.durationHrs)        item.route.durationHrs  = parseFloat(body.durationHrs);
    if (body.supportsRoundTrip !== undefined) item.supportsRoundTrip = body.supportsRoundTrip !== "false";
    if (body.schedules) {
      const sc = parseJSONField(body.schedules, "schedules", []);
      if (!Array.isArray(sc)) throw new AppError('"schedules" must be a list.', 400);
      item.schedules = sc;
    }
    if (body.features)           item.features  = parseList(body.features);
    if (req.files?.images?.length) item.images = [...item.images, ...req.files.images.map(f => f.path)];

    await item.save();
    res.json({ success: true, message: "Transport updated.", data: item });
  } catch (err) { next(err); }
};

exports.deleteTransport = async (req, res, next) => {
  try {
    const item = await Transport.findOne(ownedBy(req.user, req.params.id));
    if (!item) return res.status(404).json({ success: false, message: "Not found or not yours." });
    item.isActive = false;
    await item.save();
    res.json({ success: true, message: "Transport listing removed." });
  } catch (err) { next(err); }
};

exports.getMyTransport = async (req, res, next) => {
  try {
    const items = await Transport.find(req.user.role === "admin" ? {} : { owner: req.user._id }).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};

exports.addConditionUpdate = async (req, res, next) => {
  try {
    const item = await Transport.findOne(ownedBy(req.user, req.params.id));
    if (!item) return res.status(404).json({ success: false, message: "Not found." });
    item.conditionUpdates.push(pickCondition(req.body));
    if (item.conditionUpdates.length > 10) item.conditionUpdates = item.conditionUpdates.slice(-10);
    await item.save();
    res.json({ success: true, data: item.conditionUpdates });
  } catch (err) { next(err); }
};
