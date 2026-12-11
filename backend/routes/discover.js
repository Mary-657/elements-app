const express = require("express");
const pool = require("../db");

const router = express.Router();

const MAX_LIMIT = 40;

function getPagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(query.limit, 10) || 20)
  );

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

// GET /api/auth/discover
// Public discovery feed with search, category and sorting.
router.get("/", async (req, res) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const search = typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 150)
      : "";

    const category = typeof req.query.category === "string"
      ? req.query.category.trim().slice(0, 100)
      : "";

    const sort = req.query.sort === "oldest"
      ? "ASC"
      : "DESC";

    const conditions = [];
    const values = [];

    if (search) {
      conditions.push(
        "(e.title LIKE ? OR e.description LIKE ? OR e.category LIKE ?)"
      );

      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm, searchTerm);
    }

    if (category && category.toLowerCase() !== "all") {
      conditions.push("e.category = ?");
      values.push(category);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM elements e
       ${whereClause}`,
      values
    );

    const total = Number(countRows[0].total);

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
         e.created_at,
         u.username,
         u.full_name AS creator_name,
         u.avatar_url AS creator_avatar
       FROM elements e
       INNER JOIN users u ON u.id = e.user_id
       ${whereClause}
       ORDER BY e.created_at ${sort}, e.id ${sort}
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    return res.json({
      elements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Discovery feed error:", error.message);

    return res.status(500).json({
      message: "Unable to load the discovery feed.",
    });
  }
});

// GET /api/auth/discover/categories
// Get available categories.
router.get("/categories", async (req, res) => {
  try {
    const [categories] = await pool.execute(
      `SELECT category, COUNT(*) AS element_count
       FROM elements
       WHERE category IS NOT NULL AND TRIM(category) <> ''
       GROUP BY category
       ORDER BY category ASC`
    );

    return res.json({
      categories,
    });
  } catch (error) {
    console.error("Category retrieval error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve categories.",
    });
  }
});

module.exports = router;