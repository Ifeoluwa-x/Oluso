import { writeFileSync, mkdirSync } from "node:fs";
import { answerKeyHash, startTestbed } from "./testbed.ts";
import type { Split } from "./variants.ts";

const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
const port = Number(process.env.TESTBED_PORT ?? 54321);
const splitArg = process.argv.find((arg) => arg.startsWith("--split="))?.slice(8);
const splits = splitArg ? (splitArg.split(",") as Split[]) : undefined;

const testbed = await startTestbed({ adminUrl, port, splits });
mkdirSync("results", { recursive: true });
writeFileSync("results/testbed-apps.json", JSON.stringify(testbed.apps, null, 2));
console.log(`Testbed running on port ${port} with ${testbed.apps.length} apps.`);
console.log(`Answer key entries: ${testbed.answerKey.length}, SHA-256 ${answerKeyHash(testbed.answerKey)}`);
console.log(`Add to /etc/hosts or use the evaluation harness: 127.0.0.1 ${testbed.apps[0]?.domain}`);

const stop = async () => {
  await testbed.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
