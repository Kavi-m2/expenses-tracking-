/* ═══════════════════════════════════════════════════════════════════════════
   MY EXPENSES — Application Logic
   Currency: INR (₹)
   ═══════════════════════════════════════════════════════════════════════════ */

const API = "";
const CURRENCY = "₹";

// ─── State ─────────────────────────────────────────────────────────────────
let currentSort = "date";
let currentOrder = "desc";
let categoryChart = null;
let trendChart = null;
let debounceTimer = null;

// ─── Category Icons & Colors ───────────────────────────────────────────────
const CATEGORY_META = {
    food:           { icon: "🍔", css: "food" },
    travel:         { icon: "✈️", css: "travel" },
    utilities:      { icon: "💡", css: "utilities" },
    entertainment:  { icon: "🎬", css: "entertainment" },
    health:         { icon: "💊", css: "health" },
    shopping:       { icon: "🛒", css: "shopping" },
    transport:      { icon: "🚗", css: "transport" },
    education:      { icon: "📚", css: "education" },
    rent:           { icon: "🏠", css: "rent" },
    groceries:      { icon: "🥬", css: "food" },
    bills:          { icon: "📱", css: "utilities" },
    recharge:       { icon: "📱", css: "utilities" },
};

const DEFAULT_CATEGORIES = ["Food", "Travel", "Utilities", "Health", "Shopping", "Transport", "Entertainment", "Education", "Rent"];

const CHART_COLORS = [
    "#818cf8", "#06b6d4", "#22c55e", "#f59e0b",
    "#f43f5e", "#a78bfa", "#3b82f6", "#f97316",
    "#ec4899", "#14b8a6", "#e879f9", "#eab308"
];

function getCategoryMeta(category) {
    const key = category.toLowerCase();
    return CATEGORY_META[key] || { icon: "📦", css: "other" };
}

function formatINR(amount) {
    return `${CURRENCY}${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function formatDate(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// ─── Init ──────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    // Show current date in header
    const today = new Date();
    document.getElementById("header-date").textContent =
        today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    // Set today as default date
    document.getElementById("form-date").valueAsDate = today;

    // Set budget month default
    const monthInput = document.getElementById("budget-month");
    monthInput.value = today.toISOString().slice(0, 7);

    // Render default category chips
    renderCategoryChips();

    // Load all data
    fetchExpenses();
    fetchSummary();
    fetchCategories();
});

// ─── Category Chips ────────────────────────────────────────────────────────
function renderCategoryChips(allCategories = null) {
    const container = document.getElementById("category-chips");
    const cats = allCategories && allCategories.length > 0
        ? [...new Set([...allCategories, ...DEFAULT_CATEGORIES])]
        : DEFAULT_CATEGORIES;

    container.innerHTML = cats.map(c => {
        const meta = getCategoryMeta(c);
        return `<button type="button" class="category-chip" onclick="selectCategory(this, '${escapeHtml(c)}')">${meta.icon} ${escapeHtml(c)}</button>`;
    }).join("");
}

function selectCategory(btn, value) {
    // Deselect all
    document.querySelectorAll(".category-chip").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("form-category").value = value;
}

// ─── Fetch Expenses ────────────────────────────────────────────────────────
async function fetchExpenses() {
    const params = new URLSearchParams();

    const search = document.getElementById("search-input").value.trim();
    const category = document.getElementById("category-filter").value;
    const dateFrom = document.getElementById("date-from").value;
    const dateTo = document.getElementById("date-to").value;

    if (search) params.set("search", search);
    if (category) params.set("category", category);
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);
    params.set("sort", currentSort);
    params.set("order", currentOrder);

    try {
        const res = await fetch(`${API}/api/expenses?${params}`);
        const expenses = await res.json();
        renderExpenseList(expenses);
        document.getElementById("expense-count-label").textContent = expenses.length;
    } catch (err) {
        console.error("Failed to fetch expenses:", err);
        showToast("Failed to load expenses", "error");
    }
}

function debouncedFetch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(fetchExpenses, 300);
}

// ─── Render Expense List (Card-based) ──────────────────────────────────────
function renderExpenseList(expenses) {
    const container = document.getElementById("expense-list");

    if (expenses.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <h3>No expenses yet</h3>
                <p>Tap "Add Expense" to start tracking</p>
            </div>`;
        return;
    }

    container.innerHTML = expenses.map(e => {
        const meta = getCategoryMeta(e.category);
        return `
        <div class="expense-card" id="card-${e.id}">
            <div class="expense-card-icon cat-icon ${meta.css}">${meta.icon}</div>
            <div class="expense-card-body">
                <div class="expense-card-top">
                    <span class="expense-card-category">${escapeHtml(e.category)}</span>
                    <span class="expense-card-amount">${formatINR(e.amount)}</span>
                </div>
                <div class="expense-card-bottom">
                    <span class="expense-card-desc">${escapeHtml(e.description || "—")}</span>
                    <span class="expense-card-date">${formatDate(e.date)}</span>
                </div>
            </div>
            <div class="expense-card-actions">
                <button class="action-btn" onclick="editExpense('${e.id}')" title="Edit" id="edit-${e.id}">✏️</button>
                <button class="action-btn delete" onclick="confirmDelete('${e.id}')" title="Delete" id="delete-${e.id}">🗑️</button>
            </div>
        </div>`;
    }).join("");
}

// ─── Sort ──────────────────────────────────────────────────────────────────
function toggleSort(field) {
    if (currentSort === field) {
        currentOrder = currentOrder === "desc" ? "asc" : "desc";
    } else {
        currentSort = field;
        currentOrder = field === "amount" ? "desc" : "asc";
    }
    fetchExpenses();
}

// ─── Fetch Summary ─────────────────────────────────────────────────────────
async function fetchSummary() {
    try {
        const res = await fetch(`${API}/api/summary`);
        const data = await res.json();

        // Stats cards
        document.getElementById("stat-total").textContent = formatINR(data.total);
        document.getElementById("stat-month").textContent = formatINR(data.month_total);
        document.getElementById("stat-count").textContent = data.expense_count;
        document.getElementById("stat-top").textContent = data.top_category;

        // Budget section
        updateBudgetUI(data);

        // Charts
        renderCategoryChart(data.by_category);
        renderTrendChart(data.monthly_trend);
    } catch (err) {
        console.error("Failed to fetch summary:", err);
    }
}

// ─── Budget UI ─────────────────────────────────────────────────────────────
function updateBudgetUI(data) {
    const monthLabel = document.getElementById("budget-month-label");
    const barFill = document.getElementById("budget-bar-fill");
    const spentEl = document.getElementById("budget-spent");
    const remainingEl = document.getElementById("budget-remaining");
    const totalEl = document.getElementById("budget-total-label");
    const dailyInfo = document.getElementById("budget-daily-info");

    // Format month label
    const [y, m] = data.current_month.split("-");
    const monthName = new Date(y, m - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    monthLabel.textContent = monthName;

    spentEl.textContent = `Spent: ${formatINR(data.month_total)}`;

    if (data.budget !== null && data.budget > 0) {
        const pct = Math.min((data.month_total / data.budget) * 100, 100);
        barFill.style.width = `${pct}%`;

        // Color based on %
        barFill.classList.remove("warning", "danger");
        remainingEl.classList.remove("warning", "danger");
        if (pct >= 90) {
            barFill.classList.add("danger");
            remainingEl.classList.add("danger");
        } else if (pct >= 70) {
            barFill.classList.add("warning");
            remainingEl.classList.add("warning");
        }

        const remaining = data.budget - data.month_total;
        if (remaining >= 0) {
            remainingEl.textContent = `${formatINR(remaining)} remaining`;
        } else {
            remainingEl.textContent = `${formatINR(Math.abs(remaining))} over budget!`;
            remainingEl.classList.add("danger");
        }
        totalEl.textContent = `Budget: ${formatINR(data.budget)}`;

        // Daily info
        dailyInfo.style.display = "grid";
        document.getElementById("today-spent").textContent = formatINR(data.today_total);
        document.getElementById("daily-allowance").textContent =
            data.daily_allowance !== null ? formatINR(Math.max(0, data.daily_allowance)) : "—";
        document.getElementById("days-left").textContent = data.days_left;
        document.getElementById("budget-remaining-val").textContent =
            remaining >= 0 ? formatINR(remaining) : `-${formatINR(Math.abs(remaining))}`;
    } else {
        barFill.style.width = "0%";
        remainingEl.textContent = "Set a monthly budget →";
        remainingEl.className = "budget-remaining-text";
        totalEl.textContent = "No budget set";
        dailyInfo.style.display = "none";
    }
}

// ─── Fetch Categories ──────────────────────────────────────────────────────
async function fetchCategories() {
    try {
        const res = await fetch(`${API}/api/categories`);
        const categories = await res.json();

        // Filter dropdown
        const filter = document.getElementById("category-filter");
        const current = filter.value;
        filter.innerHTML = '<option value="">All</option>';
        categories.forEach(c => {
            filter.innerHTML += `<option value="${escapeHtml(c)}" ${c === current ? "selected" : ""}>${escapeHtml(c)}</option>`;
        });

        // Datalist
        const datalist = document.getElementById("category-suggestions");
        datalist.innerHTML = [...new Set([...categories, ...DEFAULT_CATEGORIES])]
            .map(c => `<option value="${escapeHtml(c)}">`).join("");

        // Category chips in form
        renderCategoryChips(categories);
    } catch (err) {
        console.error("Failed to fetch categories:", err);
    }
}

// ─── Charts ────────────────────────────────────────────────────────────────
function renderCategoryChart(byCategory) {
    const ctx = document.getElementById("category-chart").getContext("2d");
    const labels = Object.keys(byCategory);
    const values = Object.values(byCategory);

    if (categoryChart) categoryChart.destroy();

    if (labels.length === 0) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        return;
    }

    categoryChart = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: CHART_COLORS.slice(0, labels.length),
                borderWidth: 0,
                hoverOffset: 6,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
                legend: {
                    position: "right",
                    labels: {
                        color: "#94a3b8",
                        padding: 10,
                        font: { family: "Inter", size: 11 },
                        usePointStyle: true,
                        pointStyleWidth: 8,
                    }
                },
                tooltip: {
                    backgroundColor: "#1a1d27",
                    titleColor: "#f1f5f9",
                    bodyColor: "#cbd5e1",
                    borderColor: "rgba(255,255,255,0.08)",
                    borderWidth: 1,
                    cornerRadius: 10,
                    padding: 10,
                    bodyFont: { family: "Inter" },
                    callbacks: {
                        label: ctx => ` ${formatINR(ctx.parsed)}`
                    }
                }
            }
        }
    });
}

function renderTrendChart(monthlyTrend) {
    const ctx = document.getElementById("trend-chart").getContext("2d");
    const labels = Object.keys(monthlyTrend).map(m => {
        const [y, mo] = m.split("-");
        return new Date(y, mo - 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    });
    const values = Object.values(monthlyTrend);

    if (trendChart) trendChart.destroy();

    if (labels.length === 0) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        return;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, "rgba(99, 102, 241, 0.35)");
    gradient.addColorStop(1, "rgba(99, 102, 241, 0.0)");

    trendChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Spending",
                data: values,
                backgroundColor: gradient,
                borderColor: "#818cf8",
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "#1a1d27",
                    titleColor: "#f1f5f9",
                    bodyColor: "#cbd5e1",
                    borderColor: "rgba(255,255,255,0.08)",
                    borderWidth: 1,
                    cornerRadius: 10,
                    padding: 10,
                    bodyFont: { family: "Inter" },
                    callbacks: {
                        label: ctx => ` ${formatINR(ctx.parsed.y)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: "#64748b", font: { family: "Inter", size: 11 } }
                },
                y: {
                    grid: { color: "rgba(255,255,255,0.03)", drawBorder: false },
                    ticks: {
                        color: "#64748b",
                        font: { family: "Inter", size: 11 },
                        callback: v => `₹${v}`
                    }
                }
            }
        }
    });
}

// ─── Modal (Add/Edit) ──────────────────────────────────────────────────────
function openModal(editData = null) {
    const overlay = document.getElementById("modal-overlay");
    const title = document.getElementById("modal-title");
    const submitBtn = document.getElementById("form-submit-btn");
    const form = document.getElementById("expense-form");

    form.reset();
    document.getElementById("edit-id").value = "";
    document.querySelectorAll(".category-chip").forEach(c => c.classList.remove("active"));

    if (editData) {
        title.textContent = "✏️ Edit Expense";
        submitBtn.textContent = "💾 Save Changes";
        document.getElementById("edit-id").value = editData.id;
        document.getElementById("form-amount").value = editData.amount;
        document.getElementById("form-date").value = editData.date;
        document.getElementById("form-category").value = editData.category;
        document.getElementById("form-desc").value = editData.description || "";

        // Highlight matching chip
        document.querySelectorAll(".category-chip").forEach(chip => {
            if (chip.textContent.trim().includes(editData.category)) {
                chip.classList.add("active");
            }
        });
    } else {
        title.textContent = "➕ Add Expense";
        submitBtn.textContent = "✅ Add Expense";
        document.getElementById("form-date").valueAsDate = new Date();
    }

    overlay.classList.add("active");
    setTimeout(() => document.getElementById("form-amount").focus(), 200);
}

function closeModal() {
    document.getElementById("modal-overlay").classList.remove("active");
}

function closeModalOnOverlay(e) {
    if (e.target === e.currentTarget) closeModal();
}

// ─── Budget Modal ──────────────────────────────────────────────────────────
function openBudgetModal() {
    const overlay = document.getElementById("budget-modal-overlay");
    overlay.classList.add("active");
    setTimeout(() => document.getElementById("budget-amount").focus(), 200);
}

function closeBudgetModal() {
    document.getElementById("budget-modal-overlay").classList.remove("active");
}

function closeBudgetModalOnOverlay(e) {
    if (e.target === e.currentTarget) closeBudgetModal();
}

async function handleBudgetSubmit(e) {
    e.preventDefault();
    const month = document.getElementById("budget-month").value;
    const amount = parseFloat(document.getElementById("budget-amount").value);

    try {
        const res = await fetch(`${API}/api/budget`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ month, amount }),
        });
        if (res.ok) {
            showToast(`Budget set: ${formatINR(amount)} for ${month}`, "success");
            closeBudgetModal();
            fetchSummary();
        } else {
            showToast("Failed to set budget", "error");
        }
    } catch (err) {
        showToast("Network error", "error");
    }
}

// Keyboard: Escape to close modals
document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        closeModal();
        closeBudgetModal();
    }
});

// ─── Edit Expense ──────────────────────────────────────────────────────────
async function editExpense(id) {
    try {
        const res = await fetch(`${API}/api/expenses`);
        const expenses = await res.json();
        const expense = expenses.find(e => e.id === id);
        if (expense) openModal(expense);
    } catch (err) {
        showToast("Failed to load expense", "error");
    }
}

// ─── Delete Expense ────────────────────────────────────────────────────────
async function confirmDelete(id) {
    if (!confirm("Delete this expense?")) return;
    try {
        const res = await fetch(`${API}/api/expenses/${id}`, { method: "DELETE" });
        if (res.ok) {
            showToast("Expense deleted", "success");
            refreshAll();
        } else {
            showToast("Failed to delete", "error");
        }
    } catch (err) {
        showToast("Error deleting expense", "error");
    }
}

// ─── Form Submit (Add/Edit) ────────────────────────────────────────────────
async function handleSubmit(e) {
    e.preventDefault();

    const editId = document.getElementById("edit-id").value;
    const payload = {
        amount: parseFloat(document.getElementById("form-amount").value),
        date: document.getElementById("form-date").value,
        category: document.getElementById("form-category").value.trim(),
        description: document.getElementById("form-desc").value.trim() || null,
    };

    if (!payload.category) {
        showToast("Please select a category", "error");
        return;
    }

    try {
        let res;
        if (editId) {
            res = await fetch(`${API}/api/expenses/${editId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        } else {
            res = await fetch(`${API}/api/expenses`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        }

        if (res.ok) {
            showToast(editId ? "Updated ✅" : `Added ${formatINR(payload.amount)} in ${payload.category}`, "success");
            closeModal();
            refreshAll();
        } else {
            const errData = await res.json();
            showToast(errData.error || "Something went wrong", "error");
        }
    } catch (err) {
        showToast("Network error", "error");
    }
}

// ─── Refresh All ───────────────────────────────────────────────────────────
function refreshAll() {
    fetchExpenses();
    fetchSummary();
    fetchCategories();
}

// ─── Export ────────────────────────────────────────────────────────────────
function exportCSV() {
    window.open(`${API}/api/export`, "_blank");
    showToast("Downloading CSV...", "info");
}

function exportExcel() {
    window.open(`${API}/api/export/excel`, "_blank");
    showToast("Downloading Excel...", "info");
}

// ─── Toast ─────────────────────────────────────────────────────────────────
function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const icons = { success: "✅", error: "❌", info: "ℹ️" };

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || ""}</span> ${escapeHtml(message)}`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add("removing");
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
