const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { Storage } = require('@google-cloud/storage');

const storageClient = new Storage();
const bucketName = process.env.GCS_BUCKET_NAME;
const bucket = storageClient.bucket(bucketName);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).single('image'); // Move .single() here for cleaner usage

module.exports = () => {
    router.post('/images', (req, res) => {
        // 1. Manually call upload to catch Multer-specific errors
        upload(req, res, async (err) => {
            if (err instanceof multer.MulterError) {
                return res.status(400).json({ error: `Multer Error: ${err.message}` });
            } else if (err) {
                return res.status(400).json({ error: err.message });
            }

            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            try {
                const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(req.file.originalname)}`;
                const blob = bucket.file(uniqueFilename);

                const blobStream = blob.createWriteStream({
                    resumable: false,
                    contentType: req.file.mimetype,
                    // 'publicRead' is the more reliable predefined ACL for most buckets
                    predefinedAcl: 'publicRead',
                });

                blobStream.on('error', (uploadErr) => {
                    if (!res.headersSent) {
                        console.error('GCS Upload Error:', uploadErr);
                        return res.status(500).json({ error: 'Cloud Storage upload failed' });
                    }
                });

                blobStream.on('finish', () => {
                    // Use the standardized public URL format
                    const publicUrl = `https://storage.googleapis.com/${bucketName}/${blob.name}`;
                    if (!res.headersSent) {
                        return res.status(200).json({
                            message: 'Upload successful',
                            url: publicUrl
                        });
                    }
                });

                // Send the buffer to GCS
                blobStream.end(req.file.buffer);

            } catch (catchErr) {
                console.error('Logic Error:', catchErr);
                if (!res.headersSent) {
                    console.error('Logic Error:', catchErr);
                    res.status(500).json({ error: 'Internal server error' });
                };
            }
        });
    });

    return router;
};