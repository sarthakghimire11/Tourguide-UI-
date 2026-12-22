import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { AuthProvider }   from "../context/AuthContext";
import { SocketProvider } from "../context/SocketContext";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

export default function Providers({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SocketProvider>
          <Toaster position="top-right"
            toastOptions={{ duration: 3500, style: { fontFamily: "Inter, sans-serif" } }} />
          {children}
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
