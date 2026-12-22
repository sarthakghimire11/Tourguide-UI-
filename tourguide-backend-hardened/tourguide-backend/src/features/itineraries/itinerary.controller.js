const { Itinerary, Content } = require("./itinerary.model");
const { deleteAsset, extractPublicId } = require("../../integrations/cloudinary/cleanup");
const { verifyDirectVideo } = require("../../integrations/cloudinary/verify");
const { ciContains } = require("../../shared/utils/regex");
const { parseJSONField, page: pageOf, paged } = require("../../shared/utils/listing");
const { AppError } = require("../../core/errors/AppError");

const asBool = (v) => v === true || v === "true";
const asList = (v, label) => { const x = parseJSONField(v, label, []); if (!Array.isArray(x)) throw new AppError(`"${label}" must be a list.`, 400); return x; };



exports.getAllItineraries = async (req, res, next) => {
  try {
    const { region, type, difficulty } = req.query;
    const filter = { isPublished: true };
    if (region) filter.region = ciContains(region);
    if (type) filter.type = String(type);
    if (difficulty) filter.difficulty = String(difficulty);

    const p = pageOf(req.query);
    const [items, total] = await Promise.all([
      Itinerary.find(filter).select("-days").sort({ createdAt: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Itinerary.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) { next(err); }
};

exports.getItineraryById = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === "admin";
    const filter  = { _id: req.params.id };
    if (!isAdmin) filter.isPublished = true;
    const item = await Itinerary.findOne(filter)
      .populate("localUpdates.updatedBy", "firstName lastName role");
    if (!item) return res.status(404).json({ success: false, message: "Itinerary not found." });
    res.json({ success: true, data: item });
  } catch (err) { next(err); }
};

// Admin only
exports.createItinerary = async (req, res, next) => {
  try {
    const body = req.body;
    const coverImage = req.files?.coverImage?.[0]?.path;

    const itinerary = await Itinerary.create({
      createdBy: req.user._id,
      title: body.title,
      region: body.region,
      type: body.type,
      difficulty: body.difficulty,
      duration: body.duration,
      maxAltitude: body.maxAltitude,
      startPoint: body.startPoint,
      endPoint: body.endPoint,
      bestSeason: asList(body.bestSeason, "bestSeason"),
      overview: body.overview,
      days: asList(body.days, "days"),
      coverImage,
      isPublished: asBool(body.isPublished),
    });
    res.status(201).json({ success: true, message: "Itinerary created.", data: itinerary });
  } catch (err) { next(err); }
};

exports.updateItinerary = async (req, res, next) => {
  try {
    const body = req.body;
    const update = {};
    const fields = ["title", "region", "type", "difficulty", "duration", "maxAltitude",
      "startPoint", "endPoint", "overview", "isPublished"];
    fields.forEach((k) => { if (body[k] !== undefined) update[k] = k === "isPublished" ? asBool(body[k]) : body[k]; });
    if (body.days) update.days = asList(body.days, "days");
    if (body.bestSeason) update.bestSeason = asList(body.bestSeason, "bestSeason");
    if (req.files?.coverImage?.[0]) update.coverImage = req.files.coverImage[0].path;

    const item = await Itinerary.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: "Itinerary not found." });
    res.json({ success: true, message: "Itinerary updated.", data: item });
  } catch (err) { next(err); }
};

// Partners (hotelPartner / transportPartner / guidePartner) can push local updates
exports.addLocalUpdate = async (req, res, next) => {
  try {
    const note = typeof req.body.note === "string" ? req.body.note.trim() : "";
    const source = typeof req.body.source === "string" ? req.body.source.trim().slice(0, 120) : undefined;
    if (!note) return res.status(400).json({ success: false, message: "Note is required." });
    if (note.length > 1000) return res.status(400).json({ success: false, message: "Note is too long (max 1000 characters)." });

    // Partners may only annotate PUBLISHED itineraries; admins may annotate drafts too. Keep the newest 50.
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, isPublished: true };
    const item = await Itinerary.findOneAndUpdate(
      filter,
      { $push: { localUpdates: { $each: [{ note, source, updatedBy: req.user._id, updatedAt: new Date() }], $slice: -50 } } },
      { new: true }
    );
    if (!item) return res.status(404).json({ success: false, message: "Itinerary not found." });
    res.json({ success: true, message: "Local update added.", data: item.localUpdates });
  } catch (err) { next(err); }
};


// Admin: ALL itineraries including drafts
exports.getAllItinerariesAdmin = async (req, res, next) => {
  try {
    const { region, type, difficulty } = req.query;
    const filter = {};
    if (region)     filter.region     = ciContains(region);
    if (type)       filter.type       = String(type);
    if (difficulty) filter.difficulty = String(difficulty);
    const p = pageOf(req.query, 50);
    const [items, total] = await Promise.all([
      Itinerary.find(filter).select("-days").sort({ createdAt: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Itinerary.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch(err){ next(err); }
};

// Admin: toggle isPublished true/false
exports.togglePublish = async (req, res, next) => {
  try {
    const item = await Itinerary.findById(req.params.id);
    if (!item) return res.status(404).json({ success:false, message:"Itinerary not found." });
    item.isPublished = !item.isPublished;
    await item.save();
    res.json({ success:true, message: item.isPublished?"Itinerary published.":"Set to draft.", data:{ isPublished:item.isPublished } });
  } catch(err){ next(err); }
};



exports.getAllContent = async (req, res, next) => {
  try {
    const { category, region } = req.query;
    const filter = { isPublished: true };
    if (category) filter.category = String(category);
    if (region) filter.region = ciContains(region);

    const p = pageOf(req.query);
    const [items, total] = await Promise.all([
      Content.find(filter).sort({ views: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Content.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) { next(err); }
};

exports.getContentById = async (req, res, next) => {
  try {
    const item = await Content.findOneAndUpdate(
      { _id: req.params.id, isPublished: true },
      { $inc: { views: 1 } },
      { new: true }
    ).populate("uploadedBy", "firstName lastName");
    if (!item) return res.status(404).json({ success: false, message: "Content not found." });
    res.json({ success: true, data: item });
  } catch (err) { next(err); }
};

// Admin list includes unpublished videos; public listing deliberately does not.
exports.adminGetAllContent = async (req, res, next) => {
  try {
    const { isPublished, category, region } = req.query;
    const filter = {};
    if (isPublished !== undefined) filter.isPublished = isPublished === "true";
    if (category) filter.category = String(category);
    if (region) filter.region = ciContains(region);

    const p = pageOf(req.query, 50);
    const [items, total] = await Promise.all([
      Content.find(filter).sort({ createdAt: -1, _id: 1 }).skip(p.skip).limit(p.limit),
      Content.countDocuments(filter),
    ]);
    paged(res, items, total, p);
  } catch (err) { next(err); }
};

exports.uploadContent = async (req, res, next) => {
  try {
    const body = req.body;
    const thumbnailUrl = req.files?.thumbnail?.[0]?.path;

    // Large videos go browser → Cloudinary directly (signed); we only accept + VERIFY the public_id.
    // A video streamed through the server (≤100 MB) is still accepted for backwards compatibility.
    let videoUrl = req.files?.video?.[0]?.path;
    let videoPublicId = req.files?.video?.[0]?.publicId;
    let duration = body.duration;
    if (!videoUrl && body.videoPublicId) {
      const v = await verifyDirectVideo(body.videoPublicId);
      videoUrl = v.videoUrl; videoPublicId = v.publicId; duration = duration || v.duration;
    }
    if (!videoUrl) return res.status(400).json({ success: false, message: "Video file is required." });

    const content = await Content.create({
      uploadedBy: req.user._id,
      title: body.title,
      description: body.description,
      category: body.category,
      region: body.region,
      videoUrl,
      videoPublicId,
      thumbnailUrl,
      duration,
      tags: asList(body.tags, "tags"),
      isPublished: asBool(body.isPublished),
    });
    res.status(201).json({ success: true, message: "Content uploaded.", data: content });
  } catch (err) { next(err); }
};

exports.updateContent = async (req, res, next) => {
  try {
    const body = req.body;
    const update = {};
    ["title", "description", "category", "region", "isPublished"].forEach((k) => {
      if (body[k] !== undefined) update[k] = k === "isPublished" ? asBool(body[k]) : body[k];
    });
    if (body.tags) update.tags = asList(body.tags, "tags");
    if (req.files?.thumbnail?.[0]) update.thumbnailUrl = req.files.thumbnail[0].path;

    const item = await Content.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: "Content not found." });
    res.json({ success: true, message: "Content updated.", data: item });
  } catch (err) { next(err); }
};

exports.deleteContent = async (req, res, next) => {
  try {
    const item = await Content.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Content not found." });
    // Free the Cloudinary storage quota (never blocks or fails the response).
    deleteAsset(item.videoPublicId || extractPublicId(item.videoUrl), "video");
    res.json({ success: true, message: "Content deleted." });
  } catch (err) { next(err); }
};
