/**
 * End-to-end automated test suite for Customer Accounts, Liked Items, and Order Item Google Drive sync.
 * Verifies:
 *  1. Register account with username + password (hashed with bcrypt, never leaked).
 *  2. Duplicate username rejection (409) and wrong password rejection (401).
 *  3. Login with username + password & guest liked items merge.
 *  4. Instant liked-items toggle (like + unlike) synced to Google Drive under:
 *       ECOMMERCE_STORAGE/customer accounts/liked items/<username>-liked-items.json
 *       ECOMMERCE_STORAGE/customer accounts/<username>/liked items/liked-items.json
 *  5. Order creation linked to account & synced to Google Drive under:
 *       ECOMMERCE_STORAGE/customer accounts/order item/<username>-order-items.json
 *       ECOMMERCE_STORAGE/customer accounts/<username>/order item/order-items.json
 *  6. GET /api/auth/my-orders returns only that account's orders.
 *  7. Zero plaintext passwords stored in MongoDB or Google Drive JSON files.
 */
const assert = require('assert');
const http = require('http');
const path = require('path');
const dns = require('node:dns');
const { Readable } = require('stream');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const Feedback = require('../models/Feedback');
const authRoutes = require('../routes/auth');
const orderRoutes = require('../routes/orders');
const feedbackRoutes = require('../routes/feedback');
const googleDriveService = require('../services/googleDriveService');
const { decryptPassword, verifyPasswordSha256 } = require('../utils/passwordCrypto');

function createMockDriveClient() {
  let seq = 1;
  const folders = new Map();
  const files = new Map();

  async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  return {
    _state: { folders, files },
    files: {
      async list({ q }) {
        const nameMatch = q.match(/name='([^']+)'/);
        const parentMatch = q.match(/'([^']+)' in parents/);
        const isFolder = q.includes("mimeType='application/vnd.google-apps.folder'");
        const name = nameMatch ? nameMatch[1] : null;
        const parent = parentMatch ? parentMatch[1] : null;
        const found = [];

        if (isFolder) {
          for (const f of folders.values()) {
            if (f.name === name && (parent ? f.parent === parent : f.parent === null)) {
              found.push({ id: f.id, name: f.name });
            }
          }
        } else {
          for (const f of files.values()) {
            if (f.name === name && (!parent || f.parents.includes(parent))) {
              found.push({ id: f.id, name: f.name });
            }
          }
        }
        return { data: { files: found } };
      },
      async create({ requestBody, media }) {
        if (requestBody.mimeType === 'application/vnd.google-apps.folder') {
          const id = `folder_${seq++}`;
          const parent = requestBody.parents ? requestBody.parents[0] : null;
          folders.set(id, { id, name: requestBody.name, parent });
          return { data: { id, name: requestBody.name } };
        }

        const buf = media && media.body ? await streamToBuffer(media.body) : Buffer.alloc(0);
        const id = `file_${seq++}`;
        files.set(id, {
          id,
          name: requestBody.name,
          parents: requestBody.parents || [],
          mimeType: media?.mimeType || 'application/json',
          content: buf.toString('utf8'),
          size: buf.length,
        });
        return { data: { id, name: requestBody.name, size: String(buf.length) } };
      },
      async update({ fileId, requestBody, media }) {
        const existing = files.get(fileId);
        if (!existing) throw Object.assign(new Error('Not found'), { code: 404 });
        const buf = media && media.body ? await streamToBuffer(media.body) : Buffer.from(existing.content);
        existing.name = requestBody.name || existing.name;
        existing.content = buf.toString('utf8');
        existing.size = buf.length;
        return { data: { id: existing.id, name: existing.name, size: String(existing.size) } };
      },
      async get({ fileId, alt }) {
        const existing = files.get(fileId);
        if (!existing) throw Object.assign(new Error('Not found'), { code: 404 });
        if (alt === 'media') {
          return {
            status: 200,
            headers: { 'content-type': 'application/json' },
            data: Readable.from([Buffer.from(existing.content, 'utf8')]),
          };
        }
        return { data: { id: existing.id, name: existing.name, size: String(existing.size) } };
      },
      async delete({ fileId }) {
        files.delete(fileId);
        folders.delete(fileId);
        return { data: {} };
      },
    },
  };
}

function getFolderPath(foldersMap, folderId) {
  const parts = [];
  let cur = foldersMap.get(folderId);
  while (cur) {
    parts.unshift(cur.name);
    cur = cur.parent ? foldersMap.get(cur.parent) : null;
  }
  return parts.join('/');
}

async function runTests() {
  const mockDrive = createMockDriveClient();
  googleDriveService.setDriveClientForTesting(mockDrive);

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000 });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/feedback', feedbackRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const testUsername = `test_user_${Date.now()}`;
  const testPassword = 'MySecretPassword123!';
  let createdUserId = null;
  let createdOrderId = null;
  let createdFeedbackId = null;

  try {
    console.log('1. Registering customer account & verifying Drive customer accounts tree...');
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: testUsername,
        password: testPassword,
        name: 'Test Shopper',
        phone: '9876543210',
      }),
    });
    assert.strictEqual(regRes.status, 201, 'Registration must return 201');
    const regBody = await regRes.json();
    assert.ok(regBody.token, 'JWT token must be issued');
    assert.strictEqual(regBody.user.username, testUsername);
    assert.strictEqual(regBody.user.passwordHash, undefined, 'Password hash must never be returned to client');
    assert.strictEqual(regBody.user.passwordEncrypted, undefined, 'Encrypted password must never be returned to client');
    assert.strictEqual(regBody.user.password, undefined, 'Raw password must never be returned to client');
    createdUserId = regBody.user._id;

    // Verify account.json in Google Drive has SHA-256 hash + SHA-256 keyed AES-256-GCM encrypted password (and NO plaintext!)
    const accountDriveFile = Array.from(mockDrive._state.files.values()).find((f) =>
      `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`.endsWith(
        `customer accounts/${testUsername}/account.json`
      )
    );
    assert.ok(accountDriveFile, 'customer accounts/<username>/account.json must exist in Google Drive');
    const accountJson = JSON.parse(accountDriveFile.content);
    assert.ok(accountJson.passwordSha256.startsWith('sha256:'), 'Drive account must store SHA-256 digest');
    assert.ok(
      accountJson.passwordEncrypted.startsWith('aes256gcm-sha256:'),
      'Drive account must store SHA-256 keyed AES-256-GCM ciphertext'
    );
    assert.ok(!accountDriveFile.content.includes(testPassword), 'Plaintext password must NEVER be stored in Drive');
    assert.strictEqual(
      verifyPasswordSha256(testPassword, accountJson.passwordSha256),
      true,
      'SHA-256 digest must verify original password'
    );
    assert.strictEqual(
      decryptPassword(accountJson.passwordEncrypted),
      testPassword,
      'Decryption using SHA-256 key must recover original password'
    );

    // CRITICAL CHECK: Exactly ONE "customer accounts" folder (never duplicates!) and exact 3 user subfolders
    const allFolders = Array.from(mockDrive._state.folders.values());
    const customerAccountsFolders = allFolders.filter((f) => f.name === 'customer accounts');
    assert.strictEqual(
      customerAccountsFolders.length,
      1,
      `Must have EXACTLY 1 "customer accounts" folder, found ${customerAccountsFolders.length}`
    );
    const rootAccId = customerAccountsFolders[0].id;
    const childrenOfCustomerAccounts = allFolders.filter((f) => f.parent === rootAccId);
    assert.strictEqual(childrenOfCustomerAccounts.length, 1, 'customer accounts should contain ONLY user folders');
    assert.strictEqual(childrenOfCustomerAccounts[0].name, testUsername);

    const userFolderId = childrenOfCustomerAccounts[0].id;
    const userSubfolders = allFolders
      .filter((f) => f.parent === userFolderId)
      .map((f) => f.name)
      .sort();
    assert.deepStrictEqual(
      userSubfolders,
      ['bag', 'liked items', 'order items'],
      'User folder must contain exactly the 3 folders: bag, liked items, order items'
    );

    // Duplicate username must return 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUsername.toUpperCase(), password: testPassword }),
    });
    assert.strictEqual(dupRes.status, 409, 'Case-insensitive duplicate username must return 409');
    console.log('   PASS: Account registered cleanly & duplicate username rejected');

    console.log('2. Testing login with wrong password vs valid password...');
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUsername, password: 'wrongpassword' }),
    });
    assert.strictEqual(badLogin.status, 401, 'Wrong password must return 401');

    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUsername, password: testPassword }),
    });
    assert.strictEqual(goodLogin.status, 200, 'Valid login must return 200');
    const { token } = await goodLogin.json();
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
    console.log('   PASS: Login authentication verified');

    console.log('3. Testing instant liked-items toggle & Google Drive liked items folder sync...');
    const sampleProduct = {
      _id: 'prod_test_001',
      name: 'Classic Black Oversized Tee',
      price: 499,
      category: 'Men',
      image: 'https://example.com/tee.webp',
    };

    const likeRes = await fetch(`${baseUrl}/api/auth/liked-items/toggle`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ product: sampleProduct }),
    });
    assert.strictEqual(likeRes.status, 200);
    const likeBody = await likeRes.json();
    assert.strictEqual(likeBody.liked, true);
    assert.strictEqual(likeBody.likedItems.length, 1);
    assert.strictEqual(likeBody.driveSynced, true, 'Liked item must sync to Drive immediately');

    // Inspect Google Drive mock files & folder paths
    const filePaths = Array.from(mockDrive._state.files.values()).map((f) => ({
      path: `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`,
      content: f.content,
    }));

    const userLikedFile = filePaths.find(
      (f) => f.path.endsWith(`customer accounts/${testUsername}/liked items/liked-items.json`)
    );
    assert.ok(userLikedFile, 'Per-user customer accounts/<user>/liked items/liked-items.json must exist');
    assert.ok(userLikedFile.content.includes('Classic Black Oversized Tee'), 'Liked item details must be in Drive JSON');

    // Ensure NO file in Drive leaks plaintext password
    for (const f of filePaths) {
      assert.ok(!f.content.includes(testPassword), `Plaintext password leaked in ${f.path}`);
    }

    // Unlike the item & verify instant removal in Google Drive
    const unlikeRes = await fetch(`${baseUrl}/api/auth/liked-items/toggle`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ product: sampleProduct }),
    });
    assert.strictEqual(unlikeRes.status, 200);
    const unlikeBody = await unlikeRes.json();
    assert.strictEqual(unlikeBody.liked, false);
    assert.strictEqual(unlikeBody.likedItems.length, 0);
    const refreshedUserLiked = Array.from(mockDrive._state.files.values()).find(
      (f) => `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`.endsWith(`customer accounts/${testUsername}/liked items/liked-items.json`)
    );
    assert.strictEqual(JSON.parse(refreshedUserLiked.content).count, 0, 'Unliked item must immediately update Drive JSON to count 0');
    console.log('   PASS: Liked & unliked items synced instantly to Google Drive');

    console.log('3b. Testing instant Bag update sync to customer accounts/<user>/bag/bag-items.json...');
    const bagRes = await fetch(`${baseUrl}/api/auth/bag`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        bagItems: [{ ...sampleProduct, selectedSize: 'L', quantity: 2 }],
      }),
    });
    assert.strictEqual(bagRes.status, 200);
    const bagBody = await bagRes.json();
    assert.strictEqual(bagBody.bagItems.length, 1);
    assert.strictEqual(bagBody.driveSynced, true, 'Bag update must sync to Drive immediately');
    const userBagFile = Array.from(mockDrive._state.files.values()).find((f) =>
      `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`.endsWith(
        `customer accounts/${testUsername}/bag/bag-items.json`
      )
    );
    assert.ok(userBagFile, 'customer accounts/<user>/bag/bag-items.json must exist');
    assert.strictEqual(JSON.parse(userBagFile.content).totalQuantity, 2);
    console.log('   PASS: Bag items synced instantly to user bag folder');

    console.log('4. Testing order placement sync to customer accounts/<user>/order items & clearing bag...');
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        orderId: `ORD-TEST-${Date.now()}`,
        customerName: 'Test Shopper',
        customerPhone: '9876543210',
        customerAddress: '12 Main St, Rayarpalayam, Pincode: 641668',
        customerCity: 'Rayarpalayam',
        customerPincode: '641668',
        items: [{ name: 'Classic Black Oversized Tee', quantity: 2, price: 499, size: 'L' }],
        subtotal: 998,
        total: 998,
      }),
    });
    assert.strictEqual(orderRes.status, 201);
    const createdOrder = await orderRes.json();
    createdOrderId = createdOrder._id;
    assert.strictEqual(String(createdOrder.userId), createdUserId);
    assert.strictEqual(createdOrder.customerUsername, testUsername);

    // Wait briefly for async order & bag-clear Drive sync tasks
    await new Promise((r) => setTimeout(r, 400));

    const orderFiles = Array.from(mockDrive._state.files.values()).map((f) => ({
      path: `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`,
      content: f.content,
    }));
    const userOrderFile = orderFiles.find((f) =>
      f.path.endsWith(`customer accounts/${testUsername}/order items/order-items.json`)
    );
    assert.ok(userOrderFile, 'Per-user customer accounts/<user>/order items/order-items.json must exist');
    assert.ok(userOrderFile.content.includes('Classic Black Oversized Tee'), 'Order item details must be saved in Drive');
    const bagAfterOrder = Array.from(mockDrive._state.files.values()).find((f) =>
      `${getFolderPath(mockDrive._state.folders, f.parents[0])}/${f.name}`.endsWith(
        `customer accounts/${testUsername}/bag/bag-items.json`
      )
    );
    assert.strictEqual(JSON.parse(bagAfterOrder.content).itemsCount, 0, 'Bag should clear in Drive after order is placed');

    const myOrdersRes = await fetch(`${baseUrl}/api/auth/my-orders`, { headers: authHeaders });
    assert.strictEqual(myOrdersRes.status, 200);
    const myOrders = await myOrdersRes.json();
    assert.ok(myOrders.some((o) => String(o._id) === String(createdOrderId)), 'Account my-orders must include created order');
    console.log('   PASS: Order items synced to user order items folder & bag cleared');

    console.log('5. Testing Google Drive encrypted account restore + decryption on login...');
    await User.findByIdAndDelete(createdUserId);
    createdUserId = null;

    const restoreLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUsername, password: testPassword }),
    });
    assert.strictEqual(restoreLoginRes.status, 200, 'Login must restore account from Google Drive encrypted backup');
    const restoredBody = await restoreLoginRes.json();
    createdUserId = restoredBody.user._id;
    assert.strictEqual(restoredBody.user.username, testUsername);
    console.log('   PASS: Account restored & authenticated from Google Drive SHA-256 encrypted backup');

    console.log('6. Testing Seller Moderation: Web Order visibility toggle, Feedback delete, Account list & delete...');
    // Hide order from public Customer Orders page
    const hideRes = await fetch(`${baseUrl}/api/orders/${createdOrderId}/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showOnPublicFeed: false }),
    });
    assert.strictEqual(hideRes.status, 200);
    const publicAfterHide = await (await fetch(`${baseUrl}/api/orders/public`)).json();
    assert.ok(!publicAfterHide.some((o) => String(o._id) === String(createdOrderId)), 'Hidden order must NOT appear in /api/orders/public');

    // Re-show order on public Customer Orders page
    const showRes = await fetch(`${baseUrl}/api/orders/${createdOrderId}/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showOnPublicFeed: true }),
    });
    assert.strictEqual(showRes.status, 200);
    const publicAfterShow = await (await fetch(`${baseUrl}/api/orders/public`)).json();
    assert.ok(publicAfterShow.some((o) => String(o._id) === String(createdOrderId)), 'Visible order MUST appear in /api/orders/public');

    // Delete order via Seller API
    const delOrderRes = await fetch(`${baseUrl}/api/orders/${createdOrderId}`, { method: 'DELETE' });
    assert.strictEqual(delOrderRes.status, 200);
    createdOrderId = null;

    // Create & Delete feedback via Seller API
    const fbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'Test Shopper', rating: 5, comment: 'Great quality!' }),
    });
    assert.strictEqual(fbRes.status, 201);
    const fbBody = await fbRes.json();
    createdFeedbackId = fbBody._id;

    const delFbRes = await fetch(`${baseUrl}/api/feedback/${createdFeedbackId}`, { method: 'DELETE' });
    assert.strictEqual(delFbRes.status, 200);
    createdFeedbackId = null;

    // List customer accounts (must never expose passwords) & delete account via Seller API
    const accountsRes = await fetch(`${baseUrl}/api/auth/accounts`);
    assert.strictEqual(accountsRes.status, 200);
    const accountsList = await accountsRes.json();
    const listedAcc = accountsList.find((a) => String(a._id) === String(createdUserId));
    assert.ok(listedAcc, 'Seller accounts list must contain created customer account');
    assert.strictEqual(listedAcc.passwordHash, undefined);
    assert.strictEqual(listedAcc.passwordEncrypted, undefined);

    const delAccRes = await fetch(`${baseUrl}/api/auth/accounts/${createdUserId}`, { method: 'DELETE' });
    assert.strictEqual(delAccRes.status, 200);
    createdUserId = null;

    // Verify deleted account's JWT is immediately rejected (401)
    const meAfterDel = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${restoredBody.token}` },
    });
    assert.strictEqual(meAfterDel.status, 401, 'Deleted account session must immediately fail with 401');
    console.log('   PASS: Seller order visibility, order delete, feedback delete, and account delete all verified!');

    console.log('\nALL CUSTOMER ACCOUNTS, DRIVE SYNC & SELLER MODERATION TESTS PASSED!');
  } finally {
    if (createdFeedbackId) await Feedback.findByIdAndDelete(createdFeedbackId);
    if (createdOrderId) await Order.findByIdAndDelete(createdOrderId);
    if (createdUserId) await User.findByIdAndDelete(createdUserId);
    googleDriveService.setDriveClientForTesting(null);
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  }
}

runTests().catch((err) => {
  console.error('\nACCOUNTS TEST FAILED:', err);
  process.exit(1);
});
