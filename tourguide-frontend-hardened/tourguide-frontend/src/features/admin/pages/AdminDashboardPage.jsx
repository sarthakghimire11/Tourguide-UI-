import { useState } from "react";

// Layout
import AdminSidebar  from "../components/AdminSidebar";
import AdminHeader   from "../components/AdminHeader";
import AdminStatCard from "../components/AdminStatCard";

// Professionals
import ProfessionalTable        from "../components/professionals/ProfessionalTable";
import ProfessionalReviewModal  from "../components/professionals/ProfessionalReviewModal";
import { useAdminProfessionals } from "../hooks/useAdminProfessionals";

// Bookings
import BookingTable         from "../components/bookings/BookingTable";
import BookingFilters       from "../components/bookings/BookingFilters";
import BookingDetailsModal  from "../components/bookings/BookingDetailsModal";
import { useAdminBookings } from "../hooks/useAdminBookings";

// Guides
import GuideVerificationTable from "../components/guides/GuideVerificationTable";
import GuideVerificationModal from "../components/guides/GuideVerificationModal";
import { useAdminGuides }     from "../hooks/useAdminGuides";

// Itineraries
import ItineraryTable       from "../components/itineraries/ItineraryTable";
import CreateItineraryModal from "../components/itineraries/CreateItineraryModal";
import LocalUpdateModal     from "../components/itineraries/LocalUpdateModal";
import { useAdminItineraries } from "../hooks/useAdminItineraries";

// Content
import ContentGrid        from "../components/content/ContentGrid";
import UploadContentModal from "../components/content/UploadContentModal";
import { useAdminContent } from "../hooks/useAdminContent";

// Live Reports
import LiveReportTable     from "../components/live-reports/LiveReportTable";
import LiveReportEditModal from "../components/live-reports/LiveReportEditModal";
import { useAdminLiveReports } from "../hooks/useAdminLiveReports";

import { Button } from "../../../components/ui";

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState("professionals");

  const profHook    = useAdminProfessionals();
  const bookHook    = useAdminBookings();
  const guideHook   = useAdminGuides();
  const itinHook    = useAdminItineraries();
  const contentHook = useAdminContent();
  const reportHook  = useAdminLiveReports();

  const pendingCount = profHook.professionals.length;

  return (
    <div className="flex h-screen bg-earth-50 overflow-hidden">
      <AdminSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader activeTab={activeTab} />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <AdminStatCard label="Pending Approvals" value={pendingCount}              icon="👤" color={pendingCount > 0 ? "amber" : "green"} />
            <AdminStatCard label="Total Bookings"    value={bookHook.bookings.length}  icon="📋" color="peak" />
            <AdminStatCard label="Live Reports"      value={reportHook.reports.length} icon="🔴" color="red" />
            <AdminStatCard label="Content Videos"    value={contentHook.content.length} icon="🎬" color="peak" />
          </div>

        
          {activeTab === "professionals" && (
            <>
              <div className="flex gap-2 mb-5">
                {["pending","approved","rejected"].map(s => (
                  <button key={s} onClick={() => profHook.setView(s)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${profHook.view === s ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
                    {s}
                  </button>
                ))}
              </div>
              <ProfessionalTable
                professionals={profHook.professionals}
                isLoading={profHook.isLoading}
                onReview={profHook.setReviewing}
              />
              <ProfessionalReviewModal
                professional={profHook.reviewing}
                onReview={profHook.review}
                onClose={() => profHook.setReviewing(null)}
              />
            </>
          )}

          
          {activeTab === "bookings" && (
            <>
              <BookingFilters filters={bookHook.filters} onChange={bookHook.setFilters} />
              <BookingTable
                bookings={bookHook.bookings}
                isLoading={bookHook.isLoading}
                onSelect={bookHook.setSelected}
              />
              <BookingDetailsModal booking={bookHook.selected} onClose={() => bookHook.setSelected(null)} />
            </>
          )}

          
          {activeTab === "guides" && (
            <>
              <div className="flex gap-2 mb-5">
                {[{ key:"false", label:"Pending" }, { key:"true", label:"Verified" }].map(v => (
                  <button key={v.key} onClick={() => guideHook.setView(v.key)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${guideHook.view === v.key ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
                    {v.label}
                  </button>
                ))}
              </div>
              <GuideVerificationTable
                guides={guideHook.guides}
                isLoading={guideHook.isLoading}
                onSelect={guideHook.setSelected}
              />
              <GuideVerificationModal
                guide={guideHook.selected}
                onDecide={guideHook.decide}
                onClose={() => guideHook.setSelected(null)}
              />
            </>
          )}

          
          {activeTab === "itineraries" && (
            <>
              <div className="flex justify-end mb-4">
                <Button onClick={() => itinHook.setShowCreate(true)}>+ Create Itinerary</Button>
              </div>
              <ItineraryTable
                itineraries={itinHook.itineraries}
                isLoading={itinHook.isLoading}
                onTogglePublish={itinHook.togglePublish}
                onAddUpdate={itinHook.setUpdateTarget}
              />
              <CreateItineraryModal
                open={itinHook.showCreate}
                onClose={() => itinHook.setShowCreate(false)}
                onSubmit={itinHook.create}
                submitting={itinHook.submitting}
              />
              <LocalUpdateModal
                itinerary={itinHook.updateTarget}
                onClose={() => itinHook.setUpdateTarget(null)}
                onSubmit={itinHook.addLocalUpdate}
              />
            </>
          )}

         
          {activeTab === "content" && (
            <>
              <div className="flex justify-end mb-4">
                <Button onClick={() => contentHook.setShowUpload(true)}>+ Upload Content</Button>
              </div>
              <ContentGrid
                content={contentHook.content}
                isLoading={contentHook.isLoading}
                onDelete={contentHook.remove}
              />
              <UploadContentModal
                open={contentHook.showUpload}
                onClose={() => contentHook.setShowUpload(false)}
                onSubmit={contentHook.upload}
                uploading={contentHook.uploading}
                progress={contentHook.progress}
              />
            </>
          )}

         
          {activeTab === "live-reports" && (
            <>
              <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
                <span className="text-xs text-earth-400">auto-refreshes every 15s</span>
                <Button variant="secondary" size="sm" onClick={() => reportHook.refetch()}>
                  Refresh now
                </Button>
              </div>

              <div className="flex flex-wrap gap-3 mb-5 p-4 bg-white rounded-2xl border border-earth-100">
                <select
                  value={reportHook.statusFilter}
                  onChange={(e) => reportHook.setStatusFilter(e.target.value)}
                  className="input-field flex-1 min-w-40"
                >
                  <option value="">All statuses</option>
                  <option value="pending">Pending review</option>
                  <option value="published">Published</option>
                  <option value="takendown">Taken down</option>
                </select>

                <select
                  value={reportHook.keywordFilter}
                  onChange={(e) => reportHook.setKeywordFilter(e.target.value)}
                  className="input-field flex-1 min-w-40"
                >
                  <option value="">All keywords</option>
                  <option value="weather">Weather</option>
                  <option value="seasonal">Seasonal</option>
                  <option value="accidental">Accidental</option>
                  <option value="road_conditions">Road conditions</option>
                  <option value="accommodation">Accommodation</option>
                  <option value="cultural">Cultural</option>
                  <option value="natural">Natural</option>
                  <option value="rescue">Rescue</option>
                  <option value="health">Health</option>
                  <option value="awareness">Awareness</option>
                  <option value="promotional">Promotional</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <LiveReportTable
                reports={reportHook.reports}
                isLoading={reportHook.isLoading}
                onPublish={reportHook.publish}
                onTakedown={reportHook.takedown}
                onEdit={reportHook.setEditing}
              />

              <LiveReportEditModal
                report={reportHook.editing}
                onClose={() => {
                  reportHook.setEditing(null);
                  reportHook.refetch();
                }}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

