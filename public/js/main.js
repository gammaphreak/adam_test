let currentPage = 1;
let currentSearch = '';
let searchTimer;

function starsHtml(rating, count) {
  if (!rating) return '<span class="stars"><span class="empty">☆☆☆☆☆</span></span><span class="review-count">No reviews</span>';
  const full = Math.round(rating);
  let s = '<span class="stars">';
  for (let i = 1; i <= 5; i++) s += i <= full ? '★' : '<span class="empty">☆</span>';
  s += `</span><span class="review-count">(${count})</span>`;
  return s;
}

function formatDate(dt) {
  return new Date(dt + 'Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function cardHtml(r) {
  const photo = r.photo_path
    ? `<img class="card-photo" src="${r.photo_path}" alt="${escHtml(r.title)}" loading="lazy">`
    : `<div class="card-photo-placeholder">&#127859;</div>`;
  return `
    <article class="recipe-card">
      <a href="/recipe-detail.html?id=${r.id}">${photo}</a>
      <div class="card-body">
        <p class="card-meta">By ${escHtml(r.username)} &bull; ${formatDate(r.created_at)}</p>
        <h2 class="card-title"><a href="/recipe-detail.html?id=${r.id}">${escHtml(r.title)}</a></h2>
        ${r.description ? `<p class="card-desc">${escHtml(r.description)}</p>` : ''}
        <div class="card-footer">
          <div>${starsHtml(r.avg_rating, r.review_count)}</div>
          <a href="/recipe-detail.html?id=${r.id}" class="btn btn-outline btn-sm">View</a>
        </div>
      </div>
    </article>`;
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function loadRecipes(page, search) {
  const grid = document.getElementById('recipe-grid');
  grid.innerHTML = '<div class="spinner"></div>';
  const params = new URLSearchParams({ page, limit: 12 });
  if (search) params.set('search', search);
  const data = await fetch('/api/recipes?' + params).then(r => r.json());
  if (!data.recipes || data.recipes.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-icon">&#127859;</div>
      <h3>No recipes found</h3>
      <p>${search ? 'Try a different search term.' : 'Be the first to share a recipe!'}</p>
    </div>`;
    document.getElementById('pagination').innerHTML = '';
    return;
  }
  grid.innerHTML = data.recipes.map(cardHtml).join('');
  renderPagination(data.total, data.limit, page);
}

function renderPagination(total, limit, page) {
  const pages = Math.ceil(total / limit);
  const el = document.getElementById('pagination');
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = '';
  html += `<button class="page-btn" onclick="goPage(${page-1})" ${page===1?'disabled':''}>&#8592;</button>`;
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && Math.abs(i - page) > 2 && i !== 1 && i !== pages) {
      if (i === 2 || i === pages - 1) html += '<span class="page-btn" style="cursor:default">…</span>';
      continue;
    }
    html += `<button class="page-btn ${i===page?'active':''}" onclick="goPage(${i})">${i}</button>`;
  }
  html += `<button class="page-btn" onclick="goPage(${page+1})" ${page===pages?'disabled':''}>&#8594;</button>`;
  el.innerHTML = html;
}

function goPage(p) {
  currentPage = p;
  loadRecipes(p, currentSearch);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function doSearch() {
  currentSearch = document.getElementById('search-input').value.trim();
  currentPage = 1;
  loadRecipes(1, currentSearch);
}

async function initNav() {
  try {
    const me = await fetch('/api/auth/me').then(r => r.ok ? r.json() : null);
    if (me) {
      document.getElementById('nav-login').style.display = 'none';
      document.getElementById('nav-register').style.display = 'none';
      document.getElementById('nav-new').style.display = '';
      document.getElementById('nav-logout').style.display = '';
      document.getElementById('hero-add-btn').style.display = '';
      document.getElementById('hero-reg-btn').style.display = 'none';
      document.getElementById('logout-btn').addEventListener('click', async (e) => {
        e.preventDefault();
        await fetch('/api/auth/logout', { method: 'POST' });
        location.reload();
      });
    }
  } catch {}
}

document.getElementById('search-input').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentSearch = e.target.value.trim();
    currentPage = 1;
    loadRecipes(1, currentSearch);
  }, 400);
});

document.getElementById('search-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doSearch();
});

initNav();
loadRecipes(1, '');
