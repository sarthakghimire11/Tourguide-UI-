/**
 * adminService — business helpers for the admin UI layer.
 * Wraps API calls with error handling and transformation.
 */
import { adminAPI } from "../api/admin.api";

export const approvePartner   = (id)          => adminAPI.reviewProfessional(id, { approved: true });
export const rejectPartner    = (id, reason)  => adminAPI.reviewProfessional(id, { approved: false, reason });
export const publishItinerary = (id)          => adminAPI.togglePublish(id);
export const unpublishItinerary= (id)         => adminAPI.togglePublish(id);
export const verifyReport     = (id)          => adminAPI.verifyReport(id);
export const removeReport     = (id)          => adminAPI.deleteReport(id);
