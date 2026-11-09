// Creates .env from .env.example with a fresh SESSION_SECRET, if .env does not exist yet,
// then checks that the database connection strings have been filled in.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env")) {
  console.log(".env already exists, leaving it alone.");
} else {
  const secret = randomBytes(32).toString("base64url");
  const env = readFileSync(".env.example", "utf8").replace('SESSION_SECRET=""', `SESSION_SECRET="${secret}"`);
  writeFileSync(".env", env);
  console.log("Created .env with a new SESSION_SECRET.");
}

const env = readFileSync(".env", "utf8");
const value = (name) => env.match(new RegExp(`^${name}="?([^"\\n]*)"?`, "m"))?.[1] ?? "";
const missing = ["DATABASE_URL", "DIRECT_URL"].filter((name) => {
  const v = value(name);
  return !v.startsWith("postgres") || /PASTE_|PROJECT_REF|YOUR_PASSWORD/.test(v);
});
if (missing.length) {
  console.error(
    `\nAlmost there: put your Supabase connection strings in .env (${missing.join(" and ")}), then run npm run setup again.\nSee DEPLOY.md, step 1, for where to find them.`,
  );
  process.exit(1);
}
