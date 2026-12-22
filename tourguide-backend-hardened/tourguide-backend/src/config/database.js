const mongoose = require("mongoose");
const logger = require("../shared/utils/logger");

mongoose.set("strictQuery", true);

let listenersAttached = false;
let connectPromise = null;

const isDbReady = () => mongoose.connection.readyState === 1;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Connect once and reuse the pooled connection for the lifetime of the
 * (persistent) Render process. Retries transient failures (Atlas cold paths,
 * DNS hiccups) with backoff, then throws so the caller can decide to exit.
 */
async function connectDB({ uri = process.env.MONGO_URI, retries = 5, baseDelayMs = 2000 } = {}) {
  if (isDbReady()) return mongoose.connection;
  if (connectPromise) return connectPromise;

  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
    mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));
    mongoose.connection.on("error", (e) => logger.error("MongoDB error", { error: e.message }));
  }

  connectPromise = (async () => {
    let lastErr;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await mongoose.connect(uri, {
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 10_000,
          socketTimeoutMS: 45_000,
        });
        logger.info("MongoDB connected", { host: mongoose.connection.host, name: mongoose.connection.name });
        return mongoose.connection;
      } catch (err) {
        lastErr = err;
        // Never log the URI (it contains credentials).
        logger.warn("MongoDB connection attempt failed", { attempt, retries, error: err.message });
        if (attempt < retries) await sleep(baseDelayMs * attempt);
      }
    }
    throw lastErr;
  })();

  try {
    return await connectPromise;
  } finally {
    connectPromise = null;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) await mongoose.connection.close();
}

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
module.exports.isDbReady = isDbReady;
