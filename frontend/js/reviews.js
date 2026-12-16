(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const els = {
    body: document.getElementById('reviews-body'),
    search: document.getElementById('search-reviews'),
    rating: document.getElementById('filter-rating'),
    reload: document.getElementById('reload-reviews'),
    total: document.getElementById('review-total'),
    average: document.getElementById('review-average')
  };

  let reviews = [];

  function stars(rating) {
    const value = Math.max(0, Math.min(5, Number(rating) || 0));
    return `<span class="rating-stars" aria-label="${value} dari 5">${'★'.repeat(value)}<span class="rating-stars-empty">${'☆'.repeat(5 - value)}</span></span>`;
  }

  function render() {
    const term = els.search.value.trim().toLowerCase();
    const ratingFilter = els.rating.value;
    const filtered = reviews.filter((item) => {
      if (ratingFilter && String(item.rating) !== ratingFilter) return false;
      if (!term) return true;
      return [
        item.customer_name,
        item.customer_email,
        item.service_name,
        item.queue_code,
        item.comment
      ].some((value) => String(value || '').toLowerCase().includes(term));
    });

    if (filtered.length === 0) {
      els.body.innerHTML =
        '<tr><td colspan="6"><div class="table-empty">Belum ada ulasan pelanggan yang sesuai</div></td></tr>';
      return;
    }

    els.body.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div class="primary">${UI.escapeHtml(item.customer_name || 'Pelanggan')}</div>
            <div class="muted">${UI.escapeHtml(item.customer_email || '')}</div>
          </td>
          <td>${UI.escapeHtml(item.service_name || '-')}</td>
          <td><span class="badge neutral">${UI.escapeHtml(item.queue_code || '-')}</span></td>
          <td>${stars(item.rating)}<span class="rating-value">${Number(item.rating) || 0}/5</span></td>
          <td>${item.comment ? `<div class="review-comment">${UI.escapeHtml(item.comment)}</div>` : '<span class="text-muted">Tanpa komentar</span>'}</td>
          <td>${UI.formatDateTime(item.created_at)}</td>
        </tr>
      `
      )
      .join('');
  }

  async function load() {
    try {
      const response = await Api.get('/reviews');
      const data = response.data || {};
      reviews = Array.isArray(data.items) ? data.items : [];
      const summary = data.summary || {};
      els.total.textContent = summary.total ?? reviews.length;
      els.average.textContent = Number(summary.average || 0).toFixed(1);
      render();
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="6"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  els.reload.addEventListener('click', load);
  els.search.addEventListener('input', render);
  els.rating.addEventListener('change', render);

  load();
})();
