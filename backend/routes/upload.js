const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { Storage } = require('@google-cloud/storage');

// 1. Initialize Google Cloud Storage
const storageClient = new Storage();
const bucketName = process.env.GCS_BUCKET_NAME; 
const bucket = storageClient.bucket(bucketName);

// 2. Configure Multer to use Memory Storage (Required for Serverless)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) return cb(null, true);
        cb(new Error('Only image files are allowed!'));
    }
});

module.exports = () => {
    // 3. THE UPLOAD ROUTE
    router.post('/images', upload.single('image'), async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            // Create a unique filename
            const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(req.file.originalname)}`;
            const blob = bucket.file(uniqueFilename);
            
            // Create a write stream to GCS
            const blobStream = blob.createWriteStream({
                resumable: false,
                contentType: req.file.mimetype,
                public: true // Optional: Makes the file public immediately
            });

            blobStream.on('error', (err) => {
                console.error('GCS Upload Error:', err);
                res.status(500).json({ error: 'Failed to upload to Cloud Storage' });
            });

            blobStream.on('finish', () => {
                // The public URL for the file
                const publicUrl = `https://storage.googleapis.com/${bucket.name}/${blob.name}`;
                res.json({ url: publicUrl });
            });

            // Write the buffer from Multer to GCS
            blobStream.end(req.file.buffer);

        } catch (err) {
            console.error('Upload Controller Error:', err);
            res.status(500).json({ error: 'Internal server error during upload' });
        }
    });

    return router;
};