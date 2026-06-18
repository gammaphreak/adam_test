const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');
const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

router.get('/', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(24, parseInt(req.query.limit) || 12);
  const offset = (page - 1) * limit;
  const search = req.query.search ? `%${req.query.search}%` : '%';

  const total = db.prepare(
    `SELECT COUNT(*) as n FROM recipes r WHERE r.title LIKE ? OR r.description LIKE ?`
  ).get(search, search).n;

  const recipes = db.prepare(`
    SELECT r.id, r.title, r.description, r.photo_path, r.created_at,
           u.username,
           ROUND(AVG(rv.rating), 1) as avg_rating,
           COUNT(rv.id) as review_count
    FROM recipes r
    JOIN users u ON u.id = r.user_id
    LEFT JOIN reviews rv ON rv.recipe_id = r.id
    WHERE r.title LIKE ? OR r.description LIKE ?
    GROUP BY r.id
    ORDER BY r.created_at DESC
    LIMIT ? OFFSET ?
  `).all(search, search, limit, offset);

  res.json({ recipes, total, page, limit });
});

router.get('/:id', (req, res) => {
  const recipe = db.prepare(`
    SELECT r.*, u.username,
           ROUND(AVG(rv.rating), 1) as avg_rating,
           COUNT(rv.id) as review_count
    FROM recipes r
    JOIN users u ON u.id = r.user_id
    LEFT JOIN reviews rv ON rv.recipe_id = r.id
    WHERE r.id = ?
    GROUP BY r.id
  `).get(req.params.id);

  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });

  try { recipe.ingredients = JSON.parse(recipe.ingredients); } catch { recipe.ingredients = []; }

  const reviews = db.prepare(`
    SELECT rv.*, u.username
    FROM reviews rv
    JOIN users u ON u.id = rv.user_id
    WHERE rv.recipe_id = ?
    ORDER BY rv.created_at DESC
  `).all(req.params.id);

  res.json({ ...recipe, reviews });
});

router.post('/', requireLogin, upload.single('photo'), (req, res) => {
  const { title, description, ingredients, instructions } = req.body;
  if (!title || !ingredients || !instructions) {
    return res.status(400).json({ error: 'Title, ingredients and instructions are required' });
  }

  let parsedIngredients;
  try {
    parsedIngredients = JSON.stringify(JSON.parse(ingredients));
  } catch {
    return res.status(400).json({ error: 'Invalid ingredients format' });
  }

  const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

  const result = db.prepare(
    `INSERT INTO recipes (user_id, title, description, ingredients, instructions, photo_path)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(req.session.userId, title.trim(), description || '', parsedIngredients, instructions.trim(), photoPath);

  res.json({ id: result.lastInsertRowid });
});

router.delete('/:id', requireLogin, (req, res) => {
  const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  if (recipe.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'Not your recipe' });
  }

  if (recipe.photo_path) {
    const filePath = path.join(__dirname, '..', recipe.photo_path);
    fs.unlink(filePath, () => {});
  }

  db.prepare('DELETE FROM recipes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
