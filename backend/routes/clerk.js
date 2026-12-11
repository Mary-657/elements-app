const express = require("express");
const bcrypt = require("bcryptjs");
const { randomBytes } = require("node:crypto");
const {
  clerkMiddleware,
  clerkClient,
  getAuth,
} = require("@clerk/express");

const pool = require("../db");

const router = express.Router();

// Clerk authentication applies to this router only.
router.use(clerkMiddleware());

function createUsername(email) {
  const base =
    email
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "")
      .slice(0, 35) || "elements_user";

  return `${base}_${randomBytes(4).toString("hex")}`;
}

function formatUser(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.full_name || user.username,
    email: user.email,
    avatar: user.avatar_url || "",
    bio: user.bio || "",
  };
}

// GET /api/auth/clerk/me
// Verify the Clerk session and synchronize the user with MySQL.
router.get("/me", async (req, res) => {
  try {
    const { isAuthenticated, userId } = getAuth(req);

    if (!isAuthenticated || !userId) {
      return res.status(401).json({
        message: "Please sign in to access your account.",
      });
    }

    if (!process.env.CLERK_SECRET_KEY) {
      return res.status(503).json({
        message: "Clerk is not configured on the server.",
      });
    }

    const clerkUser = await clerkClient.users.getUser(userId);

    const primaryEmail = clerkUser.emailAddresses.find(
      (item) => item.id === clerkUser.primaryEmailAddressId
    );

    if (
      !primaryEmail ||
      primaryEmail.verification?.status !== "verified"
    ) {
      return res.status(403).json({
        message: "Please verify your email address first.",
      });
    }

    const email = primaryEmail.emailAddress.toLowerCase().trim();

    const fullName = [
      clerkUser.firstName,
      clerkUser.lastName,
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 100) || null;

    const avatarUrl = clerkUser.imageUrl || null;

    // First look for an account already linked to Clerk.
    const [linkedUsers] = await pool.execute(
      `SELECT id, username, email, clerk_user_id,
              full_name, avatar_url, bio
       FROM users
       WHERE clerk_user_id = ?
       LIMIT 1`,
      [userId]
    );

    let user = linkedUsers[0];

    // If not linked, look for an existing account with this email.
    if (!user) {
      const [emailUsers] = await pool.execute(
        `SELECT id, username, email, clerk_user_id,
                full_name, avatar_url, bio
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
      );

      user = emailUsers[0];

      if (user?.clerk_user_id && user.clerk_user_id !== userId) {
        return res.status(409).json({
          message: "This account is already linked to another Clerk user.",
        });
      }

      if (user) {
        // Link the existing verified-email account to Clerk.
        await pool.execute(
          `UPDATE users
           SET clerk_user_id = ?,
               full_name = COALESCE(full_name, ?),
               avatar_url = COALESCE(avatar_url, ?)
           WHERE id = ?`,
          [userId, fullName, avatarUrl, user.id]
        );
      }
    }

    // Create a new MySQL user if no account exists.
    if (!user) {
      const passwordHash = await bcrypt.hash(
        randomBytes(32).toString("hex"),
        12
      );

      let created = false;

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const username = createUsername(email);

        try {
          const [result] = await pool.execute(
            `INSERT INTO users
             (username, email, password_hash, avatar_url,
              full_name, clerk_user_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              username,
              email,
              passwordHash,
              avatarUrl,
              fullName,
              userId,
            ]
          );

          user = {
            id: result.insertId,
            username,
            email,
            full_name: fullName,
            avatar_url: avatarUrl,
            bio: "",
          };

          created = true;
          break;
        } catch (error) {
          if (error.code === "ER_DUP_ENTRY") {
            // Another request may have created or linked this account.
            const [existing] = await pool.execute(
              `SELECT id, username, email, clerk_user_id,
                      full_name, avatar_url, bio
               FROM users
               WHERE clerk_user_id = ? OR email = ?
               LIMIT 1`,
              [userId, email]
            );

            if (existing.length) {
              user = existing[0];

              if (
                user.clerk_user_id &&
                user.clerk_user_id !== userId
              ) {
                return res.status(409).json({
                  message: "This email belongs to another linked account.",
                });
              }

              await pool.execute(
                `UPDATE users
                 SET clerk_user_id = ?,
                     full_name = COALESCE(full_name, ?),
                     avatar_url = COALESCE(avatar_url, ?)
                 WHERE id = ?`,
                [userId, fullName, avatarUrl, user.id]
              );

              break;
            }

            continue;
          }

          throw error;
        }
      }

      if (!created && !user) {
        return res.status(409).json({
          message: "Unable to create your user record. Please try again.",
        });
      }
    }

    // Return the latest database record.
    const [latestUsers] = await pool.execute(
      `SELECT id, username, email, full_name, avatar_url, bio
       FROM users
       WHERE clerk_user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (!latestUsers.length) {
      return res.status(500).json({
        message: "User synchronization could not be completed.",
      });
    }

    return res.json({
      message: "User synchronized successfully.",
      user: formatUser(latestUsers[0]),
    });
  } catch (error) {
    console.error("Clerk user synchronization error:", error.message);

    return res.status(500).json({
      message: "Unable to synchronize your account right now.",
    });
  }
});

module.exports = router;