// Razorpay Calculations & Security Hardening
const dns = require("node:dns");
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {}
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const {
  sanitizeRequestInput,
  isOriginAllowed,
} = require("./middleware/securityMiddleware");
const { globalApiLimiter } = require("./middleware/rateLimitMiddleware");
const { verifyAnyJwtToken } = require("./middleware/customerAuth");
const { getStorefrontBundle, warmCatalogCache } = require("./services/catalogCache");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error("CORS origin not allowed"));
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Core Security Middleware
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error("CORS origin not allowed"));
    },
    credentials: true,
  })
);
app.use(
  express.json({
    limit: "15mb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(sanitizeRequestInput);
app.use("/api", globalApiLimiter);
app.use(
  "/uploads",
  (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  },
  express.static(path.join(__dirname, "uploads"))
);

// Lightweight health endpoint for keep-alive monitors (prevents Render cold starts)
app.get("/api/health", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true, status: "warm", uptimeSec: Math.round(process.uptime()) });
});

// Single-round-trip storefront bootstrap endpoint (served from in-memory RAM cache)
app.get("/api/storefront", async (req, res) => {
  try {
    const bundle = await getStorefrontBundle();
    res.setHeader("Cache-Control", "public, max-age=10, stale-while-revalidate=60");
    return res.json(bundle);
  } catch (err) {
    console.error("[STOREFRONT BUNDLE ERROR]", err?.message || err);
    return res.status(500).json({ message: "Failed to load storefront catalog." });
  }
});

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/media", require("./routes/mediaRoutes"));
app.use("/api/products", require("./routes/products"));
app.use("/api/categories", require("./routes/categories"));
app.use("/api/banners", require("./routes/banners"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/feedback", require("./routes/feedback"));
app.use("/api/upload", require("./routes/upload"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api", require("./routes/payments"));

// Authenticated Socket.IO Handshake & Room Access Control
io.use((socket, next) => {
  const rawToken =
    socket.handshake?.auth?.token ||
    socket.handshake?.headers?.authorization?.replace(/^Bearer\s+/i, "") ||
    "";

  if (rawToken) {
    const decoded = verifyAnyJwtToken(rawToken);
    if (decoded && decoded.role === "admin") {
      socket.data.role = "admin";
      socket.data.isAuthenticated = true;
    } else if (decoded && decoded.userId) {
      socket.data.role = "customer";
      socket.data.userId = String(decoded.userId);
      socket.data.isAuthenticated = true;
    } else {
      socket.data.role = "guest";
      socket.data.isAuthenticated = false;
    }
  } else {
    socket.data.role = "guest";
    socket.data.isAuthenticated = false;
  }

  return next();
});

io.on("connection", (socket) => {
  // Automatically place authenticated clients into their authorized rooms
  if (socket.data.role === "admin") {
    socket.join("sellers");
  } else if (socket.data.role === "customer" && socket.data.userId) {
    socket.join(socket.data.userId);
  }

  // Strictly enforce room authorization so guests/customers cannot eavesdrop on other rooms
  socket.on("join-room", (requestedRoom) => {
    const target = String(requestedRoom || "").trim();
    if (!target) return;

    if (socket.data.role === "admin") {
      socket.join(target);
      return;
    }

    if (socket.data.role === "customer" && socket.data.userId && target === socket.data.userId) {
      socket.join(socket.data.userId);
      return;
    }

    socket.emit("auth-error", { message: "Unauthorized room subscription." });
  });

  socket.on("disconnect", () => {});
});

// Make io accessible to routers
app.set("io", io);

// Global error fallback (never leak stack traces in production)
app.use((err, req, res, next) => {
  if (err && err.message === "CORS origin not allowed") {
    return res.status(403).json({ message: "Origin not allowed by CORS policy." });
  }
  console.error("[UNHANDLED EXPRESS ERROR]", err?.message || err);
  return res.status(err?.statusCode || 500).json({
    message:
      process.env.NODE_ENV !== "production"
        ? err?.message || "Internal server error"
        : "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  mongoose
    .connect(process.env.MONGO_URI || "mongodb://localhost:27017/lovelycollection", {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    })
    .then(async () => {
      console.log("MongoDB Connected");
      warmCatalogCache();
      server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch((err) => console.log(err));
}

module.exports = { app, server, io };
