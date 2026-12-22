const FieldReport = require("./field-report.model");
const { parsePagination, paginatedResponse } = require("../../shared/utils/pagination");
const mongoose = require("mongoose");
const { AppError } = require("../../core/errors/AppError");

const toIdList = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String).filter((x) => mongoose.isValidObjectId(x)).slice(0, 20);
const toRegionList = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 12);
const safeUrl = (u) => (typeof u === "string" && /^https:\/\/[^\s]{1,490}$/.test(u) ? u : undefined);
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined; };


exports.createReport = async (req, res, next) => {
  try {
    const {
      type, severity, title, description,
      locationName, locationDistrict, locationAltitude, lat, lng,
      affectedRegions, affectedItineraries, imageUrl, expiresInHours,
    } = req.body;

    const report = await FieldReport.create({
      reportedBy:  req.user._id,
      partnerType: req.user.role,
      type, severity, title, description,
      location: {
        name:        locationName,
        district:    locationDistrict,
        altitude:    locationAltitude,
        coordinates: num(lat) !== undefined && num(lng) !== undefined ? { lat: num(lat), lng: num(lng) } : undefined,
      },
      affectedRegions: toRegionList(affectedRegions),
      affectedItineraries: toIdList(affectedItineraries),
      imageUrl: safeUrl(imageUrl),
      expiresAt: new Date(Date.now() + Math.min(Math.max(parseInt(expiresInHours, 10) || 48, 1), 24 * 30) * 60 * 60 * 1000),
    });

    await report.populate("reportedBy", "firstName lastName role");

    const io = req.app.get("io");
    if (io) {
      report.affectedRegions.forEach(region => io.to(`region:${region}`).emit("fieldReport:new", report));
      report.affectedItineraries.forEach(id => io.to(`itinerary:${id}`).emit("fieldReport:new", report));
      io.to("fieldReports:all").emit("fieldReport:new", report);
    }

    res.status(201).json({ success: true, message: "Field report posted.", data: report });
  } catch (err) { next(err); }
};

exports.getReports = async (req, res, next) => {
  try {
    const { region, itineraryId, type, severity, verified } = req.query;
    const { page, limit, skip } = parsePagination(req.query, { page:1, limit:30, maxLimit:100 });

    const filter = { isActive: true, expiresAt: { $gt: new Date() } };
    if (region)      filter.affectedRegions     = { $in: [region] };
    if (itineraryId) filter.affectedItineraries = itineraryId;
    if (type)        filter.type     = type;
    if (severity)    filter.severity = severity;
    if (verified !== undefined) filter.isVerified = verified === "true";

    const [reports, total] = await Promise.all([
      FieldReport.find(filter).populate("reportedBy","firstName lastName role")
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      FieldReport.countDocuments(filter),
    ]);

    res.json({ success: true, ...paginatedResponse(reports, total, page, limit) });
  } catch (err) { next(err); }
};


exports.getReportsForItinerary = async (req, res, next) => {
  try {
    const { itineraryId } = req.params;
    if (!mongoose.isValidObjectId(itineraryId)) throw new AppError("Invalid itinerary ID.", 400);
    const reports = await FieldReport.find({
      isActive: true, expiresAt: { $gt: new Date() }, affectedItineraries: itineraryId,
    }).populate("reportedBy","firstName lastName role").sort({ severity:-1, createdAt:-1 }).limit(50);
    res.json({ success: true, data: reports });
  } catch (err) { next(err); }
};


exports.getMyReports = async (req, res, next) => {
  try {
    const reports = await FieldReport.find({ reportedBy: req.user._id, expiresAt: { $exists: true } })
      .sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, data: reports });
  } catch (err) { next(err); }
};


exports.verifyReport = async (req, res, next) => {
  try {
    // expiresAt filter: this collection is shared with live reports; only touch field reports.
    const report = await FieldReport.findOneAndUpdate(
      { _id: req.params.id, expiresAt: { $exists: true } },
      { isVerified: true, verifiedBy: req.user._id, verifiedAt: new Date() },
      { new: true }
    ).populate("reportedBy","firstName lastName role");
    if (!report) return res.status(404).json({ success: false, message: "Report not found." });

    const io = req.app.get("io");
    if (io) {
      report.affectedRegions.forEach(r => io.to(`region:${r}`).emit("fieldReport:verified", report));
      report.affectedItineraries.forEach(id => io.to(`itinerary:${id}`).emit("fieldReport:verified", report));
      io.to("fieldReports:all").emit("fieldReport:verified", report);
    }
    res.json({ success: true, message: "Report verified.", data: report });
  } catch (err) { next(err); }
};

exports.deleteReport = async (req, res, next) => {
  try {
    const r = await FieldReport.findOneAndUpdate({ _id: req.params.id, expiresAt: { $exists: true } }, { isActive: false });
    if (!r) throw new AppError("Report not found.", 404);
    res.json({ success: true, message: "Report removed." });
  } catch (err) { next(err); }
};
