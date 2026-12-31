// Set VITE_BACKEND_URL when building for the internet. Without it, the app uses your own PC.
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000").replace(/\/$/, "");
