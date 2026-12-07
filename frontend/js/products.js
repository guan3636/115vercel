let draftItems = [];

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function syncCategoryTabs(activeCategory) {
  const tabs = document.querySelectorAll("#category-tabs .category-tab");
  tabs.forEach((tab) => {
    const isMatch = tab.dataset.category === activeCategory;
    tab.setAttribute("aria-pressed", String(isMatch));
  });
}

function updateFilterUiState(category, keyword, count) {
  const statusEl = document.getElementById("catalog-status");
  if (statusEl) {
    const parts = [];
    if (category && category !== "全部") parts.push(category);
    if (keyword) parts.push(`「${keyword}」`);
    const prefix = parts.length ? `${parts.join(" / ")}：` : "全部品項：";
    statusEl.textContent = `${prefix}顯示 ${count} 件上架產品`;
  }

  const resetBtn = document.getElementById("btn-reset-filter");
  if (resetBtn) {
    const hasFilter = (category && category !== "全部") || Boolean(keyword);
    resetBtn.hidden = !hasFilter;
  }
}

function renderSpecsMatrix(products) {
  const tbody = document.getElementById("specs-tbody");
  if (!tbody) return;

  if (!products.length) {
    tbody.innerHTML = '<tr><td colspan="6">目前沒有符合條件的規格資料。</td></tr>';
    return;
  }

  tbody.innerHTML = products
    .map(
      (p) => `
      <tr>
        <td class="num" data-label="編號">${escapeHtml(p.id)}</td>
        <td class="spec-name" data-label="產品名稱">${escapeHtml(p.name)}</td>
        <td data-label="分類">${escapeHtml(p.category)}</td>
        <td data-label="核心規格">${escapeHtml(p.specs)}</td>
        <td class="num" data-label="定價">NT$ ${Number(p.price).toLocaleString()}</td>
        <td data-label="操作">
          <a class="table-action-link" href="/inquiry.html?product=${encodeURIComponent(p.id)}">立即詢價</a>
        </td>
      </tr>
    `
    )
    .join("");
}

async function loadProducts() {
  const categorySelect = document.getElementById("category-select");
  const keywordInput = document.getElementById("keyword-input");
  const category = categorySelect.value;
  const keyword = keywordInput.value.trim();

  syncCategoryTabs(category);

  const params = new URLSearchParams();
  params.set("active_only", "true");
  if (category && category !== "全部") {
    params.set("category", category);
  }
  if (keyword) {
    params.set("keyword", keyword);
  }

  const grid = document.getElementById("product-grid");
  grid.setAttribute("data-count", "0");
  grid.textContent = "載入中...";

  try {
    const res = await fetch(`${API_BASE}/api/products?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const products = await res.json();

    updateFilterUiState(category, keyword, products.length);
    renderSpecsMatrix(products);

    if (!products.length) {
      grid.setAttribute("data-count", "0");
      grid.innerHTML = `
        <div class="catalog-empty">
          <p>找不到符合條件的產品，請調整分類或關鍵字後再試。</p>
          <button type="button" class="btn btn--quiet" id="btn-empty-reset">顯示全部產品</button>
        </div>
      `;
      const emptyReset = document.getElementById("btn-empty-reset");
      if (emptyReset) {
        emptyReset.addEventListener("click", resetFilters);
      }
      return;
    }

    grid.setAttribute("data-count", String(products.length));
    grid.innerHTML = products
      .map(
        (p, idx) => `
        <article class="product-card${idx === 0 ? " crop-frame" : ""}" data-product-id="${escapeHtml(p.id)}">
          <figure class="product-media">
            <img src="${escapeHtml(p.image_url)}" width="480" height="320" decoding="async" alt="${escapeHtml(p.name)}" />
          </figure>
          <div class="product-body">
            <div class="product-meta">
              <span class="product-sku num">編號 ${escapeHtml(p.id)}</span>
              <span>${escapeHtml(p.category)}</span>
            </div>
            <h3>${escapeHtml(p.name)}</h3>
            <p class="product-specs">${escapeHtml(p.specs)}</p>
            <div class="product-foot">
              <div class="price-text num">NT$ ${Number(p.price).toLocaleString()}</div>
              <div class="product-actions">
                <button type="button" class="btn btn--quiet" data-add-id="${escapeHtml(p.id)}" data-add-name="${escapeHtml(p.name)}" data-add-price="${Number(p.price)}">加入暫存清單</button>
                <a class="btn btn--ink" href="/inquiry.html?product=${encodeURIComponent(p.id)}">立即詢價</a>
              </div>
            </div>
          </div>
        </article>
      `
      )
      .join("");

    grid.querySelectorAll("[data-add-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addToDraft(btn.dataset.addId, btn.dataset.addName, Number(btn.dataset.addPrice));
      });
    });
  } catch (err) {
    grid.setAttribute("data-count", "0");
    grid.innerHTML = `<div class="catalog-empty"><p>載入產品失敗：${escapeHtml(err.message)}</p></div>`;
    updateFilterUiState(category, keyword, 0);
  }
}

function addToDraft(id, name, price) {
  draftItems.push({ id, name, price: Number(price) });
  renderDraftList();
}

function removeFromDraft(index) {
  draftItems.splice(index, 1);
  renderDraftList();
}

function clearDraft() {
  draftItems = [];
  renderDraftList();
}

function resetFilters() {
  document.getElementById("category-select").value = "全部";
  document.getElementById("keyword-input").value = "";
  loadProducts();
}

function renderDraftList() {
  const ul = document.getElementById("draft-list");
  const badge = document.getElementById("draft-count-badge");
  const subtotalEl = document.getElementById("draft-subtotal");
  const actionsEl = document.getElementById("draft-actions");
  const proceedLink = document.getElementById("btn-proceed-inquiry");

  if (badge) {
    badge.textContent = String(draftItems.length);
  }

  const total = draftItems.reduce((sum, item) => sum + Number(item.price || 0), 0);
  if (subtotalEl) {
    subtotalEl.textContent = `NT$ ${total.toLocaleString()}`;
  }

  if (!draftItems.length) {
    ul.innerHTML = '<li class="muted">尚未加入任何產品</li>';
    if (actionsEl) actionsEl.hidden = true;
    return;
  }

  ul.innerHTML = draftItems
    .map(
      (item, idx) => `
      <li>
        <div class="draft-item-main">
          <span class="num">#${idx + 1} [${escapeHtml(item.id)}]</span>
          <strong>${escapeHtml(item.name)}</strong>
        </div>
        <div class="draft-item-controls">
          <span class="num">NT$ ${Number(item.price).toLocaleString()}</span>
          <button type="button" class="draft-remove" data-remove-index="${idx}" aria-label="移除 ${escapeHtml(item.name)}">移除</button>
        </div>
      </li>
    `
    )
    .join("");

  ul.querySelectorAll("[data-remove-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      removeFromDraft(Number(btn.dataset.removeIndex));
    });
  });

  if (actionsEl) actionsEl.hidden = false;
  if (proceedLink && draftItems[0]) {
    proceedLink.href = `/inquiry.html?product=${encodeURIComponent(draftItems[0].id)}`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderUserPanel();
  loadProducts();
  renderDraftList();

  document.getElementById("btn-search").addEventListener("click", loadProducts);
  document.getElementById("category-select").addEventListener("change", loadProducts);

  const keywordInput = document.getElementById("keyword-input");
  keywordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadProducts();
    }
  });

  const resetBtn = document.getElementById("btn-reset-filter");
  if (resetBtn) {
    resetBtn.addEventListener("click", resetFilters);
  }

  document.querySelectorAll("#category-tabs .category-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.getElementById("category-select").value = tab.dataset.category;
      loadProducts();
    });
  });

  document.querySelectorAll("[data-quick-category]").forEach((link) => {
    link.addEventListener("click", () => {
      document.getElementById("category-select").value = link.dataset.quickCategory;
      loadProducts();
    });
  });

  const clearBtn = document.getElementById("btn-clear-draft");
  if (clearBtn) {
    clearBtn.addEventListener("click", clearDraft);
  }
});
