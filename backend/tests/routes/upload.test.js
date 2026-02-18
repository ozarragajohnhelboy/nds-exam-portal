process.env.GCS_BUCKET_NAME = 'test-bucket';
process.env.NODE_ENV = 'production';
process.env.USE_LOCAL_UPLOAD = 'false';
const request = require('supertest');
const express = require('express');
const { EventEmitter } = require('events');

// --- 1. MOCK GOOGLE CLOUD STORAGE ---
const mockFile = jest.fn();
const mockBucket = jest.fn();
const mockWriteStream = new EventEmitter();

// We simulate the stream.end() method to immediately trigger the 'finish' event
mockWriteStream.end = jest.fn().mockImplementation(() => {
  mockWriteStream.emit('finish');
});

jest.mock('@google-cloud/storage', () => {
  return {
    Storage: jest.fn().mockImplementation(() => ({
      bucket: () => ({
        file: (name) => ({
          name,
          createWriteStream: () => mockWriteStream
        })
      })
    }))
  };
});

describe('Upload Routes', () => {
  let app;
  let uploadRoutes;

  beforeAll(() => {
    jest.resetModules();
    uploadRoutes = require('../../routes/upload');
  });

  beforeEach(() => {
    process.env.GCS_BUCKET_NAME = 'test-bucket';
    process.env.NODE_ENV = 'production';
    process.env.USE_LOCAL_UPLOAD = 'false';
    jest.clearAllMocks();
    mockWriteStream.end = jest.fn().mockImplementation(() => {
      mockWriteStream.emit('finish');
    });
    app = express();
    app.use('/upload', uploadRoutes());
  });

  it('should return 400 if no file is uploaded', async () => {
    const response = await request(app)
      .post('/upload/images')
      // Sending no file
    
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('No file uploaded');
  });

  it('should upload successfully and return a public URL', async () => {
    const response = await request(app)
      .post('/upload/images')
      .attach('image', Buffer.from('fake-image-content'), 'test-image.png');

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Upload successful');
    expect(response.body.url).toContain('https://storage.googleapis.com/test-bucket/');
    expect(response.body.url).toContain('.png');
  });

  it('should return 500 if the GCS stream errors out', async () => {
    // Override the mock to trigger an error instead of finish
    mockWriteStream.end = jest.fn().mockImplementation(() => {
      mockWriteStream.emit('error', new Error('GCS connection lost'));
    });

    const response = await request(app)
      .post('/upload/images')
      .attach('image', Buffer.from('fake-image-content'), 'test-image.png');

    expect(response.status).toBe(500);
    expect(response.body.error).toBe('Cloud Storage upload failed');
  });

  it('should return 400 if file size exceeds 5MB limit', async () => {
    // Create a buffer larger than 5MB
    const largeBuffer = Buffer.alloc(6 * 1024 * 1024); 

    const response = await request(app)
      .post('/upload/images')
      .attach('image', largeBuffer, 'huge-image.jpg');

    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Multer Error: File too large');
  });

  it('should return 400 if file field name is not "image"', async () => {
    const response = await request(app)
      .post('/upload/images')
      .attach('wrongField', Buffer.from('fake-image-content'), 'test-image.png');

    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Unexpected field');
  });
});

describe('Upload Routes - Local Upload Mode', () => {
  let app;
  let uploadRoutes;
  const fs = require('fs');
  const path = require('path');

  beforeAll(() => {
    // Force local upload mode
    process.env.USE_LOCAL_UPLOAD = 'true';
    process.env.NODE_ENV = 'development';
    delete process.env.GCS_BUCKET_NAME;
    jest.resetModules();
    uploadRoutes = require('../../routes/upload');
  });

  beforeEach(() => {
    process.env.USE_LOCAL_UPLOAD = 'true';
    process.env.NODE_ENV = 'development';
    delete process.env.GCS_BUCKET_NAME;
    app = express();
    app.use('/upload', uploadRoutes());
  });

  afterEach(() => {
    // Clean up uploaded test files
    const uploadsDir = path.join(__dirname, '../../uploads');
    if (fs.existsSync(uploadsDir)) {
      const files = fs.readdirSync(uploadsDir);
      files.forEach(file => {
        if (file.startsWith('test-')) {
          fs.unlinkSync(path.join(uploadsDir, file));
        }
      });
    }
  });

  it('should upload successfully using local disk storage', async () => {
    const response = await request(app)
      .post('/upload/images')
      .attach('image', Buffer.from('fake-image-content'), 'test-image.png');

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Upload successful');
    expect(response.body.url).toContain('/api/uploads/');
    expect(response.body.url).toContain('.png');
    // Should be localhost URL, not GCS
    expect(response.body.url).toContain('http://');
    expect(response.body.url).not.toContain('storage.googleapis.com');
  });
});