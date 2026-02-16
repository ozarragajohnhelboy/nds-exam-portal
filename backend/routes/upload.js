const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Use local disk upload when:
// - USE_LOCAL_UPLOAD=true (explicit override for dev), OR
// - not production, OR no GCS bucket (avoids "Could not load default credentials")
const useLocalUpload =
  process.env.USE_LOCAL_UPLOAD === 'true' ||
  process.env.USE_LOCAL_UPLOAD === '1' ||
  process.env.NODE_ENV !== 'production' ||
  !process.env.GCS_BUCKET_NAME;
const uploadsDir = path.join(__dirname, '..', 'uploads');

if (useLocalUpload && !fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Local development: save to disk
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});

const multerLocal = multer({
  storage: diskStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).single('image');

// GCS bucket is only created when we actually need it (avoids loading credentials at startup)
let bucket = null;
function getGcsBucket() {
  if (bucket) return bucket;
  const { Storage } = require('@google-cloud/storage');
  bucket = new Storage().bucket(process.env.GCS_BUCKET_NAME);
  return bucket;
}

const multerMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).single('image');

function handleLocalUpload(req, res) {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  return res.status(200).json({
    message: 'Upload successful',
    url: `${baseUrl}/api/uploads/${req.file.filename}`,
  });
}

function handleGcsUpload(req, res) {
  const bucketName = process.env.GCS_BUCKET_NAME;
  const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(req.file.originalname)}`;
  const blob = getGcsBucket().file(uniqueFilename);

  const blobStream = blob.createWriteStream({
    resumable: false,
    contentType: req.file.mimetype,
    // No predefinedAcl: uniform bucket-level access does not allow per-object ACLs.
    // Make the bucket (or objects) public via bucket IAM if needed.
  });

  blobStream.on('error', (uploadErr) => {
    if (!res.headersSent) {
      console.error('GCS Upload Error:', uploadErr);
      return res.status(500).json({ error: 'Cloud Storage upload failed' });
    }
  });

  blobStream.on('finish', () => {
    const publicUrl = `https://storage.googleapis.com/${bucketName}/${blob.name}`;
    if (!res.headersSent) {
      return res.status(200).json({
        message: 'Upload successful',
        url: publicUrl,
      });
    }
  });

  blobStream.end(req.file.buffer);
}

module.exports = () => {
  router.post('/images', (req, res) => {
    const uploadMiddleware = useLocalUpload ? multerLocal : multerMemory;

    uploadMiddleware(req, res, async (err) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: `Multer Error: ${err.message}` });
      }
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      try {
        if (useLocalUpload) {
          handleLocalUpload(req, res);
        } else {
          handleGcsUpload(req, res);
        }
      } catch (catchErr) {
        console.error('Upload Error:', catchErr);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
    });
  });

  return router;
};
