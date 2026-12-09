// Test isolated SQLite and preview Turso storage without exposing credentials.
const { spawnSync } = require("node:child_process");
const preview = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feature/audiencias-em-directo";
if (process.env.AUDIENCIAS_LIVE_ENABLED !== "true" || (!preview && process.env.VERCEL_ENV !== "production")) process.exit(0);
const required = ["MYSQL_TURSO_DATABASE_URL", "MYSQL_TURSO_AUTH_TOKEN", "AUDIENCIAS_LIVE_NAMESPACE", "AUDIENCIAS_DRAIN_SECRET", "VERCEL_ANALYTICS_PROJECT_ID", "VERCEL_ANALYTICS_TEAM_ID"];
if (required.some(key => !process.env[key]?.trim())) {
  console.error("AUDIENCIAS_LIVE CONFIG_MISSING");
  process.exit(1);
}
function run(live) {
  const result = spawnSync(process.execPath, ["node_modules/jest/bin/jest.js", "--runInBand", "--runTestsByPath", "src/services/audiencias-live.test.ts"], {
    stdio: "inherit", env: { ...process.env, AUDIENCIAS_LIVE_STORAGE_TEST: String(live) },
  });
  if (result.status !== 0) process.exit(1);
}
run(false);
console.log("AUDIENCIAS_LIVE SQLITE_TESTS_OK");
if (preview) { run(true); console.log("AUDIENCIAS_LIVE TURSO_INTEGRATION_OK"); }
