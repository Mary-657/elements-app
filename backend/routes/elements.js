const express = require("express");
const { clerkMiddleware, getAuth } = require("@clerk/express");
const pool = require("../db");

const router = express.Router();

router.use(clerkMiddleware());

// Get the authenticated user's MySQL ID.
async function getDatabaseUser(req, res) {
  const { isAuthenticated, userId } = getAuth(req);

  if (!isAuthenticated || !userId) {
    res.status(401).json({
      message: "Please sign in to continue.",
    });
    return null;
  }

  const [users] = await pool.execute(
    "SELECT id FROM users WHERE clerk_user_id = ? LIMIT 1",
    [userId]
  );

  if (!users.length) {
    res.status(404).json({
      message: "Your account has not been synchronized with Elements yet.",
    });
    return null;
  }

  return users[0].id;
}

function validHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function validElementId(value) {
  return /^\d+$/.test(value) && Number(value) > 0;
}

// GET /api/auth/elements
// Retrieve the signed-in user's Elements.
router.get("/", async (req, res) => {
  try {
    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [elements] = await pool.execute(
      `SELECT id, user_id, title, description, category,
              image_url, source_url, photographer,
              photographer_url, created_at, updated_at
       FROM elements
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.json({
      count: elements.length,
      elements,
    });
  } catch (error) {
    console.error("Fetch elements error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve your Elements.",
    });
  }
});

// GET /api/auth/elements/:id
// Retrieve one Element belonging to the signed-in user.
router.get("/:id", async (req, res) => {
  try {
    if (!validElementId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid Element ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [elements] = await pool.execute(
      `SELECT id, user_id, title, description, category,
              image_url, source_url, photographer,
              photographer_url, created_at, updated_at
       FROM elements
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [Number(req.params.id), userId]
    );

    if (!elements.length) {
      return res.status(404).json({
        message: "Element not found.",
      });
    }

    return res.json({ element: elements[0] });
  } catch (error) {
    console.error("Fetch single element error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve this Element.",
    });
  }
});

// POST /api/auth/elements
// Create a new Element.
router.post("/", async (req, res) => {
  try {
    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const {
      title,
      description = "",
      category = "",
      image_url,
      source_url = null,
      photographer = null,
      photographer_url = null,
    } = req.body || {};

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 255
    ) {
      return res.status(400).json({
        message: "A title of up to 255 characters is required.",
      });
    }

    if (!validHttpUrl(image_url)) {
      return res.status(400).json({
        message: "Please provide a valid image URL.",
      });
    }

    if (
      typeof description !== "string" ||
      typeof category !== "string" ||
      category.length > 100
    ) {
      return res.status(400).json({
        message: "Invalid description or category.",
      });
    }

    if (image_url.length > 2048) {
      return res.status(400).json({
        message: "Image URL is too long.",
      });
    }

    if (
      source_url !== null &&
      (!validHttpUrl(source_url) || source_url.length > 2048)
    ) {
      return res.status(400).json({
        message: "Invalid source URL.",
      });
    }

    if (
      photographer !== null &&
      (typeof photographer !== "string" || photographer.length > 255)
    ) {
      return res.status(400).json({
        message: "Invalid photographer name.",
      });
    }

    if (
      photographer_url !== null &&
      (!validHttpUrl(photographer_url) || photographer_url.length > 2048)
    ) {
      return res.status(400).json({
        message: "Invalid photographer URL.",
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO elements
       (user_id, title, description, category, image_url,
        source_url, photographer, photographer_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        title.trim(),
        description.trim(),
        category.trim(),
        image_url.trim(),
        source_url?.trim() || null,
        photographer?.trim() || null,
        photographer_url?.trim() || null,
      ]
    );

    const [created] = await pool.execute(
      "SELECT * FROM elements WHERE id = ? AND user_id = ?",
      [result.insertId, userId]
    );

    return res.status(201).json({
      message: "Element created successfully.",
      element: created[0],
    });
  } catch (error) {
    console.error("Create element error:", error.message);

    return res.status(500).json({
      message: "Unable to create this Element.",
    });
  }
});

// PUT /api/auth/elements/:id
// Update an Element belonging to the signed-in user.
router.put("/:id", async (req, res) => {
  try {
    if (!validElementId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid Element ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const allowedFields = [
      "title",
      "description",
      "category",
      "image_url",
      "source_url",
      "photographer",
      "photographer_url",
    ];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (!Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
        continue;
      }

      const value = req.body[field];

      if (field === "title") {
        if (
          typeof value !== "string" ||
          !value.trim() ||
          value.trim().length > 255
        ) {
          return res.status(400).json({
            message: "Invalid Element title.",
          });
        }
        updates.push("title = ?");
        values.push(value.trim());
      } else if (field === "description") {
        if (typeof value !== "string") {
          return res.status(400).json({
            message: "Invalid description.",
          });
        }
        updates.push("description = ?");
        values.push(value.trim());
      } else if (field === "category") {
        if (typeof value !== "string" || value.length > 100) {
          return res.status(400).json({
            message: "Invalid category.",
          });
        }
        updates.push("category = ?");
        values.push(value.trim());
      } else if (field === "image_url") {
        if (!validHttpUrl(value) || value.length > 2048) {
          return res.status(400).json({
            message: "Invalid image URL.",
          });
        }
        updates.push("image_url = ?");
        values.push(value.trim());
      } else if (field === "source_url") {
        if (value !== null && (!validHttpUrl(value) || value.length > 2048)) {
          return res.status(400).json({
            message: "Invalid source URL.",
          });
        }
        updates.push("source_url = ?");
        values.push(value?.trim() || null);
      } else if (field === "photographer") {
        if (value !== null && (typeof value !== "string" || value.length > 255)) {
          return res.status(400).json({
            message: "Invalid photographer name.",
          });
        }
        updates.push("photographer = ?");
        values.push(value?.trim() || null);
      } else if (field === "photographer_url") {
        if (
          value !== null &&
          (!validHttpUrl(value) || value.length > 2048)
        ) {
          return res.status(400).json({
            message: "Invalid photographer URL.",
          });
        }
        updates.push("photographer_url = ?");
        values.push(value?.trim() || null);
      }
    }

    if (!updates.length) {
      return res.status(400).json({
        message: "No valid fields were provided to update.",
      });
    }

    values.push(Number(req.params.id), userId);

    const [result] = await pool.execute(
      `UPDATE elements
       SET ${updates.join(", ")}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (!result.affectedRows) {
      const [existing] = await pool.execute(
        "SELECT id FROM elements WHERE id = ? AND user_id = ?",
        [Number(req.params.id), userId]
      );

      if (!existing.length) {
        return res.status(404).json({
          message: "Element not found.",
        });
      }
    }

    const [updated] = await pool.execute(
      "SELECT * FROM elements WHERE id = ? AND user_id = ?",
      [Number(req.params.id), userId]
    );

    return res.json({
      message: "Element updated successfully.",
      element: updated[0],
    });
  } catch (error) {
    console.error("Update element error:", error.message);

    return res.status(500).json({
      message: "Unable to update this Element.",
    });
  }
});

// DELETE /api/auth/elements/:id
// Delete an Element belonging to the signed-in user.
router.delete("/:id", async (req, res) => {
  try {
    if (!validElementId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid Element ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [result] = await pool.execute(
      "DELETE FROM elements WHERE id = ? AND user_id = ?",
      [Number(req.params.id), userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Element not found.",
      });
    }

    return res.json({
      message: "Element deleted successfully.",
    });
  } catch (error) {
    console.error("Delete element error:", error.message);

    return res.status(500).json({
      message: "Unable to delete this Element.",
    });
  }
});

module.exports = router;