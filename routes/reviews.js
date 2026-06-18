const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');
const router = express.Router();

router.post('/', requireLogin, (req, res) => {
  const { recipe_id, rating, comment } = req.body;
  if (!recipe_id || !rating) {
    return res.status(400).json({ error: 'recipe_id and rating are required' });
  }
  const r = parseInt(rating);
  if (r < 1 || r > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }

  const recipe = db.prepare('SELECT id, user_id FROM recipes WHERE id = ?').get(recipe_id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  if (recipe.user_id === req.session.userId) {
    return res.status(400).json({ error: 'You cannot review your own recipe' });
  }

  const result = db.prepare(`
    INSERT INTO reviews (recipe_id, user_id, rating, comment)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(recipe_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = datetime('now')
  `).run(recipe_id, req.session.userId, r, comment || '');

  const review = db.prepare('SELECT rv.*, u.username FROM reviews rv JOIN users u ON u.id = rv.user_id WHERE rv.id = ?')
    .get(result.lastInsertRowid || db.prepare('SELECT id FROM reviews WHERE recipe_id = ? AND user_id = ?').get(recipe_id, req.session.userId).id);

  res.json(review);
});

router.delete('/:id', requireLogin, (req, res) => {
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id);
  if (!review) return res.status(404).json({ error: 'Review not found' });
  if (review.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'Not your review' });
  }
  db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
