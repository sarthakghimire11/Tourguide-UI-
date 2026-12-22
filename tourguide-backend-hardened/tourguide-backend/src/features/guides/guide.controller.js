const Guide = require("./guide.model");
const { signedDownloadUrl, toAssetRef, collectUploaded } = require("../../integrations/cloudinary/cleanup");
const { ciContains } = require("../../shared/utils/regex");
const { parseJSONField, page: pageOf, paged } = require("../../shared/utils/listing");
const { AppError } = require("../../core/errors/AppError");

const PUBLIC_HIDDEN = "-degreeImages -degreeDocs -verificationNote";

/** Owner/admin view: private degree scans become short-lived signed URLs under the SAME field name as before. */
const withSignedDocs = (g) => {
  const o = g.toObject ? g.toObject() : { ...g };
  o.degreeImages = [...(o.degreeImages || []), ...(o.degreeDocs || []).map((d) => signedDownloadUrl(d)).filter(Boolean)];
  delete o.degreeDocs;
  return o;
};
const degreeRefs = (files) => (files?.degreeImages || []).map(toAssetRef);

// Pull uploaded Cloudinary URLs for a given multer field name.
const pick = (files, field) => (files?.[field] || []).map((f) => f.path);

// Body fields arrive as JSON strings (FormData) — parse safely, falling back
// to a sane default instead of throwing on malformed input.
const parseJSON = (val, fallback, label = "field") => parseJSONField(val, label, fallback);

// ── PUBLIC ────────────────────────────────────────────────────────────────

exports.getAllGuides = async (req, res, next) => {
  try {
    const { role, area, availability, pricingType, verified } = req.query;
    const filter = { isActive: true };
    if (role) filter.roles = String(role);
    if (area) filter.serviceAreas = ciContains(area);
    if (availability) filter.availability = String(availability);
    if (pricingType) filter.pricingType = String(pricingType);
    if (verified === "true") filter.isVerified = true;

    const p = pageOf(req.query);
    const [items, total] = await Promise.all([
      Guide.find(filter).select(PUBLIC_HIDDEN).sort({ isVerified: -1, averageRating: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Guide.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) {
    next(err);
  }
};

exports.getGuideById = async (req, res, next) => {
  try {
    const guide = await Guide.findOne({ _id: req.params.id, isActive: true })
      .select(PUBLIC_HIDDEN)
      .populate("owner", "firstName lastName");
    if (!guide) return res.status(404).json({ success: false, message: "Guide not found." });
    res.json({ success: true, data: guide });
  } catch (err) {
    next(err);
  }
};

// ── PARTNER ───────────────────────────────────────────────────────────────

exports.createGuide = async (req, res, next) => {
  try {
    const body = req.body;
    const files = req.files || {};

    const existing = await Guide.findOne({ owner: req.user._id });
    if (existing) {
      return res.status(409).json({ success: false, message: "You already have a guide profile. Edit it instead." });
    }

    const degreeDocs = degreeRefs(files);
    if (!degreeDocs.length) {
      return res.status(400).json({
        success: false,
        message: "At least one degree/certificate image is required so admin can verify your qualifications.",
      });
    }

    const roles = parseJSON(body.roles, []);
    if (!Array.isArray(roles) || !roles.length) {
      return res.status(400).json({ success: false, message: "Select at least one guiding role." });
    }

    if (!body.contactNumber && !body.contactEmail) {
      return res.status(400).json({ success: false, message: "Provide a contact number or a contact email." });
    }

    const pricingType = body.pricingType === "package" ? "package" : "per-day";
    if (pricingType === "per-day" && !body.ratesPerDay) {
      return res.status(400).json({ success: false, message: "Per-day rate is required." });
    }
    if (pricingType === "package" && !body.packagePrice) {
      return res.status(400).json({ success: false, message: "Package price is required." });
    }

    const guide = await Guide.create({
      owner: req.user._id,
      fullName: body.fullName,
      dateOfBirth: body.dateOfBirth,
      bio: body.bio,
      description: body.description,
      profileImage: pick(files, "profileImage")[0],
      contactNumber: body.contactNumber,
      contactEmail: body.contactEmail,
      roles,
      pricingType,
      ratesPerDay: pricingType === "per-day" ? body.ratesPerDay : undefined,
      packagePrice: pricingType === "package" ? body.packagePrice : undefined,
      packageDetails: body.packageDetails,
      degrees: parseJSON(body.degrees, []),
      experienceEntries: parseJSON(body.experienceEntries, []),
      languages: parseJSON(body.languages, []),
      degreeDocs,
      serviceAreas: parseJSON(body.serviceAreas, []),
    });

    res.status(201).json({
      success: true,
      message: "Guide profile created. It will show as 'verification pending' until admin reviews your degree documents.",
      data: withSignedDocs(guide),
    });
  } catch (err) {
    next(err);
  }
};

exports.updateGuide = async (req, res, next) => {
  try {
    const guide = await Guide.findOne({ owner: req.user._id });
    if (!guide) return res.status(404).json({ success: false, message: "Guide profile not found." });

    const body = req.body;
    const files = req.files || {};

    const directFields = ["fullName", "dateOfBirth", "bio", "description", "availability", "contactNumber", "contactEmail", "packageDetails"];
    directFields.forEach((k) => {
      if (body[k] !== undefined && body[k] !== "") guide[k] = body[k];
    });

    if (body.pricingType) guide.pricingType = body.pricingType === "package" ? "package" : "per-day";
    if (body.ratesPerDay !== undefined && body.ratesPerDay !== "") guide.ratesPerDay = body.ratesPerDay;
    if (body.packagePrice !== undefined && body.packagePrice !== "") guide.packagePrice = body.packagePrice;

    if (body.languages !== undefined) guide.languages = parseJSON(body.languages, guide.languages);
    if (body.roles !== undefined) guide.roles = parseJSON(body.roles, guide.roles);
    if (body.serviceAreas !== undefined) guide.serviceAreas = parseJSON(body.serviceAreas, guide.serviceAreas);
    if (body.degrees !== undefined) guide.degrees = parseJSON(body.degrees, guide.degrees);
    if (body.experienceEntries !== undefined) guide.experienceEntries = parseJSON(body.experienceEntries, guide.experienceEntries);

    const newProfileImage = pick(files, "profileImage")[0];
    if (newProfileImage) guide.profileImage = newProfileImage;

    // New degree images are appended (guides can add more over time). Adding
    // new documents puts the profile back into "pending verification".
    const newDegreeDocs = degreeRefs(files);
    if (newDegreeDocs.length) {
      guide.degreeDocs = [...guide.degreeDocs, ...newDegreeDocs];
      guide.isVerified = false;
      guide.verificationNote = "";
    }

    await guide.save();
    res.json({ success: true, message: "Guide profile updated.", data: withSignedDocs(guide) });
  } catch (err) {
    next(err);
  }
};

exports.getMyGuideProfile = async (req, res, next) => {
  try {
    const guide = await Guide.findOne({ owner: req.user._id });
    if (!guide) return res.status(404).json({ success: false, message: "No guide profile found." });
    res.json({ success: true, data: withSignedDocs(guide) });
  } catch (err) {
    next(err);
  }
};

exports.addConditionUpdate = async (req, res, next) => {
  try {
    const { region, weather, roadCondition, trailCondition, typicalDuration, stations, note } = req.body;
    const guide = await Guide.findOne({ owner: req.user._id });
    if (!guide) return res.status(404).json({ success: false, message: "Guide profile not found." });
    guide.conditionUpdates = guide.conditionUpdates || [];
    guide.conditionUpdates.push({
      region,
      weather,
      roadCondition,
      trailCondition,
      typicalDuration,
      stations: Array.isArray(stations) ? stations.map(String) : typeof stations === "string" && stations ? stations.split(",").map((x) => x.trim()).filter(Boolean) : [],
      note,
      updatedAt: new Date(),
    });
    if (guide.conditionUpdates.length > 10) guide.conditionUpdates = guide.conditionUpdates.slice(-10);
    await guide.save();
    res.json({ success: true, message: "Condition update posted.", data: guide.conditionUpdates });
  } catch (err) {
    next(err);
  }
};

// ── PARTNER: POSTS (places this guide has taken tourists) ─────────────────

exports.addPost = async (req, res, next) => {
  try {
    const guide = await Guide.findOne({ owner: req.user._id });
    if (!guide) return res.status(404).json({ success: false, message: "Create your guide profile before posting." });

    const { title, description, location } = req.body;
    if (!title) return res.status(400).json({ success: false, message: "Post title is required." });

    const images = pick(req.files, "images");
    guide.posts.unshift({ title, description, location, images, createdAt: new Date() });
    await guide.save();

    res.status(201).json({ success: true, message: "Post published.", data: guide.posts[0] });
  } catch (err) {
    next(err);
  }
};

exports.deletePost = async (req, res, next) => {
  try {
    const guide = await Guide.findOne({ owner: req.user._id });
    if (!guide) return res.status(404).json({ success: false, message: "Guide profile not found." });

    const before = guide.posts.length;
    guide.posts = guide.posts.filter((p) => p._id.toString() !== req.params.postId);
    if (guide.posts.length === before) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    await guide.save();
    res.json({ success: true, message: "Post removed." });
  } catch (err) {
    next(err);
  }
};

// ── ADMIN: verify degree documents ─────────────────────────────────────────

exports.adminGetAllGuides = async (req, res, next) => {
  try {
    const { verified } = req.query;
    const filter = {};
    if (verified === "true") filter.isVerified = true;
    if (verified === "false") filter.isVerified = false;

    const p = pageOf(req.query, 50);
    const [guides, total] = await Promise.all([
      Guide.find(filter).populate("owner", "firstName lastName email").sort({ isVerified: 1, createdAt: -1 }).skip(p.skip).limit(p.limit),
      Guide.countDocuments(filter),
    ]);
    res.json({ success: true, data: guides.map(withSignedDocs), pagination: { total, page: p.page, limit: p.limit, pages: Math.ceil(total / p.limit) } });
  } catch (err) {
    next(err);
  }
};

exports.verifyGuide = async (req, res, next) => {
  try {
    const { decision, note } = req.body; // "verified" | "rejected"
    if (!["verified", "rejected"].includes(decision)) {
      return res.status(400).json({ success: false, message: "Decision must be 'verified' or 'rejected'." });
    }
    const guide = await Guide.findById(req.params.id);
    if (!guide) return res.status(404).json({ success: false, message: "Guide not found." });

    guide.isVerified = decision === "verified";
    guide.verificationNote = String(note || "").slice(0, 500);
    await guide.save();

    res.json({
      success: true,
      message: `Guide's degree documents ${decision === "verified" ? "verified" : "marked as rejected"}.`,
      data: withSignedDocs(guide),
    });
  } catch (err) {
    next(err);
  }
};
