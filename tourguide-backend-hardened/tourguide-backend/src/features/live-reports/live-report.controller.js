const LiveReport = require("./live-report.model");
const { parsePagination, paginatedResponse } = require("../../shared/utils/pagination");
const { deleteAssets, extractPublicId } = require("../../integrations/cloudinary/cleanup");
const { LIVE_REPORT_KEYWORDS } = require("./live-report.model");
const { AppError } = require("../../core/errors/AppError");

const STATUSES = ["pending", "published", "takendown"];
// The collection is shared with field reports (legacy design); only documents with a `status` are live reports.
const LIVE = { status: { $in: STATUSES } };

const parseJSON = (value, fallback, label = "sections") => {
  if (!value) return fallback;
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { throw new AppError(`"${label}" must be valid JSON.`, 400); }
};

/** Pending/edited-draft reports go to admins only; published/taken-down changes go to everyone. */
const broadcast = (io, event, report) => {
  if (!io) return;
  if (report.status === "pending") io.to("fieldReports:all").emit(event, report);
  else io.emit(event, report);
};

 
exports.createLiveReport = async (req, res, next) => {
  try {
    const {
      title, issueDate, effectiveUntil, department, reporterName,
      locationName, landmark, sections, source,
    } = req.body;

    const parsedSections = parseJSON(sections, []);
    if (!Array.isArray(parsedSections) || parsedSections.length === 0) {
      return res.status(400).json({ success: false, message: "Add at least one keyword and description." });
    }

    const report = await LiveReport.create({
      reportedBy:  req.user._id,
      partnerType: req.user.role,
      title,
      issueDate:      issueDate || new Date(),
      effectiveUntil,
      department:     department || undefined,
      reporterName,
      location: { name: locationName, landmark: landmark || undefined },
      sections: parsedSections,
      images: (req.files || []).map(f => f.path),
      source: source || undefined,
      status: "pending",
    });

    await report.populate("reportedBy", "firstName lastName role");

    broadcast(req.app.get("io"), "liveReport:new", report);

    res.status(201).json({ success: true, message: "Report submitted for admin review.", data: report });
  } catch (err) { next(err); }
};

// PARTNER: my own live reports
exports.getMyLiveReports = async (req, res, next) => {
  try {
    const reports = await LiveReport.find({ reportedBy: req.user._id, ...LIVE })
      .sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, data: reports });
  } catch (err) { next(err); }
};

exports.getPublishedLiveReports = async (req, res, next) => {
  try {
    const { keyword } = req.query;
    const { page, limit, skip } = parsePagination(req.query, { page:1, limit:12, maxLimit:50 });
    const filter = { status: "published" };
    if (LIVE_REPORT_KEYWORDS.includes(keyword)) filter.sections = { $elemMatch: { keyword } };

    const [reports, total] = await Promise.all([
      LiveReport.find(filter).populate("reportedBy","firstName lastName role")
        .sort({ issueDate: -1, createdAt: -1 }).skip(skip).limit(limit),
      LiveReport.countDocuments(filter),
    ]);
    res.json({ success: true, ...paginatedResponse(reports, total, page, limit) });
  } catch (err) { next(err); }
};

exports.getLiveReportById = async (req, res, next) => {
  try {
    const report = await LiveReport.findOne({ _id: req.params.id, status: "published" })
      .populate("reportedBy", "firstName lastName role");
    if (!report) return res.status(404).json({ success: false, message: "Report not found." });
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
};

exports.getAdminLiveReports = async (req, res, next) => {
  try {
    const { status, keyword } = req.query;
    const { page, limit, skip } = parsePagination(req.query, { page:1, limit:30, maxLimit:100 });
    const filter = { ...LIVE };
    if (STATUSES.includes(status)) filter.status = status;
    if (LIVE_REPORT_KEYWORDS.includes(keyword)) filter.sections = { $elemMatch: { keyword } };

    const [reports, total] = await Promise.all([
      LiveReport.find(filter).populate("reportedBy","firstName lastName role")
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      LiveReport.countDocuments(filter),
    ]);
    res.json({ success: true, ...paginatedResponse(reports, total, page, limit) });
  } catch (err) { next(err); }
};

exports.updateLiveReport = async (req, res, next) => {
  try {
    const report = await LiveReport.findOne({ _id: req.params.id, ...LIVE });
    if (!report) return res.status(404).json({ success: false, message: "Report not found." });

    const {
      title, issueDate, effectiveUntil, department, reporterName,
      locationName, landmark, sections, source, existingImages,
    } = req.body;

    if (title)          report.title = title;
    if (issueDate)       report.issueDate = issueDate;
    if (effectiveUntil)  report.effectiveUntil = effectiveUntil;
    if (department !== undefined) report.department = department || undefined;
    if (reporterName)    report.reporterName = reporterName;
    if (locationName)    report.location.name = locationName;
    if (landmark !== undefined) report.location.landmark = landmark || undefined;
    if (source !== undefined)   report.source = source || undefined;

    const parsedSections = parseJSON(sections, null);
    if (Array.isArray(parsedSections) && parsedSections.length > 0) report.sections = parsedSections;

    const keepImages = parseJSON(existingImages, report.images, "existingImages");
    const newImages   = (req.files || []).map(f => f.path);

    // Clean up Cloudinary assets that were dropped by the edit
    const removed = (report.images || []).filter(img => !(Array.isArray(keepImages) ? keepImages : []).includes(img));
    if (removed.length) {
      deleteAssets(removed.map(extractPublicId).filter(Boolean), "image").catch(() => {});
    }

    report.images = [...(Array.isArray(keepImages) ? keepImages : []), ...newImages];
    report.lastEditedBy = req.user._id;
    report.lastEditedAt = new Date();

    await report.save();
    await report.populate("reportedBy", "firstName lastName role");

    broadcast(req.app.get("io"), "liveReport:updated", report);

    res.json({ success: true, message: "Report updated.", data: report });
  } catch (err) { next(err); }
};


exports.publishLiveReport = async (req, res, next) => {
  try {
    const report = await LiveReport.findOneAndUpdate(
      { _id: req.params.id, ...LIVE },
      { status: "published", publishedAt: new Date() },
      { new: true }
    ).populate("reportedBy", "firstName lastName role");
    if (!report) return res.status(404).json({ success: false, message: "Report not found." });

    req.app.get("io")?.emit("liveReport:published", report);

    res.json({ success: true, message: "Report published.", data: report });
  } catch (err) { next(err); }
};

exports.takedownLiveReport = async (req, res, next) => {
  try {
    const report = await LiveReport.findOneAndUpdate(
      { _id: req.params.id, ...LIVE },
      { status: "takendown", takenDownAt: new Date() },
      { new: true }
    ).populate("reportedBy", "firstName lastName role");
    if (!report) return res.status(404).json({ success: false, message: "Report not found." });

    req.app.get("io")?.emit("liveReport:takendown", report);

    res.json({ success: true, message: "Report taken down.", data: report });
  } catch (err) { next(err); }
};
