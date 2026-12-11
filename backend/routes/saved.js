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

function validId(value) {
  return /^\d+$/.test(value) && Number(value) > 0;
}

// GET /api/auth/saved
// Get all saved Elements.
router.get("/", async (req, res) => {
  try {
    const userId = await getUserId(req, res);
    if (!userId) return;

    const [elements] = await pool.execute(
      `SELECT
         e.id, e.user_id, e.title, e.description,
         e.category, e.image_url, e.source_url,
         e.photographer, e.photographer_url,
         s.created_at AS saved_at
       FROM saved_elements s
       INNER JOIN elements e ON e.id = s.element_id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`,
      [userId]
    );

    return res.json({
      count: elements.length,
      elements,
    });
  } catch (error) {
    console.error("Fetch saved Elements error:", error.message);
    return res.status(500).json({
      message: "Unable to retrieve saved Elements.",
    });
  }
});

// POST /api/auth/saved/:elementId
// Save an Element.
router.post("/:elementId", async (req, res) => {
  try {
    if (!validId(req.params.elementId)) {
      return res.status(400).json({ message: "Invalid Element ID." });
    }

    const userId = await getUserId(req, res);
    if (!userId) return;

    const elementId = Number(req.params.elementId);

    const [elements] = await pool.execute(
      "SELECT id FROM elements WHERE id = ?",
      [elementId]
    );

    if (!elements.length) {
      return res.status(404).json({ message: "Element not found." });
    }

    const [result] = await pool.execute(
      `INSERT IGNORE INTO saved_elements (user_id, element_id)
       VALUES (?, ?)`,
      [userId, elementId]
    );

    return res.status(result.affectedRows ? 201 : 200).json({
      message: result.affectedRows
        ? "Element saved successfully."
        : "Element is already saved.",
      saved: true,
    });
  } catch (error) {
    console.error("Save Element error:", error.message);
    return res.status(500).json({
      message: "Unable to save this Element.",
    });
  }
});

// DELETE /api/auth/saved/:elementId
// Unsave an Element.
router.delete("/:elementId", async (req, res) => {
  try {
    if (!validId(req.params.elementId)) {
      return res.status(400).json({ message: "Invalid Element ID." });
    }

    const userId = await getUserId(req, res);
    if (!userId) return;

    const [result] = await pool.execute(
      `DELETE FROM saved_elements
       WHERE user_id = ? AND element_id = ?`,
      [userId, Number(req.params.elementId)]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "This Element is not in your saved items.",
      });
    }

    return res.json({
      message: "Element removed from saved items.",
      saved: false,
    });
  } catch (error) {
    console.error("Unsave Element error:", error.message);
    return res.status(500).json({
      message: "Unable to remove this saved Element.",
    });
  }
});

// GET /api/auth/saved/:elementId/status
// Check whether an Element is saved.
router.get("/:elementId/status", async (req, res) => {
  try {
    if (!validId(req.params.elementId)) {
      return res.status(400).json({ message: "Invalid Element ID." });
    }

    const userId = await getUserId(req, res);
    if (!userId) return;

    const [rows] = await pool.execute(
      `SELECT 1 FROM saved_elements
       WHERE user_id = ? AND element_id = ?
       LIMIT 1`,
      [userId, Number(req.params.elementId)]
    );

    return res.json({ saved: rows.length > 0 });
  } catch (error) {
    console.error("Saved status error:", error.message);
    return res.status(500).json({
      message: "Unable to check saved status.",
    });
  }
});

module.exports = router;