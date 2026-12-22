import { Modal, Input, Select, Button } from "../../../../components/ui";
import toast from "react-hot-toast";

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB (Cloudinary free-plan video limit)
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

// Matches the backend Content.category enum.
const CATEGORIES = [
  ["itinerary-guide",      "Itinerary guide"],
  ["destination-highlight","Destination highlight"],
  ["safety-tips",          "Safety tips"],
  ["gear-review",          "Gear review"],
  ["cultural",             "Cultural"],
];

export default function UploadContentModal({ open, onClose, onSubmit, uploading, progress = 0 }) {
  const handle = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const video = fd.get("video");
    if (!video || !video.size) { toast.error("Choose a video file."); return; }
    if (!VIDEO_TYPES.includes(video.type)) { toast.error("Video must be MP4, MOV or WebM."); return; }
    if (video.size > MAX_VIDEO_BYTES) { toast.error("Video is larger than 100 MB."); return; }
    const thumb = fd.get("thumbnail");
    if (thumb && thumb.size && !thumb.type.startsWith("image/")) { toast.error("Thumbnail must be an image."); return; }
    onSubmit(fd);
  };
  return (
    <Modal open={open} onClose={uploading ? () => {} : onClose} title="Upload Content" maxWidth="max-w-md">
      <form onSubmit={handle} className="space-y-4">
        <Input  label="Title *"  name="title" required/>
        <Select label="Category *" name="category" required>
          {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <div>
          <label className="label">Video file * (MP4, MOV or WebM, up to 100 MB)</label>
          <input type="file" name="video" accept="video/mp4,video/quicktime,video/webm" required
            className="input-field file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm"/>
        </div>
        <div>
          <label className="label">Thumbnail</label>
          <input type="file" name="thumbnail" accept="image/*"
            className="input-field file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-earth-100 file:text-sm"/>
        </div>
        <label className="flex items-center gap-2 text-sm text-earth-700">
          <input type="checkbox" name="isPublished" value="true" defaultChecked /> Publish immediately
        </label>
        {uploading && (
          <div>
            <div className="h-2 bg-earth-100 rounded-full overflow-hidden">
              <div className="h-full bg-peak-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-earth-500 mt-1">{progress < 100 ? `Uploading video… ${progress}%` : "Saving…"}</p>
          </div>
        )}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={uploading} className="flex-1">Cancel</Button>
          <Button type="submit" loading={uploading} className="flex-1">Upload</Button>
        </div>
      </form>
    </Modal>
  );
}
