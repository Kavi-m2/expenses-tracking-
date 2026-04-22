/* ═══════════════════════════════════════════════════════════════════════════
   MY EXPENSES — Application Logic (OFFLINE VERSION)
   Currency: INR (₹)
   Storage: localStorage
   ═══════════════════════════════════════════════════════════════════════════ */

const CURRENCY = "₹";
const STORAGE_KEYS = {
    EXPENSES: "my_expenses_data",
    BUDGETS: "my_expenses_budgets_advanced"
};

const DEFAULT_EXPENSES = [
    {id:"3bd88e17",date:"2026-04-11",amount:3400.0,category:"Rent",description:"Rent"},
    {id:"7f8e65b6",date:"2026-04-11",amount:5183.0,category:"Other",description:"Other Spending (excluding breakdown)"},
    {id:"47757ba6",date:"2026-04-11",amount:200.0,category:"Shopping",description:"Pump"},
    {id:"0d48bb47",date:"2026-04-11",amount:1000.0,category:"Shopping",description:"Pant"},
    {id:"580b8ead",date:"2026-04-11",amount:3500.0,category:"Reserved",description:"Next Month (reserved)"},
    {id:"824eca0b",date:"2026-04-11",amount:1600.0,category:"Education",description:"Examples"},
    {id:"dd4187fd",date:"2026-04-11",amount:400.0,category:"Education",description:"Revaluation"},
    {id:"b555aa87",date:"2026-04-11",amount:500.0,category:"Shopping",description:"Shirt"},
    {id:"a5b45a3a",date:"2026-04-11",amount:700.0,category:"Education",description:"Clever"},
    {id:"b322743b",date:"2026-04-11",amount:700.0,category:"Education",description:"Clever (2nd)"},
    {id:"39f104e9",date:"2026-04-11",amount:300.0,category:"Health",description:"Sunscreen"},
    {id:"6307ff74",date:"2026-04-11",amount:200.0,category:"Entertainment",description:"Speaker"}
];

const DEFAULT_BUDGET_ADVANCED = {
    "2026-04": [
        { id: "init_1", category: "Rent", amount: 3400.0, description: "Monthly Rent" },
        { id: "init_2", category: "Reserved", amount: 4500.0, description: "Total reserved funds" },
        { id: "init_3", category: "Overall Unassigned", amount: 7100.0, description: "General Spending Limit" }
    ]
};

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
    reserved:       { icon: "🔒", css: "reserved" },
    other:          { icon: "📦", css: "other" },
};

const DEFAULT_CATEGORIES = ["Food", "Travel", "Utilities", "Health", "Shopping", "Transport", "Entertainment", "Education", "Rent", "Reserved"];

const CHART_COLORS = [
    "#00d2ff", "#00f2ff", "#bf00ff", "#00ff95",
    "#6366f1", "#ff0055", "#ff8c00", "#ffea00",
    "#0ea5e9", "#14b8a6", "#e879f9", "#eab308"
];

// ─── Local Storage Helpers ─────────────────────────────────────────────────
function getLocalExpenses() {
    let data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    if (!data) {
        // Fallback injection of lost offline data
        saveLocalExpenses(DEFAULT_EXPENSES);
        return DEFAULT_EXPENSES;
    }
    return JSON.parse(data);
}

function saveLocalExpenses(expenses) {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
}

function getLocalBudgets() {
    let data = localStorage.getItem(STORAGE_KEYS.BUDGETS);
    if (!data) {
        // Did they have legacy basic budgets?
        let legacy = localStorage.getItem("my_expenses_budgets");
        if (legacy) {
            let legacyParsed = JSON.parse(legacy);
            let migrated = {};
            for (const [m, amt] of Object.entries(legacyParsed)) {
                migrated[m] = [{ id: "l1", category: "Global Target", amount: amt, description: "Migrated from simple budget" }];
            }
            saveLocalBudgets(migrated);
            return migrated;
        } else {
            saveLocalBudgets(DEFAULT_BUDGET_ADVANCED);
            return DEFAULT_BUDGET_ADVANCED; // Use realistic fallback
        }
    }
    return JSON.parse(data);
}

function saveLocalBudgets(budgets) {
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
}

// ─── Utils ─────────────────────────────────────────────────────────────────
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
    const today = new Date();
    document.getElementById("header-date").textContent =
        today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    document.getElementById("form-date").valueAsDate = today;
    document.getElementById("budget-month").value = today.toISOString().slice(0, 7);

    renderCategoryChips();
    refreshAll();
    init3DBackground();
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
    document.querySelectorAll(".category-chip").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("form-category").value = value;
}

// ─── Fetch Data (Local) ────────────────────────────────────────────────────
function fetchExpenses() {
    let expenses = getLocalExpenses();

    const search = document.getElementById("search-input").value.trim().toLowerCase();
    const category = document.getElementById("category-filter").value;
    const dateFrom = document.getElementById("date-from").value;
    const dateTo = document.getElementById("date-to").value;

    if (search) {
        expenses = expenses.filter(e => 
            e.category.toLowerCase().includes(search) || 
            (e.description && e.description.toLowerCase().includes(search))
        );
    }
    if (category) {
        expenses = expenses.filter(e => e.category === category);
    }
    if (dateFrom) {
        expenses = expenses.filter(e => e.date >= dateFrom);
    }
    if (dateTo) {
        expenses = expenses.filter(e => e.date <= dateTo);
    }

    expenses.sort((a, b) => {
        let valA = a[currentSort];
        let valB = b[currentSort];
        if (currentSort === "amount") {
            return currentOrder === "desc" ? valB - valA : valA - valB;
        } else {
            if (valA < valB) return currentOrder === "desc" ? 1 : -1;
            if (valA > valB) return currentOrder === "desc" ? -1 : 1;
            return 0;
        }
    });

    renderExpenseList(expenses);
    document.getElementById("expense-count-label").textContent = expenses.length;
}

function debouncedFetch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(fetchExpenses, 300);
}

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
                <button class="action-btn" onclick="editExpense('${e.id}')" title="Edit">✏️</button>
                <button class="action-btn delete" onclick="confirmDelete('${e.id}')" title="Delete">🗑️</button>
            </div>
        </div>`;
    }).join("");
}

// ─── Summary Calculation (Itemized) ────────────────────────────────────────
function fetchSummary() {
    const expenses = getLocalExpenses();
    const budgetsMap = getLocalBudgets();
    
    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7); // YYYY-MM
    const todayStr = now.toISOString().slice(0, 10); // YYYY-MM-DD

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));
    const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const todayTotal = expenses.filter(e => e.date === todayStr).reduce((sum, e) => sum + e.amount, 0);

    // Calc Envelopes (Itemized Planning)
    const envelopesArray = budgetsMap[currentMonth] || [];
    let cumulativeBudgetLimit = 0;
    envelopesArray.forEach(env => {
        cumulativeBudgetLimit += env.amount;
    });

    const catTotals = {};
    expenses.forEach(e => catTotals[e.category] = (catTotals[e.category] || 0) + e.amount);
    
    let topCat = "—";
    let maxVal = 0;
    for (const [cat, val] of Object.entries(catTotals)) {
        if (val > maxVal) { maxVal = val; topCat = cat; }
    }

    const trend = {};
    expenses.forEach(e => {
        const m = e.date.slice(0, 7);
        trend[m] = (trend[m] || 0) + e.amount;
    });

    const byCategory = {};
    monthExpenses.forEach(e => {
        byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    });

    const data = {
        total,
        month_total: monthTotal,
        today_total: todayTotal,
        expense_count: expenses.length,
        top_category: topCat,
        envelopes: envelopesArray,
        budget: cumulativeBudgetLimit > 0 ? cumulativeBudgetLimit : null,
        current_month: currentMonth,
        by_category: byCategory,
        monthly_trend: trend,
        days_left: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1
    };

    if (data.budget) {
        data.daily_allowance = (data.budget - (monthTotal - todayTotal)) / data.days_left;
    }

    document.getElementById("stat-total").textContent = formatINR(data.total);
    document.getElementById("stat-month").textContent = formatINR(data.month_total);
    document.getElementById("stat-count").textContent = data.expense_count;
    document.getElementById("stat-top").textContent = data.top_category;

    updateBudgetUI(data);
    renderCategoryChart(data.by_category);
    renderTrendChart(data.monthly_trend);
}

function updateBudgetUI(data) {
    const monthLabel = document.getElementById("budget-month-label");
    const barFill = document.getElementById("budget-bar-fill");
    const spentEl = document.getElementById("budget-spent");
    const remainingEl = document.getElementById("budget-remaining");
    const totalEl = document.getElementById("budget-total-label");
    const dailyInfo = document.getElementById("budget-daily-info");
    const envelopesContainer = document.getElementById("itemized-envelopes");

    const [y, m] = data.current_month.split("-");
    monthLabel.textContent = new Date(y, m - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    spentEl.textContent = `Spent: ${formatINR(data.month_total)}`;

    if (data.budget !== null && data.budget > 0) {
        const pct = Math.min((data.month_total / data.budget) * 100, 100);
        barFill.style.width = `${pct}%`;
        barFill.classList.remove("warning", "danger");
        remainingEl.classList.remove("warning", "danger");

        if (pct >= 90) { barFill.classList.add("danger"); remainingEl.classList.add("danger"); } 
        else if (pct >= 70) { barFill.classList.add("warning"); remainingEl.classList.add("warning"); }

        const remaining = data.budget - data.month_total;
        remainingEl.textContent = remaining >= 0 ? `${formatINR(remaining)} remaining` : `${formatINR(Math.abs(remaining))} over budget!`;
        if(remaining < 0) remainingEl.classList.add("danger");
        
        totalEl.textContent = `Total Allocated: ${formatINR(data.budget)}`;

        dailyInfo.style.display = "grid";
        document.getElementById("today-spent").textContent = formatINR(data.today_total);
        document.getElementById("daily-allowance").textContent = data.daily_allowance !== null ? formatINR(Math.max(0, data.daily_allowance)) : "—";
        document.getElementById("days-left").textContent = data.days_left;
        document.getElementById("budget-remaining-val").textContent = remaining >= 0 ? formatINR(remaining) : `-${formatINR(Math.abs(remaining))}`;

        // Render advanced envelopes
        envelopesContainer.style.display = "grid";
        envelopesContainer.style.gap = "10px";
        envelopesContainer.innerHTML = data.envelopes.map(env => {
            const spentOnThis = data.by_category[env.category] || 0;
            const envPct = Math.min((spentOnThis / env.amount) * 100, 100) || 0;
            let barColor = envPct > 90 ? "var(--rose)" : (envPct > 70 ? "var(--amber)" : "var(--cyan)");
            return `
                <div style="background: var(--bg-input); padding: 12px; border-radius: 8px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.85rem;">
                        <strong style="color:var(--text-primary)">${escapeHtml(env.category)}</strong>
                        <span style="color:var(--text-muted)">${formatINR(spentOnThis)} / ${formatINR(env.amount)}</span>
                    </div>
                    <div style="height: 6px; background: rgba(255,255,255,0.05); border-radius: 3px; overflow: hidden;">
                        <div style="width: ${envPct}%; height: 100%; background: ${barColor};"></div>
                    </div>
                    ${env.description ? `<div style="font-size:0.7rem; color:var(--text-dim); margin-top:6px;">${escapeHtml(env.description)}</div>` : ''}
                </div>
            `;
        }).join("");
        
    } else {
        barFill.style.width = "0%";
        remainingEl.textContent = "Set your envelopes →";
        remainingEl.className = "budget-remaining-text";
        totalEl.textContent = "No budget set";
        dailyInfo.style.display = "none";
        envelopesContainer.style.display = "none";
    }
}

function fetchCategories() {
    const expenses = getLocalExpenses();
    const categories = [...new Set(expenses.map(e => e.category))];

    const filter = document.getElementById("category-filter");
    const current = filter.value;
    filter.innerHTML = '<option value="">All</option>';
    categories.forEach(c => {
        filter.innerHTML += `<option value="${escapeHtml(c)}" ${c === current ? "selected" : ""}>${escapeHtml(c)}</option>`;
    });

    const datalist = document.getElementById("category-suggestions");
    datalist.innerHTML = [...new Set([...categories, ...DEFAULT_CATEGORIES])]
        .map(c => `<option value="${escapeHtml(c)}">`).join("");

    renderCategoryChips(categories);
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
        data: { labels, datasets: [{ data: values, backgroundColor: CHART_COLORS.slice(0, labels.length), borderWidth: 0, hoverOffset: 6 }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: "65%",
            plugins: {
                legend: { position: "right", labels: { color: "#94a3b8", padding: 10, font: { family: "Inter", size: 11 }, usePointStyle: true, pointStyleWidth: 8 } },
                tooltip: { backgroundColor: "#0d1117", titleColor: "#f0f6fc", bodyColor: "#8b949e", bodyFont: { family: "Inter" }, callbacks: { label: ctx => ` ${formatINR(ctx.parsed)}` } }
            }
        }
    });
}
function renderTrendChart(monthlyTrend) {
    const ctx = document.getElementById("trend-chart").getContext("2d");
    const sortedMonths = Object.keys(monthlyTrend).sort();
    const labels = sortedMonths.map(m => { const [y, mo] = m.split("-"); return new Date(y, mo - 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }); });
    const values = sortedMonths.map(m => monthlyTrend[m]);

    if (trendChart) trendChart.destroy();
    if (labels.length === 0) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        return;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, "rgba(0, 210, 255, 0.35)");
    gradient.addColorStop(1, "rgba(0, 210, 255, 0.0)");

    trendChart = new Chart(ctx, {
        type: "bar",
        data: { labels, datasets: [{ data: values, backgroundColor: gradient, borderColor: "#00d2ff", borderWidth: 2, borderRadius: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { color: "#64748b", font: { family: "Inter", size: 11 } } },
                y: { grid: { color: "rgba(255,255,255,0.03)" }, ticks: { color: "#64748b", font: { family: "Inter", size: 11 }, callback: v => `₹${v}` } }
            }
        }
    });
}

// ─── Modals (Expense) ──────────────────────────────────────────────────────
function openModal(editData = null) {
    const overlay = document.getElementById("modal-overlay");
    const title = document.getElementById("modal-title");
    const submitBtn = document.getElementById("form-submit-btn");
    document.getElementById("expense-form").reset();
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
        document.querySelectorAll(".category-chip").forEach(chip => {
            if (chip.textContent.trim().includes(editData.category)) chip.classList.add("active");
        });
    } else {
        title.textContent = "➕ Add Expense";
        submitBtn.textContent = "✅ Add Expense";
        document.getElementById("form-date").valueAsDate = new Date();
    }
    overlay.classList.add("active");
}
function closeModal() { document.getElementById("modal-overlay").classList.remove("active"); }
function closeModalOnOverlay(e) { if (e.target === e.currentTarget) closeModal(); }

// ─── Modals (Itemized Budget) ──────────────────────────────────────────────
function openBudgetModal() {
    const overlay = document.getElementById("budget-modal-overlay");
    overlay.classList.add("active");
    renderBudgetLinesForMonth();
}
function closeBudgetModal() { document.getElementById("budget-modal-overlay").classList.remove("active"); }
function closeBudgetModalOnOverlay(e) { if (e.target === e.currentTarget) closeBudgetModal(); }

function renderBudgetLinesForMonth() {
    const month = document.getElementById("budget-month").value;
    const allBudgets = getLocalBudgets();
    const items = allBudgets[month] || [];
    
    document.getElementById("budget-item-lines").innerHTML = ""; // Clear existing
    if(items.length === 0) {
        addBudgetline(); // Start with one empty slot
    } else {
        items.forEach(env => addBudgetline(env.category, env.amount, env.description));
    }
}

function addBudgetline(category = "", amount = "", notes = "") {
    const container = document.getElementById("budget-item-lines");
    const div = document.createElement("div");
    div.style.cssText = `display:flex; gap:8px; margin-bottom:10px; align-items:flex-start;`;
    div.className = "budget-envelope-row";

    div.innerHTML = `
        <div style="flex:2">
            <input type="text" class="form-input budget-row-cat" placeholder="e.g. Rent, Groceries" value="${escapeHtml(category)}" required>
        </div>
        <div style="flex:1">
            <input type="number" class="form-input budget-row-amt" step="1" min="1" placeholder="₹ Limit" value="${amount}" required>
        </div>
        <div style="flex:2">
            <input type="text" class="form-input budget-row-not" placeholder="Notes (Optional)" value="${escapeHtml(notes)}">
        </div>
        <button type="button" class="action-btn delete" style="padding:12px; margin-top:2px;" onclick="this.parentElement.remove()" title="Remove Envelope">🗑️</button>
    `;
    container.appendChild(div);
}

function handleBudgetSubmit(e) {
    e.preventDefault();
    const month = document.getElementById("budget-month").value;
    
    const rows = document.querySelectorAll(".budget-envelope-row");
    const newEnvelopes = [];
    rows.forEach((row, i) => {
        newEnvelopes.push({
            id: `env_${Date.now()}_${i}`,
            category: row.querySelector(".budget-row-cat").value.trim(),
            amount: parseFloat(row.querySelector(".budget-row-amt").value),
            description: row.querySelector(".budget-row-not").value.trim()
        });
    });

    if(newEnvelopes.length === 0) {
        showToast("Cannot save empty budget plan", "error");
        return;
    }

    const allBudgets = getLocalBudgets();
    allBudgets[month] = newEnvelopes;
    saveLocalBudgets(allBudgets);

    showToast(`Budget Plan updated for ${month}!`, "success");
    closeBudgetModal();
    fetchSummary();
}

// ─── Actions ───────────────────────────────────────────────────────────────
function editExpense(id) {
    const expenses = getLocalExpenses();
    const expense = expenses.find(e => e.id === id);
    if (expense) openModal(expense);
}

function confirmDelete(id) {
    if (!confirm("Delete this expense?")) return;
    const expenses = getLocalExpenses().filter(e => e.id !== id);
    saveLocalExpenses(expenses);
    showToast("Expense deleted", "success");
    refreshAll();
}

function handleSubmit(e) {
    e.preventDefault();

    const editId = document.getElementById("edit-id").value;
    const amount = parseFloat(document.getElementById("form-amount").value);
    const date = document.getElementById("form-date").value;
    const category = document.getElementById("form-category").value.trim();
    const description = document.getElementById("form-desc").value.trim() || null;

    if (!category) return showToast("Please select a category", "error");

    const expenses = getLocalExpenses();
    if (editId) {
        const index = expenses.findIndex(e => e.id === editId);
        if (index !== -1) expenses[index] = { id: editId, amount, date, category, description };
    } else {
        expenses.push({ id: Date.now().toString(), amount, date, category, description });
    }

    saveLocalExpenses(expenses);
    showToast(editId ? "Updated ✅" : `Added ${formatINR(amount)} in ${category}`, "success");
    closeModal();
    refreshAll();
}

function refreshAll() {
    fetchExpenses();
    fetchSummary();
    fetchCategories();
}

function exportCSV() {
    const expenses = getLocalExpenses();
    if (expenses.length === 0) return showToast("No data to export", "info");

    const headers = ["ID", "Amount", "Date", "Category", "Description"];
    const rows = expenses.map(e => [e.id, e.amount, e.date, e.category, e.description || ""]);
    
    let csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.map(cell => `"${cell}"`).join(",")).join("\n");

    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `expenses_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("Downloading CSV...", "info");
}

function exportExcel() { exportCSV(); }

function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const icons = { success: "✅", error: "❌", info: "ℹ️" };
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || ""}</span> ${escapeHtml(message)}`;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add("removing"); setTimeout(() => toast.remove(), 300); }, 3000);
}

// ─── 3D Background Engine (Three.js) ───────────────────────────────────────
function init3DBackground() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 30;

    const geometry = new THREE.IcosahedronGeometry(1, 0);
    const material = new THREE.MeshPhongMaterial({ color: 0x00d2ff, wireframe: true, transparent: true, opacity: 0.2 });

    const particles = [];
    for (let i = 0; i < 40; i++) {
        const mesh = new THREE.Mesh(geometry, material.clone());
        mesh.position.set((Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100, (Math.random() - 0.5) * 50);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        const s = Math.random() * 2 + 0.5;
        mesh.scale.set(s, s, s);
        scene.add(mesh);
        particles.push({ mesh, speed: Math.random() * 0.02 + 0.005, rotSpeed: Math.random() * 0.01 });
    }

    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(1, 1, 2);
    scene.add(light);
    scene.add(new THREE.AmbientLight(0x404040, 2));

    let mouseX = 0, mouseY = 0;
    window.addEventListener('mousemove', (e) => { mouseX = (e.clientX - window.innerWidth / 2) / 100; mouseY = (e.clientY - window.innerHeight / 2) / 100; });

    function animate() {
        requestAnimationFrame(animate);
        particles.forEach(p => {
            p.mesh.rotation.x += p.rotSpeed;
            p.mesh.rotation.y += p.rotSpeed;
            p.mesh.position.y += p.speed;
            if (p.mesh.position.y > 50) p.mesh.position.y = -50;
        });
        camera.position.x += (mouseX - camera.position.x) * 0.05;
        camera.position.y += (-mouseY - camera.position.y) * 0.05;
        camera.lookAt(scene.position);
        renderer.render(scene, camera);
    }
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    animate();
}

document.addEventListener("keydown", e => { if (e.key === "Escape") { closeModal(); closeBudgetModal(); } });
