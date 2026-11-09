// Asks for your Anthropic API key (input hidden) and saves it as ANTHROPIC_API_KEY in .env.
// Usage: npm run set-key
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import readline from "node:readline";

if (!existsSync(".env")) {
  console.error("No .env file found. Run `npm run setup` first.");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
rl._writeToOutput = (text) => {
  if (!muted) process.stdout.write(text);
};

rl.question("Paste your Anthropic API key and press Enter (it won't be shown): ", (answer) => {
  rl.close();
  process.stdout.write("\n");
  const key = answer.trim().replace(/^["']|["']$/g, "");
  if (!key) {
    console.error("No key entered. Nothing changed.");
    process.exit(1);
  }
  if (!key.startsWith("sk-ant-")) console.warn("Note: Anthropic API keys usually start with sk-ant-. Saving it anyway.");

  const env = readFileSync(".env", "utf8");
  const line = `ANTHROPIC_API_KEY="${key}"`;
  const next = /^ANTHROPIC_API_KEY=.*$/m.test(env)
    ? env.replace(/^ANTHROPIC_API_KEY=.*$/m, line)
    : `${env.trimEnd()}\n${line}\n`;
  writeFileSync(".env", next);
  console.log(`Saved to .env (${key.length} characters). Restart the dev server to use it.`);
});
muted = true;
