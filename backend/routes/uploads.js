const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const { clerkMiddleware, getAuth } = require("@clerk/express");
const pool = require("../db");

const router = express.Router();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WebP and AVIF images are allowed."));
    }
  },
});

router.use(clerkMiddleware());

function uploadToCloudinary(buffer, userId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `elements/users/${userId}`,
        resource_type: "image",
        transformation: [
          { width: 1600, height: 1600, crop: "limit" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

router.post("/image", upload.single("image"), async (req, res) => {
  try {
    const { userId } = getAuth(req);

    if (!userId) {
      return res.status(401).json({ message: "Please sign in first." });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please select an image." });
    }

    const [users] = await pool.query(
      "SELECT id FROM users WHERE clerk_user_id = ? LIMIT 1",
      [userId]
    );

    if (!users.length) {
      return res.status(404).json({
        message: "User profile not found. Please refresh your account.",
      });
    }

    const result = await uploadToCloudinary(req.file.buffer, userId);

    res.status(201).json({
      message: "Image uploaded successfully.",
      image_url: result.secure_url,
      public_id: result.public_id,
    });
  } catch (error) {
    console.error("Image upload error:", error.message);

    res.status(500).json({
      message: "Image upload failed.",
    });
  }
});

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message:
        error.code === "LIMIT_FILE_SIZE"
          ? "Image must be 8MB or smaller."
          : error.message,
    });
  }

  if (error) {
    return res.status(400).json({ message: error.message });
  }

  next();
});

module.exports = router;