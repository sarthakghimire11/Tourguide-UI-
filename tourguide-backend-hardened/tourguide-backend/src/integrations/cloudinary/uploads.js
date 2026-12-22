const { profileUpload, galleryUpload } = require("./uploads/images");
const { documentUpload } = require("./uploads/documents");
const { videoUpload } = require("./uploads/videos");

const hotelUpload     = galleryUpload("tourguide/hotels");
const transportUpload = galleryUpload("tourguide/transport");
const rentalUpload    = galleryUpload("tourguide/rentals");
// Guide profile photo is public; degree/certificate images are verification documents → private.
const guideUpload     = profileUpload("tourguide/guides", { privateFields: ["degreeImages"] });
const guidePostUpload = galleryUpload("tourguide/guide-posts");
const contentUpload   = videoUpload("tourguide/content");
const itineraryUpload = galleryUpload("tourguide/itineraries");

// Professional verification documents (citizenship / business registration / office photo) — private.
const upload = documentUpload("tourguide/professional-docs");

module.exports = {
  hotelUpload, transportUpload, rentalUpload,
  guideUpload, guidePostUpload, contentUpload, itineraryUpload,
  upload,
};
