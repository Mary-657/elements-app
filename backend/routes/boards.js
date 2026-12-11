const express = require("express");
const { clerkMiddleware, getAuth } = require("@clerk/express");
const pool = require("../db");

const router = express.Router();

router.use(clerkMiddleware());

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

function validId(value) {
  return /^\d+$/.test(value) && Number(value) > 0;
}

// GET /api/auth/boards
// Get all boards belonging to the signed-in user.
router.get("/", async (req, res) => {
  try {
    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [boards] = await pool.execute(
      `SELECT
         b.id,
         b.user_id,
         b.name,
         b.description,
         b.created_at,
         b.updated_at,
         COUNT(be.element_id) AS element_count
       FROM boards b
       LEFT JOIN board_elements be ON be.board_id = b.id
       WHERE b.user_id = ?
       GROUP BY b.id
       ORDER BY b.created_at DESC`,
      [userId]
    );

    return res.json({
      count: boards.length,
      boards,
    });
  } catch (error) {
    console.error("Fetch boards error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve your boards.",
    });
  }
});

// POST /api/auth/boards
// Create a new board.
router.post("/", async (req, res) => {
  try {
    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const { name, description = "" } = req.body || {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        message: "Board name is required and must be under 100 characters.",
      });
    }

    if (typeof description !== "string") {
      return res.status(400).json({
        message: "Board description must be text.",
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO boards (user_id, name, description)
       VALUES (?, ?, ?)`,
      [userId, name.trim(), description.trim()]
    );

    const [created] = await pool.execute(
      `SELECT id, user_id, name, description, created_at, updated_at
       FROM boards
       WHERE id = ? AND user_id = ?`,
      [result.insertId, userId]
    );

    return res.status(201).json({
      message: "Board created successfully.",
      board: {
        ...created[0],
        element_count: 0,
      },
    });
  } catch (error) {
    console.error("Create board error:", error.message);

    return res.status(500).json({
      message: "Unable to create your board.",
    });
  }
});

// GET /api/auth/boards/:id
// Get one board and its Elements.
router.get("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid board ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [boards] = await pool.execute(
      `SELECT id, user_id, name, description, created_at, updated_at
       FROM boards
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [Number(req.params.id), userId]
    );

    if (!boards.length) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    const [elements] = await pool.execute(
      `SELECT
         e.id,
         e.user_id,
         e.title,
         e.description,
         e.category,
         e.image_url,
         e.source_url,
         e.photographer,
         e.photographer_url,
         be.created_at AS saved_at
       FROM board_elements be
       INNER JOIN elements e ON e.id = be.element_id
       WHERE be.board_id = ?
       ORDER BY be.created_at DESC`,
      [Number(req.params.id)]
    );

    return res.json({
      board: {
        ...boards[0],
        element_count: elements.length,
        elements,
      },
    });
  } catch (error) {
    console.error("Fetch board details error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve this board.",
    });
  }
});

// PUT /api/auth/boards/:id
// Rename a board or update its description.
router.put("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid board ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const { name, description } = req.body || {};
    const updates = [];
    const values = [];

    if (Object.prototype.hasOwnProperty.call(req.body || {}, "name")) {
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          message: "Board name must be between 1 and 100 characters.",
        });
      }

      updates.push("name = ?");
      values.push(name.trim());
    }

    if (
      Object.prototype.hasOwnProperty.call(
        req.body || {},
        "description"
      )
    ) {
      if (typeof description !== "string") {
        return res.status(400).json({
          message: "Board description must be text.",
        });
      }

      updates.push("description = ?");
      values.push(description.trim());
    }

    if (!updates.length) {
      return res.status(400).json({
        message: "Provide a board name or description to update.",
      });
    }

    values.push(Number(req.params.id), userId);

    const [result] = await pool.execute(
      `UPDATE boards
       SET ${updates.join(", ")}
       WHERE id = ? AND user_id = ?`,
      values
    );

    const [updated] = await pool.execute(
      `SELECT id, user_id, name, description, created_at, updated_at
       FROM boards
       WHERE id = ? AND user_id = ?`,
      [Number(req.params.id), userId]
    );

    if (!updated.length) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    return res.json({
      message: "Board updated successfully.",
      board: updated[0],
    });
  } catch (error) {
    console.error("Update board error:", error.message);

    return res.status(500).json({
      message: "Unable to update this board.",
    });
  }
});

// DELETE /api/auth/boards/:id
// Delete a board belonging to the signed-in user.
router.delete("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid board ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [boards] = await connection.execute(
        "SELECT id FROM boards WHERE id = ? AND user_id = ? FOR UPDATE",
        [Number(req.params.id), userId]
      );

      if (!boards.length) {
        await connection.rollback();

        return res.status(404).json({
          message: "Board not found.",
        });
      }

      await connection.execute(
        "DELETE FROM board_elements WHERE board_id = ?",
        [Number(req.params.id)]
      );

      await connection.execute(
        "DELETE FROM boards WHERE id = ? AND user_id = ?",
        [Number(req.params.id), userId]
      );

      await connection.commit();

      return res.json({
        message: "Board deleted successfully.",
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Delete board error:", error.message);

    return res.status(500).json({
      message: "Unable to delete this board.",
    });
  }
});

// POST /api/auth/boards/:id/elements
// Add an existing Element to a board.
router.post("/:id/elements", async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid board ID.",
      });
    }

    const { element_id } = req.body || {};

    if (!validId(String(element_id ?? ""))) {
      return res.status(400).json({
        message: "A valid element_id is required.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [boards] = await pool.execute(
      "SELECT id FROM boards WHERE id = ? AND user_id = ?",
      [Number(req.params.id), userId]
    );

    if (!boards.length) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    const [elements] = await pool.execute(
      "SELECT id FROM elements WHERE id = ?",
      [Number(element_id)]
    );

    if (!elements.length) {
      return res.status(404).json({
        message: "Element not found.",
      });
    }

    const [result] = await pool.execute(
      `INSERT IGNORE INTO board_elements (board_id, element_id)
       VALUES (?, ?)`,
      [Number(req.params.id), Number(element_id)]
    );

    return res.status(result.affectedRows ? 201 : 200).json({
      message: result.affectedRows
        ? "Element added to board."
        : "Element is already in this board.",
    });
  } catch (error) {
    console.error("Add board element error:", error.message);

    return res.status(500).json({
      message: "Unable to add this Element to the board.",
    });
  }
});

// DELETE /api/auth/boards/:id/elements/:elementId
// Remove an Element from a board without deleting the Element itself.
router.delete("/:id/elements/:elementId", async (req, res) => {
  try {
    if (
      !validId(req.params.id) ||
      !validId(req.params.elementId)
    ) {
      return res.status(400).json({
        message: "Invalid board or Element ID.",
      });
    }

    const userId = await getDatabaseUser(req, res);
    if (!userId) return;

    const [boards] = await pool.execute(
      "SELECT id FROM boards WHERE id = ? AND user_id = ?",
      [Number(req.params.id), userId]
    );

    if (!boards.length) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    const [result] = await pool.execute(
      `DELETE FROM board_elements
       WHERE board_id = ? AND element_id = ?`,
      [Number(req.params.id), Number(req.params.elementId)]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Element was not found in this board.",
      });
    }

    return res.json({
      message: "Element removed from board successfully.",
    });
  } catch (error) {
    console.error("Remove board element error:", error.message);

    return res.status(500).json({
      message: "Unable to remove this Element from the board.",
    });
  }
});

module.exports = router;