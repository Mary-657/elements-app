const express = require("express");
const { clerkMiddleware, getAuth } = require("@clerk/express");
const pool = require("../db");

const router = express.Router();

router.use(clerkMiddleware());

async function getUserId(req, res) {
  const { isAuthenticated, userId } = getAuth(req);

  if (!isAuthenticated || !userId) {
    res.status(401).json({ message: "Please sign in." });
    return null;
  }

  const [users] = await pool.execute(
    "SELECT id FROM users WHERE clerk_user_id = ? LIMIT 1",
    [userId]
  );

  if (!users.length) {
    res.status(404).json({
      message: "Your account has not been synchronized.",
    });
    return null;
  }

  return users[0].id;
}

// GET /api/auth/profile
router.get("/", async (req, res) => {
  try {
    const userId = await getUserId(req, res);
    if (!userId) return;

    const [users] = await pool.execute(
      `SELECT id, username, email, full_name,
              avatar_url, bio, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId]
    );

    if (!users.length) {
      return res.status(404).json({ message: "Profile not found." });
    }

    const [counts] = await pool.execute(
      `SELECT
         (SELECT COUNT(*) FROM elements WHERE user_id = ?) AS elements_count,
         (SELECT COUNT(*) FROM boards WHERE user_id = ?) AS boards_count,
         (SELECT COUNT(*) FROM saved_elements WHERE user_id = ?) AS saved_count`,
      [userId, userId, userId]
    );

    return res.json({
      profile: {
        ...users[0],
        ...counts[0],
      },
    });
  } catch (error) {
    console.error("Fetch profile error:", error.message);
    return res.status(500).json({
      message: "Unable to retrieve your profile.",
    });
  }
});

// PUT /api/auth/profile
router.put("/", async (req, res) => {
  try {
    const userId = await getUserId(req, res);
    if (!userId) return;

    const { username, full_name, bio, avatar_url } = req.body || {};

    const updates = [];
    const values = [];

    if (Object.hasOwn(req.body || {}, "username")) {
      if (
        typeof username !== "string" ||
        username.trim().length < 3 ||
        username.trim().length > 50 ||
        !/^[a-zA-Z0-9_.-]+$/.test(username.trim())
      ) {
        return res.status(400).json({
          message: "Username must be 3-50 valid characters.",
        });
      }

      updates.push("username = ?");
      values.push(username.trim());
    }

    if (Object.hasOwn(req.body || {}, "full_name")) {
      if (
        full_name !== null &&
        (typeof full_name !== "string" || full_name.length > 100)
      ) {
        return res.status(400).json({
          message: "Invalid full name.",
        });
      }

      updates.push("full_name = ?");
      values.push(full_name?.trim() || null);
    }

    if (Object.hasOwn(req.body || {}, "bio")) {
      if (typeof bio !== "string" || bio.length > 1000) {
        return res.status(400).json({
          message: "Bio must be text under 1000 characters.",
        });
      }

      updates.push("bio = ?");
      values.push(bio.trim());
    }

    if (Object.hasOwn(req.body || {}, "avatar_url")) {
      if (avatar_url !== null) {
        try {
          const url = new URL(avatar_url);

          if (
            typeof avatar_url !== "string" ||
            !["http:", "https:"].includes(url.protocol) ||
            avatar_url.length > 2048
          ) {
            throw new Error("Invalid URL");
          }
        } catch {
          return res.status(400).json({
            message: "Please provide a valid avatar URL.",
          });
        }
      }

      updates.push("avatar_url = ?");
      values.push(avatar_url || null);
    }

    if (!updates.length) {
      return res.status(400).json({
        message: "No profile fields provided.",
      });
    }

    values.push(userId);

    await pool.execute(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    const [updated] = await pool.execute(
      `SELECT id, username, email, full_name,
              avatar_url, bio, created_at
       FROM users WHERE id = ?`,
      [userId]
    );

    return res.json({
      message: "Profile updated successfully.",
      profile: updated[0],
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "That username is already taken.",
      });
    }

    console.error("Update profile error:", error.message);
    return res.status(500).json({
      message: "Unable to update your profile.",
    });
  }
});

module.exports = router;