function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

function showError(msg) {
  const el = document.getElementById('error-msg');
  el.textContent = msg;
  el.classList.add('visible');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function addIngredient() {
  const list = document.getElementById('ingredient-list');
  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.innerHTML = `<input type="text" placeholder="e.g. 100g plain flour">
    <button type="button" class="btn-remove-ing" onclick="removeIngredient(this)" title="Remove">×</button>`;
  list.appendChild(row);
  row.querySelector('input').focus();
}

function removeIngredient(btn) {
  const list = document.getElementById('ingredient-list');
  if (list.children.length > 1) {
    btn.closest('.ingredient-row').remove();
  }
}

// File drop
const fileDrop = document.getElementById('file-drop');
const photoInput = document.getElementById('photo');
const preview = document.getElementById('photo-preview');

photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  if (file) {
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
    fileDrop.querySelector('p:first-of-type').textContent = file.name;
  }
});

fileDrop.addEventListener('dragover', (e) => { e.preventDefault(); fileDrop.classList.add('drag-over'); });
fileDrop.addEventListener('dragleave', () => fileDrop.classList.remove('drag-over'));
fileDrop.addEventListener('drop', (e) => {
  e.preventDefault();
  fileDrop.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    const dt = new DataTransfer();
    dt.items.add(file);
    photoInput.files = dt.files;
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
    fileDrop.querySelector('p:first-of-type').textContent = file.name;
  }
});

document.getElementById('recipe-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  document.getElementById('error-msg').classList.remove('visible');

  const ingredients = Array.from(document.querySelectorAll('#ingredient-list .ingredient-row input'))
    .map(i => i.value.trim()).filter(Boolean);

  if (ingredients.length === 0) {
    showError('Please add at least one ingredient.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Publishing…';

  const fd = new FormData();
  fd.append('title', document.getElementById('title').value.trim());
  fd.append('description', document.getElementById('description').value.trim());
  fd.append('ingredients', JSON.stringify(ingredients));
  fd.append('instructions', document.getElementById('instructions').value.trim());
  if (photoInput.files[0]) fd.append('photo', photoInput.files[0]);

  const res = await fetch('/api/recipes', { method: 'POST', body: fd });
  const data = await res.json();

  if (res.ok) {
    showToast('Recipe published!');
    setTimeout(() => { window.location.href = '/recipe-detail.html?id=' + data.id; }, 600);
  } else {
    showError(data.error || 'Could not publish recipe. Please try again.');
    btn.disabled = false;
    btn.textContent = 'Publish Recipe';
  }
});

document.getElementById('logout-btn').addEventListener('click', async (e) => {
  e.preventDefault();
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

(async () => {
  const res = await fetch('/api/auth/me');
  if (!res.ok) window.location.href = '/login.html';
})();
