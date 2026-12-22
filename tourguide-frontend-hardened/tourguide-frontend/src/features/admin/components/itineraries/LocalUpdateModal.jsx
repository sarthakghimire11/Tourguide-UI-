import { Modal, Input, Textarea, Button } from "../../../../components/ui";
import { useState } from "react";

export default function LocalUpdateModal({ itinerary, onClose, onSubmit }) {
  const [loading, setLoading] = useState(false);
  if (!itinerary) return null;

  const handle = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    setLoading(true);
    await onSubmit(itinerary._id, data);
    setLoading(false);
  };

  return (
    <Modal open title={`Update: ${itinerary.title}`} onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={handle} className="space-y-3">
        <Input label="Weather" name="weather" placeholder="e.g. Clear skies"/>
        <Input label="Road condition" name="roadCondition" placeholder="e.g. Good"/>
        <Input label="Trail condition" name="trailCondition" placeholder="e.g. Dry"/>
        <Textarea label="Note" name="note" rows={2}/>
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" loading={loading} className="flex-1">Post update</Button>
        </div>
      </form>
    </Modal>
  );
}
