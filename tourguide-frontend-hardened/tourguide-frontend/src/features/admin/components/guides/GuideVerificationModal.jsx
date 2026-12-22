import { useState } from "react";
import { Modal, Button, Textarea } from "../../../../components/ui";

export default function GuideVerificationModal({ guide, onDecide, onClose }) {
  const [note, setNote]       = useState("");
  const [showReject, setShowReject] = useState(false);
  if (!guide) return null;

  return (
    <Modal open title={`Verify: ${guide.fullName}`} onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-3 text-sm mb-5">
        <p><span className="text-earth-400">Experience: </span>{guide.experience?.years} yrs</p>
        <p><span className="text-earth-400">Languages: </span>{guide.languages?.join(", ")}</p>
        <p><span className="text-earth-400">Specializations: </span>{guide.specializations?.join(", ")}</p>
        {guide.degreeImages?.length > 0 && (
          <div>
            <p className="text-earth-400 mb-1">Degree documents:</p>
            <div className="grid grid-cols-3 gap-2">
              {guide.degreeImages.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                  <img src={url} alt="" className="rounded-lg w-full h-20 object-cover"/>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {showReject ? (
        <>
          <Textarea label="Note (shown to guide)" value={note} onChange={e => setNote(e.target.value)} rows={2}
            placeholder="e.g. Degree image is blurry, please re-upload..."/>
          <div className="flex gap-3 mt-3">
            <Button variant="secondary" className="flex-1" onClick={() => setShowReject(false)}>Back</Button>
            <Button variant="danger" className="flex-1" onClick={() => onDecide(guide._id, "rejected", note)}>Confirm</Button>
          </div>
        </>
      ) : (
        <div className="flex gap-3">
          {!guide.isVerified && <Button className="flex-1" onClick={() => onDecide(guide._id, "verified")}>✅ Verify</Button>}
          <Button variant="danger" className="flex-1" onClick={() => setShowReject(true)}>
            {guide.isVerified ? "Un-verify" : "❌ Reject"}
          </Button>
        </div>
      )}
    </Modal>
  );
}
