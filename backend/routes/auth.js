const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { randomBytes } = require("node:crypto");
const pool = require("../db");

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

router.get("/google/client-id", (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({
      message: "Google sign-in is not configured on the server.",
    });
  }

  return res.json({ clientId: process.env.GOOGLE_CLIENT_ID });
});

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

async function findGoogleUser(googleSub, email) {
  const [googleUsers] = await pool.execute(
    "SELECT id, username, email, google_sub, full_name, avatar_url FROM users WHERE google_sub = ? LIMIT 1",
    [googleSub]
  );
  if (googleUsers.length > 0) return googleUsers[0];

  const [emailUsers] = await pool.execute(
    "SELECT id, username, email, google_sub, full_name, avatar_url FROM users WHERE email = ? LIMIT 1",
    [email]
  );
  return emailUsers[0] || null;
}

router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Username, email and password are required.",
      });
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (
      cleanUsername.length < 3 ||
      cleanUsername.length > 50 ||
      !/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)
    ) {
      return res.status(400).json({
        message:
          "Username must be 3-50 characters and contain only letters, numbers, dots, underscores or hyphens.",
      });
    }

    if (
      cleanEmail.length > 191 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        message: "Password must be between 8 and 72 characters.",
      });
    }

    const [existingUsers] = await pool.execute(
      "SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1",
      [cleanEmail, cleanUsername]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        message: "That email or username is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [cleanUsername, cleanEmail, passwordHash]
    );
    const user = {
      id: result.insertId,
      username: cleanUsername,
      email: cleanEmail,
    };
    const token = createToken(user);

    return res.status(201).json({
      message: "Account created successfully.",
      token,
      user,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "That email or username is already registered.",
      });
    }

    console.error("Registration error:", error.message);
    return res.status(500).json({
      message: "Unable to create your account right now.",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const [users] = await pool.execute(
      "SELECT id, username, email, password_hash FROM users WHERE email = ? LIMIT 1",
      [cleanEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const userRecord = users[0];
    const passwordMatches = await bcrypt.compare(
      password,
      userRecord.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const user = {
      id: userRecord.id,
      username: userRecord.username,
      email: userRecord.email,
    };
    const token = createToken(user);

    return res.json({
      message: "Login successful.",
      token,
      user,
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      message: "Unable to log in right now.",
    });
  }
});

router.post("/google", async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.JWT_SECRET) {
      return res.status(503).json({
        message: "Google sign-in is not configured on the server.",
      });
    }

    const { credential } = req.body || {};
    if (typeof credential !== "string" || !credential) {
      return res.status(400).json({
        message: "A Google credential is required.",
      });
    }

    let ticket;
    try {
      ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
    } catch {
      return res.status(401).json({
        message: "Google could not verify this sign-in. Please try again.",
      });
    }
    const profile = ticket.getPayload();

    if (
      !profile?.sub ||
      !profile.email ||
      profile.email_verified !== true
    ) {
      return res.status(401).json({
        message: "Google could not verify this account.",
      });
    }

    const email = profile.email.trim().toLowerCase();
    if (email.length > 191) {
      return res.status(400).json({
        message: "The verified Google email address is too long.",
      });
    }
    let userRecord = await findGoogleUser(profile.sub, email);

    if (userRecord?.google_sub && userRecord.google_sub !== profile.sub) {
      return res.status(409).json({
        message: "This email is already linked to another Google account.",
      });
    }

    if (userRecord && userRecord.email !== email) {
      const [emailOwners] = await pool.execute(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [email]
      );
      if (emailOwners.length > 0 && emailOwners[0].id !== userRecord.id) {
        return res.status(409).json({
          message: "This verified email is already in use by another account.",
        });
      }
    }

    if (!userRecord) {
      const passwordHash = await bcrypt.hash(
        randomBytes(32).toString("hex"),
        12
      );
      const usernameBase =
        (email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 38) ||
          "google_user");
      let createdUser;

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const username = `${usernameBase}_${randomBytes(4).toString("hex")}`;

        try {
          const [result] = await pool.execute(
            "INSERT INTO users (username, email, password_hash, google_sub, full_name, avatar_url) VALUES (?, ?, ?, ?, ?, ?)",
            [
              username,
              email,
              passwordHash,
              profile.sub,
              profile.name || null,
              profile.picture || null,
            ]
          );
          createdUser = {
            id: result.insertId,
            username,
            email,
            full_name: profile.name || null,
            avatar_url: profile.picture || null,
          };
          break;
        } catch (error) {
          if (error.code !== "ER_DUP_ENTRY") throw error;

          userRecord = await findGoogleUser(profile.sub, email);
          if (userRecord) {
            if (
              userRecord.google_sub &&
              userRecord.google_sub !== profile.sub
            ) {
              return res.status(409).json({
                message:
                  "This email is already linked to another Google account.",
              });
            }
            break;
          }
        }
      }

      if (!userRecord && !createdUser) {
        return res.status(409).json({
          message: "Could not create a unique account. Please try again.",
        });
      }

      userRecord = userRecord || createdUser;
    }

    await pool.execute(
      "UPDATE users SET email = ?, google_sub = ?, full_name = COALESCE(full_name, ?), avatar_url = COALESCE(avatar_url, ?) WHERE id = ?",
      [
        email,
        profile.sub,
        profile.name || null,
        profile.picture || null,
        userRecord.id,
      ]
    );
    const [updatedUsers] = await pool.execute(
      "SELECT id, username, email, full_name, avatar_url FROM users WHERE id = ?",
      [userRecord.id]
    );
    userRecord = updatedUsers[0];

    const user = {
      id: userRecord.id,
      username: userRecord.username,
      name: userRecord.full_name || profile.name || userRecord.username,
      email: userRecord.email,
      avatar: userRecord.avatar_url || profile.picture || "",
      bio: "",
    };

    return res.json({
      message: "Google sign-in successful.",
      token: createToken(user),
      user,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "This Google account is already linked to another user.",
      });
    }

    console.error("Google sign-in error:", error.message);
    return res.status(500).json({
      message: "Unable to sign in with Google right now.",
    });
  }
});
router.use("/clerk", require("./clerk"));
router.use("/elements", require("./elements"));
router.use("/boards", require("./boards"));
router.use("/saved", require("./saved"));
router.use("/profile", require("./profile"));
router.use("/discover", require("./discover"));
router.use("/uploads", require("./uploads"));
module.exports = router;
