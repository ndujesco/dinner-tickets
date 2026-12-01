import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import net from "node:net";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { MongoClient } from "mongodb";
import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";

const root = process.cwd();
const scratch = await fs.mkdtemp(
  path.join(os.tmpdir(), "december-system-test-"),
);
await fs.mkdir(path.join(scratch, "db"));
const freePort = async () => {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
};
const [mongoPort, smtpPort, controlPort, appPort] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const databaseName = `december_test_${Date.now()}`;
const plainMongoUri = `mongodb://127.0.0.1:${mongoPort}/${databaseName}`;
const mongoUri = `mongodb://harness:local-harness-password@127.0.0.1:${mongoPort}/${databaseName}?authSource=admin`;
const appMongoUri = `mongodb://app:local-app-password@127.0.0.1:${mongoPort}/${databaseName}?authSource=admin`;
let bootstrapped = false;
let mongo, client, app;
let messages = [],
  rejectRecipients = [],
  rejectAuth = false;
let activeMail = 0;
const children = [];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const spawnLogged = (command, args, filename, env = process.env) => {
  const child = spawn(command, args, {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  const log = fs.open(path.join(scratch, filename), "a");
  const write = async (chunk) => {
    const handle = await log;
    await handle.write(chunk).catch(() => {});
  };
  child.stdout.on("data", write);
  child.stderr.on("data", write);
  child.on("error", (error) => console.error(`${command}: ${error.message}`));
  child.on("close", async () => {
    (await log).close().catch(() => {});
  });
  return child;
};
async function stop(child) {
  if (!child || child.exitCode !== null) return;
  const ended = once(child, "exit").catch(() => {});
  child.kill("SIGTERM");
  await Promise.race([ended, delay(4000)]);
  if (child.exitCode === null) {
    child.kill("SIGKILL");
    await ended;
  }
}
async function startMongo() {
  mongo = spawnLogged(
    process.env.MONGOD_BINARY || "mongod",
    [
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(mongoPort),
      "--dbpath",
      path.join(scratch, "db"),
      "--auth",
      "--wiredTigerCacheSizeGB",
      "0.25",
      "--setParameter",
      "enableTestCommands=1",
      "--quiet",
    ],
    "mongo.log",
  );
  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = new MongoClient(bootstrapped ? mongoUri : plainMongoUri, {
      serverSelectionTimeoutMS: 250,
    });
    try {
      await candidate.connect();
      if (!bootstrapped) {
        await candidate
          .db("admin")
          .command({
            createUser: "harness",
            pwd: "local-harness-password",
            roles: ["root"],
          });
        await candidate.close();
        bootstrapped = true;
        client = new MongoClient(mongoUri);
        await client.connect();
        await client
          .db("admin")
          .command({
            createUser: "app",
            pwd: "local-app-password",
            roles: [{ role: "readWrite", db: databaseName }],
          });
      } else client = candidate;
      return;
    } catch {
      await candidate.close();
      await delay(150);
    }
  }
  throw new Error(`Temporary MongoDB did not start. See ${scratch}/mongo.log`);
}
const smtp = new SMTPServer({
  disabledCommands: ["STARTTLS"],
  allowInsecureAuth: true,
  logger: false,
  onAuth(auth, session, callback) {
    void session;
    if (rejectAuth) {
      const error = new Error("Test authentication failure");
      error.responseCode = 535;
      callback(error);
    } else callback(null, { user: auth.username });
  },
  onRcptTo(address, session, callback) {
    void session;
    if (rejectRecipients.includes(address.address)) {
      const error = new Error("Test recipient rejection");
      error.responseCode = 550;
      callback(error);
    } else callback();
  },
  onData(stream, session, callback) {
    activeMail++;
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", async () => {
      try {
        const parsed = await simpleParser(Buffer.concat(chunks));
        messages.push({
          subject: parsed.subject,
          to: session.envelope.rcptTo.map((value) => value.address),
          from: parsed.from?.text,
          html: parsed.html,
          text: parsed.text,
          attachments: parsed.attachments.map((value) => ({
            filename: value.filename,
            contentType: value.contentType,
            size: value.size,
            cid: value.cid,
          })),
        });
        callback();
      } catch (error) {
        callback(error);
      } finally {
        activeMail--;
      }
    });
  },
});
const control = http.createServer(async (request, response) => {
  try {
    let body = "";
    for await (const chunk of request) body += chunk;
    const data = body ? JSON.parse(body) : {};
    let result = { ok: true };
    if (request.url === "/messages") result = { messages, activeMail };
    else if (request.url === "/reset") {
      if (!databaseName.startsWith("december_test_"))
        throw new Error("Unsafe test database");
      await client
        .db()
        .collection("guests_december_unscripted_2026")
        .deleteMany({});
      await client
        .db("admin")
        .command({ configureFailPoint: "failCommand", mode: "off" });
      messages = [];
      rejectRecipients = [];
      rejectAuth = false;
    } else if (request.url === "/smtp") {
      rejectRecipients = data.rejectRecipients || [];
      rejectAuth = !!data.rejectAuth;
    } else if (request.url === "/database/stop") {
      await client.close();
      await stop(mongo);
    } else if (request.url === "/database/start") await startMongo();
    else if (request.url === "/database/fail")
      await client
        .db("admin")
        .command({
          configureFailPoint: "failCommand",
          mode: { times: data.times || 1 },
          data: {
            failCommands: data.commands || ["find"],
            errorCode: data.code || 13,
            ...(data.code === 11000
              ? {
                  errorExtraInfo: {
                    keyPattern: { code: 1 },
                    keyValue: { code: "TEST" },
                  },
                }
              : {}),
          },
        });
    else if (request.url !== "/messages") {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(result));
  } catch (error) {
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: error.message }));
  }
});
const testEnvironment = {
  ...process.env,
  NODE_ENV: "production",
  APP_URL: `http://127.0.0.1:${appPort}`,
  MONGODB_URI: appMongoUri,
  ADMIN_PASSWORD: "isolated-system-test-password",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(smtpPort),
  SMTP_USER: "sender@example.test",
  SMTP_PASS: "local-test-only",
  MAIL_FROM: "December Unscripted <sender@example.test>",
  TEST_APP_URL: `http://127.0.0.1:${appPort}`,
  TEST_CONTROL_URL: `http://127.0.0.1:${controlPort}`,
  TEST_MONGODB_URI: mongoUri,
};
try {
  await startMongo();
  await new Promise((resolve) => smtp.listen(smtpPort, "127.0.0.1", resolve));
  control.listen(controlPort, "127.0.0.1");
  await once(control, "listening");
  console.log(
    "Test services: real temporary MongoDB, local SMTP capture, production Next server.",
  );
  console.log(`Artifacts: ${scratch}`);
  const build = spawnLogged(
    process.execPath,
    ["node_modules/next/dist/bin/next", "build"],
    "build.log",
    testEnvironment,
  );
  const [buildCode] = await once(build, "exit");
  if (buildCode !== 0)
    throw new Error(`Test build failed. See ${scratch}/build.log`);
  app = spawnLogged(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(appPort),
    ],
    "app.log",
    testEnvironment,
  );
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await fetch(`${testEnvironment.TEST_APP_URL}/login`);
      if (response.ok) break;
    } catch {}
    if (attempt === 99) throw new Error("Test web server did not start");
    await delay(150);
  }
  const assets = spawn(process.execPath, ["scripts/check-runtime-assets.mjs"], {
    cwd: root,
    env: testEnvironment,
    stdio: "inherit",
  });
  const [assetCode] = await once(assets, "exit");
  if (assetCode !== 0) throw new Error("Native deployment asset check failed");
  const tests = spawn(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
    { cwd: root, env: testEnvironment, stdio: "inherit" },
  );
  const [code] = await once(tests, "exit");
  process.exitCode = code || 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await stop(app);
  await client?.close().catch(() => {});
  await stop(mongo);
  await new Promise((resolve) => smtp.close(resolve));
  control.closeAllConnections();
  await new Promise((resolve) => control.close(resolve));
  for (const child of children) if (child.exitCode === null) await stop(child);
}
