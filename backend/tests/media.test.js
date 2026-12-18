/**
 * End-to-end automated test suite for Google Drive Media Storage Architecture.
 * Covers all 11 required scenarios (auth, folder tree, single/multi image upload,
 * video upload + streaming, replace, delete, product delete isolation, invalid types,
 * oversized files, Drive API retry & failure handling, temp file cleanup, MongoDB metadata-only check).
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const dns = require('node:dns');
const { Readable } = require('stream');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

process.env.NODE_ENV = 'test';
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Test-only ephemeral auth values (never committed to repo)
process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'test-admin-secret-key-999';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-999';
process.env.MAX_IMAGE_SIZE_MB = '1'; // 1 MB ceiling for fast oversized test

const express = require('express');
const mongoose = require('mongoose');
const sharp = require('sharp');
const Media = require('../models/Media');
const Product = require('../models/Product');
const mediaRoutes = require('../routes/mediaRoutes');
const productRoutes = require('../routes/products');
const googleDriveService = require('../services/googleDriveService');
const { TMP_DIR } = require('../middleware/uploadMiddleware');

// In-memory mock Google Drive API v3 transport (records folders, files, permissions, failures)
function createMockDriveClient() {
  let seq = 1;
  const folders = new Map(); // id -> { id, name, parent }
  const files = new Map();   // id -> { id, name, mimeType, parents, buffer, permissions: [] }
  let failNextCreateCount = 0;
  let alwaysFailCreate = false;

  async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  return {
    _state: { folders, files },
    _setFailNextCreate(count) {
      failNextCreateCount = count;
    },
    _setAlwaysFailCreate(flag) {
      alwaysFailCreate = flag;
    },
    files: {
      async list({ q }) {
        const nameMatch = q.match(/name='([^']+)'/);
        const parentMatch = q.match(/'([^']+)' in parents/);
        const name = nameMatch ? nameMatch[1] : null;
        const parent = parentMatch ? parentMatch[1] : null;
        const found = [];
        for (const f of folders.values()) {
          if (f.name === name && (parent ? f.parent === parent : f.parent === null)) {
            found.push({ id: f.id, name: f.name });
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

        // Consume stream even if simulating failure (prevents leaked open file descriptors on Windows)
        const buf = media && media.body ? await streamToBuffer(media.body) : Buffer.alloc(0);

        if (alwaysFailCreate) {
          const err = new Error('Simulated permanent Drive outage');
          err.code = 500;
          throw err;
        }
        if (failNextCreateCount > 0) {
          failNextCreateCount--;
          const err = new Error('Simulated transient 503 Drive rate limit');
          err.code = 503;
          throw err;
        }

        const id = `drive_file_${seq++}`;
        files.set(id, {
          id,
          name: requestBody.name,
          mimeType: media?.mimeType || 'application/octet-stream',
          parents: requestBody.parents || [],
          size: buf.length,
          buffer: buf,
          permissions: [],
        });

        return {
          data: {
            id,
            name: requestBody.name,
            mimeType: media?.mimeType || 'application/octet-stream',
            size: String(buf.length),
            webViewLink: `https://drive.google.com/file/d/${id}/view`,
          },
        };
      },
      async update({ fileId, requestBody, media }) {
        const existing = files.get(fileId);
        if (!existing) {
          const err = new Error('File not found');
          err.code = 404;
          throw err;
        }
        const buf = media && media.body ? await streamToBuffer(media.body) : existing.buffer;
        existing.name = requestBody.name || existing.name;
        existing.mimeType = media?.mimeType || existing.mimeType;
        existing.buffer = buf;
        existing.size = buf.length;
        return {
          data: {
            id: existing.id,
            name: existing.name,
            mimeType: existing.mimeType,
            size: String(existing.size),
          },
        };
      },
      async get({ fileId, alt }) {
        const existing = files.get(fileId);
        if (!existing) {
          const err = new Error('File not found');
          err.code = 404;
          throw err;
        }
        if (alt === 'media') {
          return {
            status: 200,
            headers: {
              'content-type': existing.mimeType,
              'content-length': String(existing.buffer.length),
            },
            data: Readable.from(existing.buffer),
          };
        }
        return {
          data: {
            id: existing.id,
            name: existing.name,
            mimeType: existing.mimeType,
            size: String(existing.size),
          },
        };
      },
      async delete({ fileId }) {
        if (!files.has(fileId)) {
          const err = new Error('File not found');
          err.code = 404;
          throw err;
        }
        files.delete(fileId);
        return { data: {} };
      },
    },
    permissions: {
      async create({ fileId, requestBody }) {
        const existing = files.get(fileId);
        if (!existing) {
          const err = new Error('File not found');
          err.code = 404;
          throw err;
        }
        existing.permissions.push(requestBody);
        return { data: { id: `perm_${seq++}` } };
      },
    },
  };
}

async function makePngBuffer(color = { r: 37, g: 99, b: 235 }, width = 200, height = 200) {
  return sharp({
    create: { width, height, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

async function runTests() {
  const mockDrive = createMockDriveClient();
  googleDriveService.setDriveClientForTesting(mockDrive);

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000 });

  const app = express();
  app.use(express.json());
  app.use('/api/media', mediaRoutes);
  app.use('/api/products', productRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdMediaIds = [];
  const createdProductIds = [];

  try {
    console.log('1. Testing Admin Authentication...');
    const unauthRes = await fetch(`${baseUrl}/api/media/upload`, { method: 'POST' });
    assert.strictEqual(unauthRes.status, 401, 'Unauthenticated upload must return 401');

    const loginRes = await fetch(`${baseUrl}/api/media/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminKey: process.env.ADMIN_API_KEY }),
    });
    assert.strictEqual(loginRes.status, 200, 'Admin login must return 200');
    const { token } = await loginRes.json();
    assert.ok(token, 'Admin login must issue a JWT token');
    const authHeaders = { Authorization: `Bearer ${token}` };
    console.log('   PASS: Admin auth enforces 401 & issues valid JWT');

    console.log('2. Testing Single Product Image Upload + Folder Hierarchy + WebP + Thumbnail...');
    const png1 = await makePngBuffer({ r: 20, g: 120, b: 240 });
    const form1 = new FormData();
    form1.append('file', new Blob([png1], { type: 'image/png' }), 'blue-shirt.png');
    form1.append('mediaType', 'product');
    form1.append('category', 'Men');

    const upload1Res = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: form1,
    });
    assert.strictEqual(upload1Res.status, 201, 'Single image upload must return 201');
    const upload1 = await upload1Res.json();
    assert.strictEqual(upload1.success, true);
    assert.strictEqual(upload1.media.mimeType, 'image/webp', 'Image should be converted to WebP');
    assert.strictEqual(upload1.media.folder, 'PRODUCTS/MEN', 'Men product should go to PRODUCTS/MEN');
    assert.ok(upload1.media.driveFileId, 'Must have Google Drive File ID');
    assert.ok(upload1.media.thumbnailUrl, 'Must have thumbnailUrl');
    createdMediaIds.push(upload1.media._id);

    // Check required folder tree was automatically created
    const folderNames = Array.from(mockDrive._state.folders.values()).map((f) => f.name);
    for (const expected of ['ECOMMERCE_STORAGE', 'PRODUCTS', 'MEN', 'WOMEN', 'KIDS', 'BANNERS', 'CATEGORIES', 'LOGOS', 'WEBSITE_MEDIA', 'PRODUCT_VIDEOS']) {
      assert.ok(folderNames.includes(expected), `Missing required folder: ${expected}`);
    }

    // Check file permission is ONLY public reader (never writer!)
    const driveFile1 = mockDrive._state.files.get(upload1.media.driveFileId);
    assert.ok(driveFile1.permissions.some((p) => p.type === 'anyone' && p.role === 'reader'));
    assert.ok(!driveFile1.permissions.some((p) => p.role === 'writer'));
    console.log('   PASS: Single image uploaded as WebP + thumbnail, folder hierarchy created, read-only public permission');

    console.log('3. Testing Duplicate Upload Prevention...');
    const formDup = new FormData();
    formDup.append('file', new Blob([png1], { type: 'image/png' }), 'blue-shirt-copy.png');
    formDup.append('mediaType', 'product');
    formDup.append('category', 'Men');
    const dupRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: formDup,
    });
    assert.strictEqual(dupRes.status, 200);
    const dupBody = await dupRes.json();
    assert.strictEqual(dupBody.deduplicated, true);
    assert.strictEqual(dupBody.media._id, upload1.media._id);
    console.log('   PASS: Duplicate file upload deduplicated cleanly');

    console.log('4. Testing Multiple Product Images Upload...');
    const png2 = await makePngBuffer({ r: 220, g: 50, b: 80 });
    const png3 = await makePngBuffer({ r: 30, g: 180, b: 90 });
    const multiForm = new FormData();
    multiForm.append('files', new Blob([png2], { type: 'image/png' }), 'red-dress.png');
    multiForm.append('files', new Blob([png3], { type: 'image/png' }), 'green-dress.png');
    multiForm.append('mediaType', 'product');
    multiForm.append('category', 'Women');

    const multiRes = await fetch(`${baseUrl}/api/media/upload-multiple`, {
      method: 'POST',
      headers: authHeaders,
      body: multiForm,
    });
    assert.strictEqual(multiRes.status, 201);
    const multiBody = await multiRes.json();
    assert.strictEqual(multiBody.count, 2);
    assert.strictEqual(multiBody.media[0].folder, 'PRODUCTS/WOMEN');
    assert.strictEqual(multiBody.media[1].folder, 'PRODUCTS/WOMEN');
    multiBody.media.forEach((m) => createdMediaIds.push(m._id));
    console.log('   PASS: Multiple images uploaded simultaneously to PRODUCTS/WOMEN');

    console.log('5. Testing Product Video Upload + Customer Streaming Endpoint...');
    const fakeMp4 = Buffer.from('00000018667479706d703432000000006d70343269736f6d', 'hex');
    const videoForm = new FormData();
    videoForm.append('file', new Blob([fakeMp4], { type: 'video/mp4' }), 'product-demo.mp4');
    videoForm.append('mediaType', 'video');

    const videoRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: videoForm,
    });
    assert.strictEqual(videoRes.status, 201);
    const videoBody = await videoRes.json();
    assert.strictEqual(videoBody.media.folder, 'PRODUCT_VIDEOS');
    assert.strictEqual(videoBody.media.mimeType, 'video/mp4');
    createdMediaIds.push(videoBody.media._id);

    const streamRes = await fetch(`${baseUrl}/api/media/${videoBody.media._id}/stream`);
    assert.strictEqual(streamRes.status, 200);
    assert.strictEqual(streamRes.headers.get('content-type'), 'video/mp4');
    assert.ok(streamRes.headers.get('cache-control').includes('max-age=86400'));
    const streamedBytes = Buffer.from(await streamRes.arrayBuffer());
    assert.deepStrictEqual(streamedBytes, fakeMp4);
    console.log('   PASS: Product video stored in PRODUCT_VIDEOS & streamed with caching headers');

    console.log('6. Testing Product Creation, Media Linking, and Replace Image...');
    const prodRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Drive Linen Shirt',
        price: 999,
        originalPrice: 1499,
        category: 'Men',
        description: 'Cloud storage integration test product',
        image: upload1.media.mediaUrl,
        images: [upload1.media.mediaUrl, multiBody.media[0].mediaUrl],
        video: videoBody.media.mediaUrl,
        mediaIds: [upload1.media._id, multiBody.media[0]._id],
        videoMediaId: videoBody.media._id,
        sizes: [{ size: 'M', stock: 10 }],
      }),
    });
    assert.strictEqual(prodRes.status, 201);
    const product1 = await prodRes.json();
    createdProductIds.push(product1._id);

    // Replace upload1 image via PUT /api/media/:id
    const pngReplacement = await makePngBuffer({ r: 250, g: 190, b: 10 });
    const replaceForm = new FormData();
    replaceForm.append('file', new Blob([pngReplacement], { type: 'image/png' }), 'yellow-shirt.png');
    const replaceRes = await fetch(`${baseUrl}/api/media/${upload1.media._id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: replaceForm,
    });
    assert.strictEqual(replaceRes.status, 200);
    const replaceBody = await replaceRes.json();
    assert.strictEqual(replaceBody.media.driveFileId, upload1.media.driveFileId, 'Replace should preserve Drive File ID');

    const refreshedProduct = await (await fetch(`${baseUrl}/api/products/${product1._id}`)).json();
    assert.strictEqual(refreshedProduct.image, replaceBody.media.mediaUrl, 'Product image URL should update automatically on replace');
    console.log('   PASS: Product linked to Media IDs & image replacement propagated automatically');

    console.log('7. Testing Metadata-Only MongoDB Verification...');
    const rawMediaDoc = await Media.findById(upload1.media._id).lean();
    const rawProductDoc = await Product.findById(product1._id).lean();
    assert.ok(!JSON.stringify(rawMediaDoc).includes('data:image'), 'Media doc must NOT contain base64 binary data');
    assert.ok(!JSON.stringify(rawProductDoc).includes('data:image'), 'Product doc must NOT contain base64 binary data');
    assert.strictEqual(typeof rawMediaDoc.driveFileId, 'string');
    assert.strictEqual(typeof rawMediaDoc.fileSize, 'number');
    console.log('   PASS: MongoDB stores ONLY metadata, Drive File IDs, and URLs');

    console.log('8. Testing Delete Product Without Deleting Unrelated or Shared Media...');
    // Create a second product sharing multiBody.media[0] and an unrelated media record multiBody.media[1]
    const prod2Res = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Shared Media Product',
        price: 799,
        category: 'Women',
        description: 'Shares one media item with Product 1',
        image: multiBody.media[0].mediaUrl,
        images: [multiBody.media[0].mediaUrl],
        mediaIds: [multiBody.media[0]._id],
        sizes: [{ size: 'S', stock: 5 }],
      }),
    });
    const product2 = await prod2Res.json();
    createdProductIds.push(product2._id);

    // Delete product1 with deleteMedia=true
    const delProd1Res = await fetch(`${baseUrl}/api/products/${product1._id}?deleteMedia=true`, {
      method: 'DELETE',
    });
    assert.strictEqual(delProd1Res.status, 200);

    // Exclusively owned media (upload1 & video) should be cleaned up; SHARED media[0] and UNRELATED media[1] MUST survive!
    assert.strictEqual(await Media.findById(upload1.media._id), null, 'Exclusively owned product media should be removed');
    assert.ok(await Media.findById(multiBody.media[0]._id), 'Shared media referenced by Product 2 MUST NOT be deleted');
    assert.ok(await Media.findById(multiBody.media[1]._id), 'Unrelated media MUST NOT be deleted');
    console.log('   PASS: Deleting product preserves shared and unrelated media');

    console.log('9. Testing Delete Single Image Endpoint (DELETE /api/media/:id)...');
    const delMediaRes = await fetch(`${baseUrl}/api/media/${multiBody.media[1]._id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.strictEqual(delMediaRes.status, 200);
    assert.strictEqual(await Media.findById(multiBody.media[1]._id), null);
    assert.ok(!mockDrive._state.files.has(multiBody.media[1].driveFileId), 'File must be deleted from Drive');
    console.log('   PASS: Single media deleted from both Google Drive and MongoDB');

    console.log('10. Testing Invalid File Type Rejection...');
    const badForm = new FormData();
    badForm.append('file', new Blob(['malicious script'], { type: 'application/x-msdownload' }), 'virus.exe');
    const badRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: badForm,
    });
    assert.strictEqual(badRes.status, 400);
    const badBody = await badRes.json();
    assert.strictEqual(badBody.code, 'INVALID_FILE_TYPE');
    console.log('   PASS: Invalid file type rejected with HTTP 400');

    console.log('11. Testing Oversized File Rejection...');
    const oversizedBuf = Buffer.alloc(1.3 * 1024 * 1024, 1); // 1.3 MB > 1 MB test image limit
    const bigForm = new FormData();
    bigForm.append('file', new Blob([oversizedBuf], { type: 'image/jpeg' }), 'huge-photo.jpg');
    const bigRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: bigForm,
    });
    assert.strictEqual(bigRes.status, 413);
    const bigBody = await bigRes.json();
    assert.strictEqual(bigBody.code, 'FILE_TOO_LARGE');
    console.log('   PASS: Oversized image rejected with HTTP 413');

    console.log('12. Testing Google Drive Transient Retry & Permanent Failure Handling...');
    // First test retry recovery (fail 2 times with 503, succeed on attempt 3)
    mockDrive._setFailNextCreate(2);
    const retryPng = await makePngBuffer({ r: 100, g: 40, b: 200 });
    const retryForm = new FormData();
    retryForm.append('file', new Blob([retryPng], { type: 'image/png' }), 'retry-item.png');
    retryForm.append('mediaType', 'banner');
    const retryRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: retryForm,
    });
    assert.strictEqual(retryRes.status, 201, 'Upload should succeed after transient 503 retries');
    const retryBody = await retryRes.json();
    createdMediaIds.push(retryBody.media._id);

    // Next test permanent failure returns clean 502 error and cleans up temp files
    mockDrive._setAlwaysFailCreate(true);
    const failPng = await makePngBuffer({ r: 15, g: 15, b: 15 });
    const failForm = new FormData();
    failForm.append('file', new Blob([failPng], { type: 'image/png' }), 'fail-item.png');
    const failRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: failForm,
    });
    assert.strictEqual(failRes.status, 502, 'Persistent Drive failure should return clean 502');
    mockDrive._setAlwaysFailCreate(false);

    // Verify backend/tmp has zero leftover temp files!
    const leftoverTmp = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR) : [];
    assert.strictEqual(leftoverTmp.length, 0, `Expected 0 leftover temp files, found: ${leftoverTmp.join(', ')}`);
    console.log('   PASS: Drive retry recovery, graceful 502 error handling, and zero leftover temp files verified!');

    console.log('\nALL 12 BACKEND GOOGLE DRIVE MEDIA TESTS PASSED!');
  } finally {
    // Clean up all test records from MongoDB Atlas so production database stays spotless
    if (createdProductIds.length > 0) {
      await Product.deleteMany({ _id: { $in: createdProductIds } });
    }
    if (createdMediaIds.length > 0) {
      await Media.deleteMany({ _id: { $in: createdMediaIds } });
    }
    googleDriveService.setDriveClientForTesting(null);
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  }
}

runTests().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
