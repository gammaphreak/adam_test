let currentUser = null;
let recipeId = null;
let selectedRating = 0;

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

function starsHtml(rating) {
  if (!rating) return '<span style="color:var(--border)">☆☆☆☆☆</span>';
  const full = Math.round(rating);
  let s = '';
  for (let i = 1; i <= 5; i++) s += i <= full ? '<span style="color:var(--gold)">★</span>' : '<span style="color:var(--border)">☆</span>';
  return s;
}

function formatDate(dt) {
  return new Date(dt + 'Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function reviewItemHtml(rv) {
  const canDelete = currentUser && currentUser.id === rv.user_id;
  return `<div class="review-item" id="review-${rv.id}">
    <div class="review-header">
      <div>
        <span class="reviewer-name">${escHtml(rv.username)}</span>
        <div class="stars" style="margin-top:0.25rem">${starsHtml(rv.rating)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:0.75rem">
        <span class="review-date">${formatDate(rv.created_at)}</span>
        ${canDelete ? `<button class="btn btn-danger" onclick="deleteReview(${rv.id})">Remove</button>` : ''}
      </div>
    </div>
    ${rv.comment ? `<p class="review-comment">${escHtml(rv.comment)}</p>` : ''}
  </div>`;
}

function renderStarPicker() {
  return `<div class="star-picker" id="star-picker">
    ${[1,2,3,4,5].map(i => `<span class="star" data-v="${i}" onclick="setRating(${i})">★</span>`).join('')}
  </div><p class="form-hint" id="rating-hint" style="margin-bottom:0.75rem">Click to rate</p>`;
}

function setRating(n) {
  selectedRating = n;
  document.querySelectorAll('#star-picker .star').forEach((s, i) => {
    s.classList.toggle('active', i < n);
  });
  document.getElementById('rating-hint').textContent = ['','Poor','Fair','Good','Very Good','Excellent'][n] + ' — ' + n + '/5';
}

async function deleteReview(id) {
  if (!confirm('Remove your review?')) return;
  const res = await fetch('/api/reviews/' + id, { method: 'DELETE' });
  if (res.ok) {
    document.getElementById('review-' + id).remove();
    showToast('Review removed');
    loadRecipe();
  }
}

async function deleteRecipe() {
  if (!confirm('Permanently delete this recipe? This cannot be undone.')) return;
  const res = await fetch('/api/recipes/' + recipeId, { method: 'DELETE' });
  if (res.ok) {
    showToast('Recipe deleted');
    setTimeout(() => { window.location.href = '/'; }, 800);
  }
}

async function loadRecipe() {
  const root = document.getElementById('recipe-detail-root');
  const res = await fetch('/api/recipes/' + recipeId);
  if (!res.ok) {
    root.innerHTML = `<div class="empty-state"><div class="empty-icon">&#128683;</div><h3>Recipe not found</h3><p><a href="/">Return to collection</a></p></div>`;
    return;
  }
  const r = await res.json();
  document.title = r.title + ' — Fine Recipes';

  const isAuthor = currentUser && currentUser.id === r.user_id;
  const hasReviewed = currentUser && r.reviews.some(rv => rv.user_id === currentUser.id);
  const canReview = currentUser && !isAuthor && !hasReviewed;

  const photoHtml = r.photo_path
    ? `<img class="recipe-hero-img" src="${r.photo_path}" alt="${escHtml(r.title)}">`
    : '';

  const ingredientsHtml = (Array.isArray(r.ingredients) ? r.ingredients : [])
    .map(i => `<div class="ingredient-tag">${escHtml(i)}</div>`).join('');

  const avgDisplay = r.avg_rating
    ? `${starsHtml(r.avg_rating)} <span style="font-size:0.85rem;color:var(--mid)">${r.avg_rating} (${r.review_count} review${r.review_count !== 1 ? 's' : ''})</span>`
    : '<span style="color:var(--mid);font-size:0.85rem">No reviews yet</span>';

  const reviewFormHtml = canReview ? `
    <div class="review-form">
      <h3>Leave a Review</h3>
      ${renderStarPicker()}
      <div class="form-group">
        <label for="review-comment">Your thoughts</label>
        <textarea id="review-comment" rows="3" placeholder="Share what you thought of this recipe…"></textarea>
      </div>
      <div id="review-error" class="form-error"></div>
      <button class="btn btn-gold" onclick="submitReview()">Submit Review</button>
    </div>` : '';

  const reviewsHtml = r.reviews.length > 0
    ? r.reviews.map(reviewItemHtml).join('')
    : '<p style="color:var(--mid);font-size:0.9rem">No reviews yet — be the first to share your thoughts.</p>';

  root.innerHTML = `
    <div style="margin-bottom:1rem"><a href="/" style="font-size:0.82rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--mid)">&larr; Back to Collection</a></div>

    ${photoHtml}

    <div class="recipe-header">
      <h1>${escHtml(r.title)}</h1>
      <div class="recipe-byline">
        <span>By <strong>${escHtml(r.username)}</strong></span>
        <span>${formatDate(r.created_at)}</span>
        <div class="recipe-rating-display">${avgDisplay}</div>
      </div>
      ${r.description ? `<p style="font-size:1rem;color:var(--mid);font-style:italic;line-height:1.7">${escHtml(r.description)}</p>` : ''}
      ${isAuthor ? `<div style="margin-top:1rem"><button class="btn btn-danger" onclick="deleteRecipe()">Delete Recipe</button></div>` : ''}
    </div>

    <hr class="decorative-rule">

    <div class="recipe-body">
      <div class="ingredients-section">
        <h2>Ingredients</h2>
        ${ingredientsHtml || '<p style="color:var(--mid)">No ingredients listed.</p>'}
      </div>
      <div class="instructions-section">
        <h2>Method</h2>
        <div class="instructions-text">${escHtml(r.instructions)}</div>
      </div>
    </div>

    <hr class="decorative-rule">

    <div class="reviews-section">
      <h2>Reviews</h2>
      ${reviewFormHtml}
      <div id="reviews-list">${reviewsHtml}</div>
    </div>

    ${!currentUser ? `<p style="margin-top:1.5rem;font-size:0.9rem;color:var(--mid)"><a href="/login.html">Sign in</a> to leave a review.</p>` : ''}
  `;
}

async function submitReview() {
  if (selectedRating === 0) {
    const err = document.getElementById('review-error');
    err.textContent = 'Please select a star rating.';
    err.classList.add('visible');
    return;
  }
  const comment = document.getElementById('review-comment').value.trim();
  const res = await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipe_id: recipeId, rating: selectedRating, comment })
  });
  const data = await res.json();
  if (res.ok) {
    showToast('Review submitted — thank you!');
    loadRecipe();
  } else {
    const err = document.getElementById('review-error');
    if (err) { err.textContent = data.error || 'Could not submit review.'; err.classList.add('visible'); }
  }
}

async function initNav() {
  try {
    const me = await fetch('/api/auth/me').then(r => r.ok ? r.json() : null);
    currentUser = me;
    if (me) {
      document.getElementById('nav-login').style.display = 'none';
      document.getElementById('nav-register').style.display = 'none';
      document.getElementById('nav-new').style.display = '';
      document.getElementById('nav-logout').style.display = '';
      document.getElementById('logout-btn').addEventListener('click', async (e) => {
        e.preventDefault();
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
      });
    }
  } catch {}
}

(async () => {
  const params = new URLSearchParams(window.location.search);
  recipeId = params.get('id');
  if (!recipeId) {
    window.location.href = '/';
    return;
  }
  await initNav();
  await loadRecipe();
})();
