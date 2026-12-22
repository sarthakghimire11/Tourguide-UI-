import api from "../../../lib/axios";

export const paymentAPI = {
  initiate: (bookingId) => api.post("/payment/initiate", { bookingId }),
};
