import "dotenv/config";

function loadJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
        console.error("JWT_SECRET is missing or shorter than 32 characters. Add it to brainly-backend/.env");
        process.exit(1);
    }
    return secret;
}

export const PORT = Number(process.env.PORT) || 3000;

// Websites that may call this API, separated by commas
export const CORS_ORIGINS = (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",").map((origin) => origin.trim().replace(/\/$/, "")).filter(Boolean);

// How many proxies stand in front of the server. Hosts such as Render have one. If this is
// wrong, the login limit counts all visitors as one, or can be dodged with a fake address.
export const TRUST_PROXY = Number(process.env.TRUST_PROXY) || 0;

export const JWT_SECRET = loadJwtSecret();
export const JWT_EXPIRES_IN = "7d";
