import { useState } from "react";
import { FileText, Download, ZoomIn, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Modal, Button, Textarea } from "../../../../components/ui";

// Signed private-download URLs may not end in .pdf; also check query params.
const isPdf = (url = "") => /\.pdf(\?|$)/i.test(url) || /[?&]format=pdf(&|$)/i.test(url) || /[?&]public_id=[^&]*\.pdf(&|$)/i.test(url);

const DOCUMENT_FIELDS = [
  { key: "citizenshipDoc",    label: "Citizenship document" },
  { key: "officeImage",       label: "Office image" },
  { key: "businessRegImage",  label: "Business registration" },
];

export default function ProfessionalReviewModal({ professional: pro, onReview, onClose }) {
  const [reason, setReason]         = useState("");
  const [showReject, setShowReject] = useState(false);
  const [lightbox, setLightbox]     = useState(null); // { images, index }
  if (!pro) return null;

  const details = pro.professionalDetails || {};
  const docs = DOCUMENT_FIELDS
    .map(f => ({ ...f, url: details[f.key] }))
    .filter(d => d.url);

  const imageDocs = docs.filter(d => !isPdf(d.url));

  return (
    <Modal open title={`Review — ${pro.firstName} ${pro.lastName}`} onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-earth-400">Role</span><p className="font-medium capitalize">{pro.role}</p></div>
          <div><span className="text-earth-400">Email</span><p className="font-medium">{pro.email}</p></div>
          {details.panNumber && (
            <div><span className="text-earth-400">PAN</span><p className="font-medium">{details.panNumber}</p></div>
          )}
        </div>

        {/* Uploaded documents*/}
        <div>
          <p className="text-xs font-semibold text-earth-500 uppercase tracking-wide mb-2">
            Uploaded documents ({docs.length})
          </p>

          {!docs.length ? (
            <p className="text-sm text-earth-400">No documents on file.</p>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {docs.map((doc) => (
                <div key={doc.key} className="group relative rounded-xl border border-earth-100 overflow-hidden">
                  {isPdf(doc.url) ? (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center gap-2 h-28 bg-earth-50 hover:bg-earth-100 transition-colors">
                      <FileText size={26} className="text-earth-400" />
                      <span className="text-xs text-earth-500">Open PDF</span>
                    </a>
                  ) : (
                    <button
                      onClick={() => setLightbox({ images: imageDocs, index: imageDocs.findIndex(d => d.key === doc.key) })}
                      className="relative h-28 w-full block">
                      <img src={doc.url} alt={doc.label} className="h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                        <ZoomIn size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </button>
                  )}
                  <div className="flex items-center justify-between px-2 py-1.5 bg-white border-t border-earth-100">
                    <span className="text-[11px] text-earth-500 truncate">{doc.label}</span>
                    <a href={doc.url} download target="_blank" rel="noopener noreferrer"
                      className="text-earth-400 hover:text-peak-600 shrink-0 ml-1">
                      <Download size={13} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {showReject ? (
          <>
            <Textarea label="Rejection reason" value={reason} onChange={e => setReason(e.target.value)} rows={3}
              placeholder="Explain why (shown to applicant)..."/>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowReject(false)}>Back</Button>
              <Button variant="danger" className="flex-1" onClick={() => onReview(pro._id, "rejected", reason)}>Confirm rejection</Button>
            </div>
          </>
        ) : (
          <div className="flex gap-3">
            <Button className="flex-1" onClick={() => onReview(pro._id, "approved")}>✅ Approve</Button>
            <Button variant="danger" className="flex-1" onClick={() => setShowReject(true)}>❌ Reject</Button>
          </div>
        )}
      </div>

      {/* Lightbox for image document*/}
      {lightbox && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}>
          <button onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 text-white/70 hover:text-white p-2 bg-black/40 rounded-full">
            <X size={20} />
          </button>
          {lightbox.images.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setLightbox(l => ({ ...l, index: (l.index - 1 + l.images.length) % l.images.length })); }}
                className="absolute left-4 text-white/70 hover:text-white p-3 bg-black/40 rounded-full">
                <ChevronLeft size={22} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setLightbox(l => ({ ...l, index: (l.index + 1) % l.images.length })); }}
                className="absolute right-4 text-white/70 hover:text-white p-3 bg-black/40 rounded-full">
                <ChevronRight size={22} />
              </button>
            </>
          )}
          <img
            src={lightbox.images[lightbox.index]?.url}
            alt={lightbox.images[lightbox.index]?.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
          />
          <p className="absolute bottom-5 text-white/70 text-sm">
            {lightbox.images[lightbox.index]?.label}
          </p>
        </div>
      )}
    </Modal>
  );
}
