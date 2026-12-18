// Builds the app against the website running on this PC (http://localhost:3000)
// and copies it into the Android project. Then run it from Android Studio, or
// `npx cap run android`.
import { spawnSync } from "node:child_process";

const run = (cmd, args, env = {}) => {
  const result = spawnSync(cmd, args, { stdio: "inherit", shell: true, env: { ...process.env, ...env } });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run("npm", ["run", "data"]);
run("npx", ["tsc", "--noEmit"]);
run("npx", ["vite", "build", "--mode", "devserver"]);
run("npx", ["cap", "sync", "android"], { CAP_LOCAL: "1" });
