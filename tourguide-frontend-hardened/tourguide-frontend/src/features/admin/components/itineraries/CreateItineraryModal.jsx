import { useState } from "react";
import { Modal, Input, Select, Textarea, Button } from "../../../../components/ui";

export default function CreateItineraryModal({
   open, onClose, onSubmit, submitting })
    {
  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    onSubmit(fd);
  };

  return (
    <Modal open={open}
     onClose={onClose}
      title="Create Itinerary" maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input  label="Title *"   name="title"      required />
        <Select label="Region *"  name="region"     required>
          {[
            "Kathmandu",
            "Solukhumbu",
            "Kaski",
            "Mustang",
            "Manang",
            "Dolpa",
            "Humla"
          ].map(r =>
            <option key={r} value={r}>{r}</option>
          )}
        </Select>
        <Select label ="Type *" name="type" required>
          {["trek","tour","expedition","mountaineering", "hike","cultural"].map(t =>
            <option key={t} value={t} className="capitalize">{t}</option>
          )}
        </Select>
        <Select label="Difficulty" name="difficulty">
          {["easy","moderate","challenging","extreme"].map(d =>
            <option key={d} value={d} className="capitalize">{d}</option>
          )}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Duration (days)" name="duration" type="number" min="1"/>
          <Input label="Max elevation (m)" name="maxElevation" type="number"/>
        </div>
        <Textarea label="Overview" name="overview" rows={3}/>
        <div>
          <label className="label">Cover image</label>
          <input type="file" name="coverImage" accept="image/*"
            className="input-field file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm"/>
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-sm">
          <input type="checkbox" name="isPublished" value="true" className="accent-peak-600"/>
          Publish immediately
        </label>
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" loading={submitting} className="flex-1">Create</Button>
        </div>
      </form>
    </Modal>
  );
}
