const http = require("http");
const { Server } = require("socket.io");
const config = require("./config/env");
const logger = require("./shared/utils/logger");

// Fail fast (before opening any port) when production configuration is unsafe/incomplete.
const problems = config.validate();
if (problems.length) {
  for (const p of problems) logger.error(`Configuration problem: ${p}`);
  logger.error("Refusing to start. Fix the environment variables above (see .env.example).");
  process.exit(1);
}

const app = require("./app/app");
const connectDB = require("./config/database");
const { disconnectDB } = require("./config/database");
const setupSocket = require("./app/socket");
const bookingExpiry = require("./jobs/bookingExpiry");
const { ensureIndexes } = require("./config/indexes");

require("./integrations/email");

let httpServer;
let io;
let shuttingDown = false;

async function start() {
  await connectDB();
  await ensureIndexes();

  httpServer = http.createServer(app);
  // Render's proxy idles keep-alive sockets at 60s+; stay above it to avoid sporadic 502s.
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;

  io = new Server(httpServer, {
    cors: { origin: config.CLIENT_URLS, credentials: true },
    transports: ["polling", "websocket"],   // polling fallback stays enabled
    pingInterval: 25_000,                    // heartbeat — also keeps proxies from idling the socket
    pingTimeout: 20_000,
    maxHttpBufferSize: 1e5,                  // chat text only; 100 kB is plenty
  });
  setupSocket(io);
  app.set("io", io); // controllers emit via req.app.get("io")

  bookingExpiry.start();

  httpServer.listen(config.PORT, config.HOST, () => {
    logger.info("Server started", { port: config.PORT, host: config.HOST, env: config.NODE_ENV, esewaMode: config.ESEWA_MODE, emailProvider: config.EMAIL_PROVIDER });
  });
}

start().catch((err) => {
  logger.error("Startup error", { error: err.message });
  process.exit(1);
});

async function shutdown(signal, code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.locals.shuttingDown = true;
  logger.info("Shutdown signal received", { signal });
  const force = setTimeout(() => { logger.error("Forced exit after timeout"); process.exit(1); }, 10_000);
  force.unref();
  try {
    bookingExpiry.stop();
    io?.close();                                             // closes websocket clients + the http server
    if (httpServer?.listening) await new Promise((r) => httpServer.close(r));
    await disconnectDB();
    logger.info("Shutdown complete");
    process.exit(code);
  } catch (err) {
    logger.error("Error during shutdown", { error: err.message });
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// An uncaught exception leaves the process in an unknown state: log (no secrets), drain, exit; Render restarts it.
process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { error: err.message, stack: config.isProd ? undefined : err.stack });
  shutdown("uncaughtException", 1);
});
// A stray rejected promise (e.g. a failed fire-and-forget email) must not take the whole API down.
process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled rejection", { reason: reason instanceof Error ? reason.message : String(reason) });
});
