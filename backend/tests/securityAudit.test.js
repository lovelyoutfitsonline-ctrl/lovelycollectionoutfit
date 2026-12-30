/**
 * LOVELY OUTFITS — Automated Security Regression & VAPT Verification Suite
 *
 * Strictly non-destructive:
 * - Uses isolated ephemeral test records prefixed with "__SEC_TEST__"
 * - Cleans up every temporary MongoDB document & temp file in finally()
 * - Never calls real Razorpay payment APIs or initiates financial transactions
 * - Never prints secrets, keys, or tokens
 */
process.env.NODE_ENV = 'test';

const dns = require('node:dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

let ioClient;
try {
  ioClient = require('socket.io-client').io;
} catch {
  ioClient = require(path.join(__dirname, '..', '..', 'frontend', 'node_modules', 'socket.io-client')).io;
}

const { app, server, io } = require('../server');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Media = require('../models/Media');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');

const { verifyStoredPassword, PBKDF2_PREFIX } = require('../utils/passwordCrypto');
const { buildSafeAccountSnapshot } = require('../services/driveDataSyncService');
const { validateFileMagicBytes } = require('../middleware/uploadMiddleware');
const { reserveStockAtomically } = require('../services/inventoryService');
const { calculateServerCartTotals } = require('../controllers/paymentController');

const RUN_ID = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const PREFIX = `__SEC_TEST__${RUN_ID}`;

const createdIds = {
  users: [],
  products: [],
  orders: [],
  payments: [],
  media: [],
  feedback: [],
};

const results = [];

async function runTest(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - start });
    console.log(`  [PASS] ${name} (${Date.now() - start}ms)`);
  } catch (err) {
    results.push({ name, status: 'FAIL', ms: Date.now() - start, error: err.message });
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

function httpRequest(baseUrl, method, urlPath, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(urlPath, baseUrl);
    const reqHeaders = { ...headers };
    let payload = body;

    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
      payload = JSON.stringify(body);
      if (!reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
    }
    if (payload) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      target,
      { method, headers: reqHeaders },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch (_) {}
          resolve({ status: res.statusCode, headers: res.headers, raw, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function buildMultipartBody(fieldName, filename, contentType, contentBuffer) {
  const boundary = `----SecTestBoundary${crypto.randomBytes(6).toString('hex')}`;
  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    boundary,
    body: Buffer.concat([preamble, contentBuffer, epilogue]),
  };
}

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to run security regression tests.');
  }
  if (!process.env.ADMIN_API_KEY || !process.env.JWT_SECRET) {
    throw new Error('ADMIN_API_KEY and JWT_SECRET must be set in backend/.env.');
  }

  console.log('\n=== LOVELY OUTFITS Security Regression Suite ===\n');
  await mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Isolated test server listening on ${baseUrl}\n`);

  let adminToken = '';
  let aliceToken = '';
  let aliceUser = null;
  let bobToken = '';
  let bobUser = null;
  let bobOrder = null;
  let testProduct = null;
  let testFeedback = null;

  try {
    // 1. HTTP Security Headers
    await runTest('1. Helmet security headers active & X-Powered-By disabled', async () => {
      const res = await httpRequest(baseUrl, 'GET', '/api/products');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['x-powered-by'], undefined, 'x-powered-by must be disabled');
      assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
      assert.strictEqual(res.headers['x-frame-options'], 'SAMEORIGIN');
      assert.ok(res.headers['cross-origin-resource-policy'], 'CORP header should be present');
    });

    // 2. CORS Allowlist Enforcement
    await runTest('2. CORS allowlist permits trusted storefront & rejects untrusted origin', async () => {
      const okRes = await httpRequest(baseUrl, 'GET', '/api/products', {
        headers: { Origin: 'https://lovelycollection-frontend.onrender.com' },
      });
      assert.strictEqual(okRes.status, 200);
      assert.strictEqual(
        okRes.headers['access-control-allow-origin'],
        'https://lovelycollection-frontend.onrender.com'
      );

      const badRes = await httpRequest(baseUrl, 'GET', '/api/products', {
        headers: { Origin: 'https://evil-attacker.example' },
      });
      assert.strictEqual(badRes.status, 403, `Expected 403 for untrusted origin, got ${badRes.status}`);
      assert.strictEqual(badRes.headers['access-control-allow-origin'], undefined);
    });

    // 3. Unauthenticated Admin Endpoints Blocked (401)
    await runTest('3. All admin endpoints reject unauthenticated requests with 401', async () => {
      const checks = [
        ['GET', '/api/orders'],
        ['POST', '/api/orders'],
        ['GET', '/api/auth/accounts'],
        ['POST', '/api/products'],
        ['POST', '/api/banners'],
        ['POST', '/api/categories'],
        ['POST', '/api/upload'],
        ['POST', '/api/payments/payout'],
        ['GET', '/api/payments/wallet/seller-1'],
      ];
      for (const [method, endpoint] of checks) {
        const res = await httpRequest(baseUrl, method, endpoint, { body: {} });
        assert.strictEqual(
          res.status,
          401,
          `${method} ${endpoint} expected 401 without auth, got ${res.status}`
        );
      }
    });

    // 4. Register 2 Ephemeral Customers & Verify PBKDF2 + Zero Drive Password Leak
    await runTest('4. Customer registration uses PBKDF2-HMAC-SHA256 & Drive snapshot omits password fields', async () => {
      const aliceUsername = `sec_a_${RUN_ID.slice(-8)}`;
      const bobUsername = `sec_b_${RUN_ID.slice(-8)}`;

      const regA = await httpRequest(baseUrl, 'POST', '/api/auth/register', {
        body: {
          username: aliceUsername,
          password: 'TestPassword!123',
          name: `${PREFIX}_Alice`,
          phone: '9000011111',
        },
      });
      assert.strictEqual(regA.status, 201, `Alice register failed: ${regA.raw}`);
      aliceToken = regA.json.token;
      aliceUser = regA.json.user;
      createdIds.users.push(aliceUser._id);

      const regB = await httpRequest(baseUrl, 'POST', '/api/auth/register', {
        body: {
          username: bobUsername,
          password: 'BobPassword!456',
          name: `${PREFIX}_Bob`,
          phone: '9876500001',
        },
      });
      assert.strictEqual(regB.status, 201, `Bob register failed: ${regB.raw}`);
      bobToken = regB.json.token;
      bobUser = regB.json.user;
      createdIds.users.push(bobUser._id);

      const dbAlice = await User.findById(aliceUser._id).select('+passwordHash +passwordEncrypted');
      assert.ok(
        String(dbAlice.passwordHash).startsWith(PBKDF2_PREFIX),
        'passwordHash must use PBKDF2-HMAC-SHA256 format'
      );
      assert.strictEqual(dbAlice.passwordEncrypted || '', '', 'passwordEncrypted must be empty');
      assert.strictEqual(
        await verifyStoredPassword('TestPassword!123', dbAlice),
        true,
        'Correct password must verify'
      );
      assert.strictEqual(
        await verifyStoredPassword('WrongPassword!', dbAlice),
        false,
        'Wrong password must fail'
      );

      const driveSnapshot = buildSafeAccountSnapshot(dbAlice);
      assert.strictEqual('passwordHash' in driveSnapshot, false);
      assert.strictEqual('passwordSha256' in driveSnapshot, false);
      assert.strictEqual('passwordEncrypted' in driveSnapshot, false);
      assert.strictEqual('passwordEncryption' in driveSnapshot, false);
    });

    // 5. Customer -> Admin Privilege Escalation Blocked (403)
    await runTest('5. Customer JWT cannot escalate to admin endpoints (403 Forbidden)', async () => {
      const fb = await Feedback.create({
        customerName: `${PREFIX}_Feedback`,
        rating: 5,
        comment: 'Temporary security test feedback',
      });
      testFeedback = fb;
      createdIds.feedback.push(fb._id);

      const authHeaders = { Authorization: `Bearer ${aliceToken}` };
      const checks = [
        ['GET', '/api/orders'],
        ['POST', '/api/products'],
        ['POST', '/api/banners'],
        ['POST', '/api/categories'],
        ['GET', '/api/auth/accounts'],
        ['DELETE', `/api/auth/accounts/${bobUser._id}`],
        ['DELETE', `/api/feedback/${fb._id}`],
        ['PUT', `/api/feedback/${fb._id}/reply`],
      ];
      for (const [method, endpoint] of checks) {
        const res = await httpRequest(baseUrl, method, endpoint, {
          headers: authHeaders,
          body: { name: 'Injected', reply: 'Spoofed' },
        });
        assert.strictEqual(
          res.status,
          403,
          `Customer JWT on ${method} ${endpoint} expected 403, got ${res.status}`
        );
      }
    });

    // 6. Admin Login & Authorized Access
    await runTest('6. Admin login rejects wrong key (401) and issues valid admin JWT', async () => {
      const badLogin = await httpRequest(baseUrl, 'POST', '/api/media/admin/login', {
        body: { adminKey: 'wrong-key-12345' },
      });
      assert.strictEqual(badLogin.status, 401);

      const goodLogin = await httpRequest(baseUrl, 'POST', '/api/media/admin/login', {
        body: { adminKey: process.env.ADMIN_API_KEY },
      });
      assert.strictEqual(goodLogin.status, 200);
      assert.ok(goodLogin.json?.token, 'Admin JWT must be issued');
      adminToken = goodLogin.json.token;

      const ordersRes = await httpRequest(baseUrl, 'GET', '/api/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(ordersRes.status, 200);
      assert.ok(Array.isArray(ordersRes.json));

      const accountsRes = await httpRequest(baseUrl, 'GET', '/api/auth/accounts', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(accountsRes.status, 200);
      assert.ok(Array.isArray(accountsRes.json));
    });

    // 7. Customer Order IDOR Isolation (Including Phone-Spoofing Attack)
    await runTest('7. Customer /my-orders blocks IDOR even if attacker edits profile phone to victim phone', async () => {
      bobOrder = await Order.create({
        orderId: `ORD-SEC-${RUN_ID}`,
        userId: bobUser._id,
        customerUsername: bobUser.username,
        customerId: String(bobUser._id),
        customerName: bobUser.name,
        customerPhone: '9876500001',
        customerAddress: 'Test Street, Chennai, 600001',
        items: [{ name: `${PREFIX}_Shirt`, quantity: 1, price: 499, size: 'M-38' }],
        subtotal: 499,
        shipping: 50,
        total: 549,
        orderStatus: 'Processing',
        showOnPublicFeed: false,
      });
      createdIds.orders.push(bobOrder._id);

      // Attacker Alice updates her profile phone to Bob's exact phone number
      const profileUpdate = await httpRequest(baseUrl, 'PUT', '/api/auth/profile', {
        headers: { Authorization: `Bearer ${aliceToken}` },
        body: { phone: '9876500001' },
      });
      assert.strictEqual(profileUpdate.status, 200);

      // Alice fetches her orders -> must NOT see Bob's order
      const aliceOrders = await httpRequest(baseUrl, 'GET', '/api/auth/my-orders', {
        headers: { Authorization: `Bearer ${aliceToken}` },
      });
      assert.strictEqual(aliceOrders.status, 200);
      assert.strictEqual(
        aliceOrders.json.some((o) => String(o._id) === String(bobOrder._id)),
        false,
        'IDOR FAILED: Alice saw Bob order via phone spoofing!'
      );

      // Bob fetches his own orders -> MUST see his order
      const bobOrders = await httpRequest(baseUrl, 'GET', '/api/auth/my-orders', {
        headers: { Authorization: `Bearer ${bobToken}` },
      });
      assert.strictEqual(bobOrders.status, 200);
      assert.strictEqual(
        bobOrders.json.some((o) => String(o._id) === String(bobOrder._id)),
        true,
        'Bob must be able to see his own order'
      );
    });

    // 8. Dual-Role Order Status Enforcement & XSS Tracking Link Rejection
    await runTest('8. Order status enforces dual-role rules & rejects javascript: tracking links', async () => {
      // Alice cannot modify Bob's order
      const aliceAttempt = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${aliceToken}` },
        body: { status: 'Delivered' },
      });
      assert.strictEqual(aliceAttempt.status, 403);

      // Bob cannot set status to Shipped (403) or confirm Delivered while still Processing (400)
      const bobShipAttempt = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${bobToken}` },
        body: { status: 'Shipped' },
      });
      assert.strictEqual(bobShipAttempt.status, 403);

      const bobPremature = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${bobToken}` },
        body: { status: 'Delivered' },
      });
      assert.strictEqual(bobPremature.status, 400);

      // Admin submitting XSS javascript: trackingLink is rejected (400)
      const xssTracking = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { status: 'Shipped', trackingLink: 'javascript:alert(document.cookie)' },
      });
      assert.strictEqual(xssTracking.status, 400);

      // Admin marks Bob's order as Shipped with safe tracking URL
      const adminShip = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { status: 'Shipped', trackingLink: 'https://track.example.com/12345' },
      });
      assert.strictEqual(adminShip.status, 200);
      assert.strictEqual(adminShip.json.orderStatus, 'Shipped');

      // Now Bob can legitimately confirm delivery of his own Shipped order
      const bobConfirm = await httpRequest(baseUrl, 'PUT', `/api/orders/${bobOrder._id}/status`, {
        headers: { Authorization: `Bearer ${bobToken}` },
        body: { status: 'Delivered' },
      });
      assert.strictEqual(bobConfirm.status, 200);
      assert.strictEqual(bobConfirm.json.orderStatus, 'Delivered');
    });

    // 9. Server-Side Price & Delivery Charge Manipulation Prevention
    await runTest('9. Server ignores client price/shipping tampering and enforces DB totals', async () => {
      testProduct = await Product.create({
        name: `${PREFIX}_Linen_Shirt`,
        price: 500,
        originalPrice: 799,
        category: 'Men',
        description: 'Security test product',
        image: 'https://lovelycollectionoutfit.onrender.com/test.webp',
        sizes: [{ size: 'M-38', stock: 1 }],
      });
      createdIds.products.push(testProduct._id);

      // Tampered cart claiming price = 1 rupee (server must ignore and load ₹500 from DB)
      const calc1 = await calculateServerCartTotals([
        { _id: String(testProduct._id), price: 1, quantity: 1, selectedSize: 'M-38' },
      ]);
      assert.strictEqual(calc1.total, 500, 'Server must use DB price ₹500, not client ₹1');
      assert.strictEqual(calc1.shipping, 50, '1 item <= 1500 must have ₹50 shipping');
      assert.strictEqual(calc1.grandTotal, 550);

      // Verify tiered shipping tiers strictly server-side
      const calc2 = await calculateServerCartTotals([
        { _id: String(testProduct._id), price: 1, quantity: 2, selectedSize: 'M-38' },
      ]);
      assert.strictEqual(calc2.shipping, 60, '2 items <= 1500 must have ₹60 shipping');

      const calc4 = await calculateServerCartTotals([
        { _id: String(testProduct._id), price: 1, quantity: 4, selectedSize: 'M-38' },
      ]);
      assert.strictEqual(calc4.total, 2000);
      assert.strictEqual(calc4.shipping, 0, 'Total > 1500 must have free shipping ₹0');
    });

    // 10. Razorpay HMAC Signature Verification, Invalid Signature Rejection & Replay Idempotency
    await runTest('10. Razorpay verify-payment rejects tampered signatures & prevents replay duplicates', async () => {
      const mockRzpOrderId = `order_SECTEST_${RUN_ID}`;
      const mockRzpPayId = `test_pay_SECTEST_${RUN_ID}`;

      const pendingPayment = await Payment.create({
        paymentId: mockRzpOrderId,
        customerId: String(aliceUser._id),
        amount: 550,
        status: 'PENDING',
        rawPayload: {
          cart: [
            {
              productId: testProduct._id,
              name: testProduct.name,
              price: 500,
              quantity: 1,
              selectedSize: 'M-38',
              image: testProduct.image,
            },
          ],
          customerDetails: {
            userId: String(aliceUser._id),
            username: aliceUser.username,
            name: aliceUser.name,
            phone: '9000011111',
            address: 'Test Lane',
            city: 'Chennai',
            state: 'TN',
            pincode: '600001',
          },
          subtotal: 500,
          savings: 0,
          shipping: 50,
        },
      });
      createdIds.payments.push(pendingPayment._id);

      // A. Missing fields -> 400
      const missingRes = await httpRequest(baseUrl, 'POST', '/api/verify-payment', {
        body: { razorpay_order_id: mockRzpOrderId },
      });
      assert.strictEqual(missingRes.status, 400);

      // B. Tampered signature -> 400 & stock untouched (still 1) & no order created
      const badSigRes = await httpRequest(baseUrl, 'POST', '/api/verify-payment', {
        body: {
          razorpay_order_id: mockRzpOrderId,
          razorpay_payment_id: mockRzpPayId,
          razorpay_signature: '0'.repeat(64),
        },
      });
      assert.strictEqual(badSigRes.status, 400);
      const prodAfterBad = await Product.findById(testProduct._id);
      assert.strictEqual(prodAfterBad.sizes[0].stock, 1, 'Stock must remain 1 after invalid signature');
      const countAfterBad = await Order.countDocuments({ paymentId: mockRzpOrderId });
      assert.strictEqual(countAfterBad, 0, 'No order may be created on invalid signature');

      // C. Valid HMAC-SHA256 signature -> 200, Order created, stock becomes 0
      const validSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${mockRzpOrderId}|${mockRzpPayId}`)
        .digest('hex');

      const okRes = await httpRequest(baseUrl, 'POST', '/api/verify-payment', {
        body: {
          razorpay_order_id: mockRzpOrderId,
          razorpay_payment_id: mockRzpPayId,
          razorpay_signature: validSignature,
        },
      });
      assert.strictEqual(okRes.status, 200, `Valid payment verify failed: ${okRes.raw}`);
      assert.strictEqual(okRes.json.success, true);

      const createdOrder = await Order.findOne({ paymentId: mockRzpOrderId });
      assert.ok(createdOrder, 'Verified payment must create Order');
      createdIds.orders.push(createdOrder._id);

      const prodAfterValid = await Product.findById(testProduct._id);
      assert.strictEqual(prodAfterValid.sizes[0].stock, 0, 'Stock must atomically decrement to 0');

      // D. Replay same valid request -> idempotent 200, NO duplicate order, stock still 0 (not -1)
      const replayRes = await httpRequest(baseUrl, 'POST', '/api/verify-payment', {
        body: {
          razorpay_order_id: mockRzpOrderId,
          razorpay_payment_id: mockRzpPayId,
          razorpay_signature: validSignature,
        },
      });
      assert.strictEqual(replayRes.status, 200);
      const orderCountAfterReplay = await Order.countDocuments({ paymentId: mockRzpOrderId });
      assert.strictEqual(orderCountAfterReplay, 1, 'Replay must NOT create a duplicate order');
      const prodAfterReplay = await Product.findById(testProduct._id);
      assert.strictEqual(prodAfterReplay.sizes[0].stock, 0, 'Replay must NOT make stock negative');
    });

    // 11. Razorpay Webhook Missing & Invalid Signature Rejection
    await runTest('11. Razorpay webhook rejects missing (400) & forged (403) HMAC signatures', async () => {
      const missingRes = await httpRequest(baseUrl, 'POST', '/api/payments/webhook', {
        body: { event: 'payment.captured', payload: {} },
      });
      assert.strictEqual(missingRes.status, 400);

      const forgedRes = await httpRequest(baseUrl, 'POST', '/api/payments/webhook', {
        headers: { 'x-razorpay-signature': 'forged_signature_value' },
        body: { event: 'payment.captured', payload: {} },
      });
      assert.strictEqual(forgedRes.status, 403);
    });

    // 12. Atomic Concurrent 1-Quantity Inventory Control
    await runTest('12. Atomic concurrency: 5 simultaneous buyers for 1-stock item -> 1 winner, 4 out-of-stock', async () => {
      const raceProduct = await Product.create({
        name: `${PREFIX}_Race_Shirt`,
        price: 399,
        category: 'Men',
        description: 'Concurrency test item',
        image: 'https://lovelycollectionoutfit.onrender.com/race.webp',
        sizes: [{ size: 'L-40', stock: 1 }],
      });
      createdIds.products.push(raceProduct._id);

      const attempts = await Promise.all(
        Array.from({ length: 5 }, () =>
          reserveStockAtomically([
            {
              productId: raceProduct._id,
              name: raceProduct.name,
              size: 'L-40',
              quantity: 1,
            },
          ])
        )
      );

      const winners = attempts.filter((a) => a.ok).length;
      const losers = attempts.filter((a) => !a.ok).length;
      assert.strictEqual(winners, 1, `Expected 1 winner, got ${winners}`);
      assert.strictEqual(losers, 4, `Expected 4 out-of-stock losers, got ${losers}`);

      const finalProd = await Product.findById(raceProduct._id);
      assert.strictEqual(finalProd.sizes[0].stock, 0, 'Final stock must be 0, never negative');
    });

    // 13. NoSQL Operator Injection & Prototype Pollution Sanitization
    await runTest('13. NoSQL $-operator injection & prototype-pollution keys stripped from request bodies', async () => {
      const nosqlLogin = await httpRequest(baseUrl, 'POST', '/api/auth/login', {
        body: {
          username: { $ne: '' },
          password: { $gt: '' },
        },
      });
      assert.strictEqual(nosqlLogin.status, 401, `Expected 401 (not bypass), got ${nosqlLogin.status}`);

      // Verify prototype was not polluted
      assert.strictEqual(({}).polluted, undefined);
      await httpRequest(baseUrl, 'POST', '/api/auth/login', {
        body: JSON.parse('{"__proto__":{"polluted":true},"username":"nobody","password":"x"}'),
      });
      assert.strictEqual(({}).polluted, undefined, 'Object.prototype must not be polluted');
    });

    // 14. File Upload Magic-Byte Validation (Rejects SVG/HTML Spoofed as .jpg)
    await runTest('14. Upload middleware rejects SVG/script payload disguised as image/jpeg (.jpg)', async () => {
      const svgBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
      const { boundary, body } = buildMultipartBody('image', 'spoofed.jpg', 'image/jpeg', svgBytes);

      const uploadRes = await httpRequest(baseUrl, 'POST', '/api/upload', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body,
      });
      assert.strictEqual(
        uploadRes.status,
        400,
        `Spoofed SVG-as-JPG must return 400, got ${uploadRes.status}: ${uploadRes.raw}`
      );
      assert.strictEqual(uploadRes.json?.code, 'INVALID_FILE_SIGNATURE');

      // Direct unit check on valid PNG magic header vs fake header
      const tmpPng = path.join(os.tmpdir(), `sec-valid-${RUN_ID}.png`);
      fs.writeFileSync(tmpPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]));
      try {
        assert.strictEqual(validateFileMagicBytes(tmpPng, 'image'), true);
        assert.strictEqual(validateFileMagicBytes(tmpPng, 'video'), false);
      } finally {
        fs.unlinkSync(tmpPng);
      }
    });

    // 15. Private Media Visibility Access Control
    await runTest('15. Private media (isPublic: false) blocked for guests (403) & allowed for admin (200)', async () => {
      const privateMedia = await Media.create({
        fileName: `${PREFIX}_private.webp`,
        originalName: 'private.webp',
        driveFileId: `drive_priv_${RUN_ID}`,
        mediaUrl: 'https://lovelycollectionoutfit.onrender.com/private.webp',
        mimeType: 'image/webp',
        fileSize: 1234,
        mediaType: 'other',
        folder: 'WEBSITE_MEDIA',
        isPublic: false,
      });
      createdIds.media.push(privateMedia._id);

      const guestGet = await httpRequest(baseUrl, 'GET', `/api/media/${privateMedia._id}`);
      assert.strictEqual(guestGet.status, 403);

      const guestStream = await httpRequest(baseUrl, 'GET', `/api/media/${privateMedia._id}/stream`);
      assert.strictEqual(guestStream.status, 403);

      const guestList = await httpRequest(baseUrl, 'GET', '/api/media?limit=100');
      assert.strictEqual(guestList.status, 200);
      assert.strictEqual(
        guestList.json.media.some((m) => String(m._id) === String(privateMedia._id)),
        false,
        'Guest media list must hide private media'
      );

      const adminGet = await httpRequest(baseUrl, 'GET', `/api/media/${privateMedia._id}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(adminGet.status, 200);
    });

    // 16. Socket.IO Auth & Room Isolation
    await runTest('16. Socket.IO blocks unauthorized join-room & isolates seller new-order events', async () => {
      const guestSocket = ioClient(baseUrl, { transports: ['websocket'] });
      const aliceSocket = ioClient(baseUrl, { transports: ['websocket'], auth: { token: aliceToken } });
      const adminSocket = ioClient(baseUrl, { transports: ['websocket'], auth: { token: adminToken } });

      try {
        await Promise.all([
          new Promise((r) => guestSocket.once('connect', r)),
          new Promise((r) => aliceSocket.once('connect', r)),
          new Promise((r) => adminSocket.once('connect', r)),
        ]);

        // Guest attempting to join 'sellers' must trigger 'auth-error'
        const guestAuthErr = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Guest did not receive auth-error')), 3000);
          guestSocket.once('auth-error', (payload) => {
            clearTimeout(timer);
            resolve(payload);
          });
        });
        guestSocket.emit('join-room', 'sellers');
        await guestAuthErr;

        // Customer Alice attempting to join Bob's room must trigger 'auth-error'
        const aliceAuthErr = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Alice did not receive auth-error')), 3000);
          aliceSocket.once('auth-error', (payload) => {
            clearTimeout(timer);
            resolve(payload);
          });
        });
        aliceSocket.emit('join-room', String(bobUser._id));
        await aliceAuthErr;

        // Emit 'new-order' to 'sellers' room -> ONLY adminSocket should receive it
        let guestLeaked = false;
        let aliceLeaked = false;
        guestSocket.on('new-order', () => { guestLeaked = true; });
        aliceSocket.on('new-order', () => { aliceLeaked = true; });

        const adminReceived = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Admin did not receive new-order')), 3000);
          adminSocket.once('new-order', (payload) => {
            clearTimeout(timer);
            resolve(payload);
          });
        });

        io.to('sellers').emit('new-order', { orderId: 'TEST-ISOLATED', customerPhone: '9999999999' });
        const receivedPayload = await adminReceived;
        assert.strictEqual(receivedPayload.orderId, 'TEST-ISOLATED');

        // Give 200ms window to ensure no leakage to guest/customer sockets
        await new Promise((r) => setTimeout(r, 200));
        assert.strictEqual(guestLeaked, false, 'Guest socket must NOT receive sellers new-order');
        assert.strictEqual(aliceLeaked, false, 'Customer socket must NOT receive sellers new-order');
      } finally {
        guestSocket.disconnect();
        aliceSocket.disconnect();
        adminSocket.disconnect();
      }
    });
  } finally {
    // Strictly clean up EVERY ephemeral test record created during this run
    console.log('\nCleaning up ephemeral __SEC_TEST__ records...');
    if (createdIds.orders.length) await Order.deleteMany({ _id: { $in: createdIds.orders } });
    if (createdIds.payments.length) await Payment.deleteMany({ _id: { $in: createdIds.payments } });
    if (createdIds.products.length) await Product.deleteMany({ _id: { $in: createdIds.products } });
    if (createdIds.users.length) await User.deleteMany({ _id: { $in: createdIds.users } });
    if (createdIds.media.length) await Media.deleteMany({ _id: { $in: createdIds.media } });
    if (createdIds.feedback.length) await Feedback.deleteMany({ _id: { $in: createdIds.feedback } });
    await Notification.deleteMany({ message: { $regex: 'ORD-SEC-' } });

    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===\n`);

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
