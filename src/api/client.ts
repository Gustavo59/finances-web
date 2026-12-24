import axios from "axios";

// 127.0.0.1, not localhost: the API only listens on IPv4, and the browser tries
// localhost's IPv6 address first, waiting ~300 ms on every new connection.
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8093/api/v1",
});
