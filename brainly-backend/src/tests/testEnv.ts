// Import this first. The API tests write to the database, so they only run on a separate one:
// set TEST_DATABASE_URL to a Neon branch or a local Postgres, never to the real database.
export const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;
process.env.JWT_SECRET ??= "only-for-tests-0123456789-0123456789";
process.env.GEMINI_API_KEY = ""; // no real AI calls, and the worker stays off
export const skip = testDatabase ? false : "TEST_DATABASE_URL is not set";
