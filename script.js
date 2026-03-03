const STORAGE_KEY = "expense-tracker-items";
const BUDGET_STORAGE_KEY = "expense-tracker-monthly-limit";

const CATEGORIES = [
  { label: "Продукты", emoji: "🍎" },
  { label: "Жилье", emoji: "🏠" },
  { label: "Транспорт", emoji: "🚌" },
  { label: "Такси", emoji: "🚕" },
  { label: "Здоровье", emoji: "💊" },
  { label: "Кофе", emoji: "☕️" },
  { label: "Рестораны", emoji: "🍔" },
  { label: "Развлечения", emoji: "🎬" },
  { label: "Покупки", emoji: "🛍" },
  { label: "Подписки", emoji: "📱" },
  { label: "Красота", emoji: "💅" },
  { label: "Подарки", emoji: "🎁" },
  { label: "Другое", emoji: "❓" }
];

let categoryChartInstances = [];
let dailyChartInstances = [];

function todayISO() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadExpenses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveExpenses(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function createExpense(amount, category, date, comment) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    amount: Number(amount),
    category: category.trim() || "Без категории",
    date,
    comment: comment.trim(),
    createdAt: Date.now()
  };
}

function getCategoryEmoji(rawCategory) {
  const key = (rawCategory || "").trim().toLowerCase();
  const found = CATEGORIES.find(
    (c) => c.label.toLowerCase() === key || c.label.toLowerCase().replace("ё", "е") === key.replace("ё", "е")
  );
  return found ? found.emoji : "❓";
}

function getCategoryColor(rawCategory) {
  const colors = [
    "rgba(79, 70, 229, 0.25)",
    "rgba(34, 197, 94, 0.25)",
    "rgba(249, 115, 22, 0.25)",
    "rgba(236, 72, 153, 0.25)",
    "rgba(6, 182, 212, 0.25)",
    "rgba(250, 204, 21, 0.2)",
    "rgba(168, 85, 247, 0.25)",
    "rgba(239, 68, 68, 0.2)"
  ];
  const key = (rawCategory || "").trim();
  let n = 0;
  for (let i = 0; i < key.length; i++) n += key.charCodeAt(i);
  return colors[n % colors.length];
}

function getMonthlyLimit() {
  const raw = localStorage.getItem(BUDGET_STORAGE_KEY);
  if (raw === null || raw === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function setMonthlyLimit(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    localStorage.removeItem(BUDGET_STORAGE_KEY);
    return;
  }
  localStorage.setItem(BUDGET_STORAGE_KEY, String(n));
}

function currentMonthISO() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function getExpensesForCurrentMonth(expenses) {
  const prefix = currentMonthISO();
  return expenses.filter((e) => e.date && e.date.startsWith(prefix));
}

function formatAmount(value) {
  return value.toFixed(2);
}

function getGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Доброе утро!";
  if (h >= 12 && h < 17) return "Добрый день!";
  if (h >= 17 && h < 21) return "Добрый вечер!";
  return "Доброй ночи!";
}

function renderGreeting() {
  const el = document.getElementById("greeting");
  if (el) el.textContent = getGreeting();
}

function getSelectedDate() {
  const filterInput = document.getElementById("filterDate");
  return filterInput.value || todayISO();
}

function getSelectedPeriod() {
  const select = document.getElementById("periodSelect");
  const value = select?.value || "day";
  if (value === "week" || value === "month") return value;
  return "day";
}

function parseISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isInPeriod(expenseDateISO, anchorDateISO, period) {
  const expenseDate = parseISODate(expenseDateISO);
  const anchorDate = parseISODate(anchorDateISO);

  const msPerDay = 24 * 60 * 60 * 1000;
  const diffMs = anchorDate - expenseDate;
  const diffDays = diffMs / msPerDay;

  if (diffDays < 0) return false;

  if (period === "week") {
    return diffDays <= 6;
  }
  if (period === "month") {
    return diffDays <= 29;
  }
  return diffDays <= 0;
}

function calculateTotalsForPeriod(expenses, anchorDateISO, period) {
  const periodItems = expenses.filter((e) =>
    isInPeriod(e.date, anchorDateISO, period)
  );

  const total = periodItems.reduce((sum, e) => sum + e.amount, 0);
  const byCategory = {};
  const dayTotals = {};
  for (const e of periodItems) {
    const key = e.category;
    byCategory[key] = (byCategory[key] || 0) + e.amount;
    dayTotals[e.date] = (dayTotals[e.date] || 0) + e.amount;
  }
  const daysInPeriod = period === "week" ? 7 : period === "month" ? 30 : 1;
  return { total, byCategory, periodItems, dayTotals, daysInPeriod };
}

function renderSummary(totals) {
  const { total } = totals;
  const totalForDayEl = document.getElementById("totalForDay");
  if (totalForDayEl) totalForDayEl.textContent = formatAmount(total);

  const categoryTotalsEl = document.getElementById("categoryTotals");
  if (!categoryTotalsEl) return;

  const { byCategory } = totals;
  categoryTotalsEl.innerHTML = "";
  const categories = Object.keys(byCategory);
  if (categories.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = "Нет расходов за выбранный период";
    categoryTotalsEl.appendChild(li);
    return;
  }
  categories
    .sort((a, b) => byCategory[b] - byCategory[a])
    .forEach((cat) => {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${getCategoryEmoji(cat)} ${cat}`;
      const value = document.createElement("span");
      value.textContent = formatAmount(byCategory[cat]);
      li.appendChild(label);
      li.appendChild(value);
      categoryTotalsEl.appendChild(li);
    });
}

function buildDateRange(anchorDateISO, daysInPeriod) {
  const result = [];
  const anchor = parseISODate(anchorDateISO);
  for (let i = daysInPeriod - 1; i >= 0; i -= 1) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    result.push(`${year}-${month}-${day}`);
  }
  return result;
}

function renderAnalytics(totals, anchorDateISO, period) {
  const { total, byCategory, dayTotals, daysInPeriod } = totals;

  const totalAmountStatEl = document.getElementById("totalAmountStat");
  const avgPerDayStatEl = document.getElementById("avgPerDayStat");
  const topCategoryStatEl = document.getElementById("topCategoryStat");

  if (!totalAmountStatEl || !avgPerDayStatEl || !topCategoryStatEl) {
    return;
  }

  const days = daysInPeriod || 1;
  const avgPerDay = days > 0 ? total / days : 0;

  totalAmountStatEl.textContent = formatAmount(total);
  avgPerDayStatEl.textContent = formatAmount(avgPerDay);

  let topCategory = null;
  let topValue = 0;
  for (const [cat, value] of Object.entries(byCategory)) {
    if (value > topValue) {
      topValue = value;
      topCategory = cat;
    }
  }
  if (!topCategory) {
    topCategoryStatEl.textContent = "—";
  } else {
    topCategoryStatEl.textContent = `${topCategory} (${formatAmount(
      topValue
    )})`;
  }

  if (typeof Chart === "undefined") {
    return;
  }

  const analyticsView = document.querySelector('[data-view="analytics"]');
  const isAnalyticsVisible = analyticsView?.classList.contains("active");
  if (!isAnalyticsVisible) {
    return;
  }

  const categoryCanvases = [
    document.getElementById("categoryChartCanvasFull")
  ].filter(Boolean);
  const dailyCanvases = [
    document.getElementById("dailyChartCanvasFull")
  ].filter(Boolean);

  if (categoryCanvases.length === 0 || dailyCanvases.length === 0) {
    return;
  }

  const categoryKeys = Object.keys(byCategory);
  const categoryLabels = categoryKeys.map(
    (cat) => `${getCategoryEmoji(cat)} ${cat}`
  );
  const categoryData = categoryKeys.map((key) => byCategory[key]);

  const colors = [
    "#4f46e5",
    "#22c55e",
    "#f97316",
    "#ec4899",
    "#06b6d4",
    "#facc15",
    "#a855f7",
    "#ef4444"
  ];

  categoryChartInstances.forEach((inst) => inst.destroy());
  categoryChartInstances = [];

  if (categoryLabels.length > 0) {
    categoryCanvases.forEach((canvas) => {
      const chart = new Chart(canvas.getContext("2d"), {
        type: "pie",
        data: {
          labels: categoryLabels,
          datasets: [
            {
              data: categoryData,
              backgroundColor: categoryLabels.map(
                (_, idx) => colors[idx % colors.length]
              ),
              borderColor: "#020617",
              borderWidth: 1
            }
          ]
        },
        options: {
          plugins: {
            legend: {
              labels: {
                color: "#e5e7eb",
                font: { size: 11 }
              }
            }
          }
        }
      });
      categoryChartInstances.push(chart);
    });
  }

  const dateLabels = buildDateRange(anchorDateISO, days);
  const dailyData = dateLabels.map((iso) => dayTotals[iso] || 0);

  dailyChartInstances.forEach((inst) => inst.destroy());
  dailyChartInstances = [];

  dailyCanvases.forEach((canvas) => {
    const chart = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels: dateLabels,
        datasets: [
          {
            label: "Расходы",
            data: dailyData,
            backgroundColor: "#4f46e5",
            borderRadius: 6
          }
        ]
      },
      options: {
        scales: {
          x: {
            ticks: {
              color: "#9ca3af",
              font: { size: 10 },
              maxRotation: 50,
              minRotation: 30
            },
            grid: {
              display: false
            }
          },
          y: {
            ticks: {
              color: "#9ca3af",
              font: { size: 10 }
            },
            grid: {
              color: "rgba(55, 65, 81, 0.7)"
            }
          }
        },
        plugins: {
          legend: {
            labels: {
              color: "#e5e7eb",
              font: { size: 11 }
            }
          }
        }
      }
    });
    dailyChartInstances.push(chart);
  });
}

function getHistorySearchTerm() {
  const input = document.getElementById("historySearch");
  if (!input) return "";
  return input.value.trim().toLowerCase();
}

function renderTable(expenses) {
  const tbody = document.getElementById("expenseList");
  tbody.innerHTML = "";

  if (expenses.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty-state";
    td.textContent = "Расходы ещё не добавлены";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  const sorted = [...expenses].sort((a, b) => {
    if (a.date === b.date) {
      return b.createdAt - a.createdAt;
    }
    return a.date < b.date ? 1 : -1;
  });

  const selectedDate = getSelectedDate();
  const period = getSelectedPeriod();
  const term = getHistorySearchTerm();

  const visible = term
    ? sorted.filter((e) => {
        const haystack = `${e.date} ${e.category} ${e.comment || ""} ${formatAmount(
          e.amount
        )}`.toLowerCase();
        return haystack.includes(term);
      })
    : sorted;

  if (visible.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty-state";
    td.textContent = "Расходы не найдены";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  for (const e of visible) {
    const tr = document.createElement("tr");

    const tdDate = document.createElement("td");
    const datePill = document.createElement("span");
    datePill.className = "pill";
    datePill.textContent = e.date;
    tdDate.appendChild(datePill);

    const tdCategory = document.createElement("td");
    const catChip = document.createElement("span");
    catChip.className = "chip";
    catChip.textContent = `${getCategoryEmoji(e.category)} ${e.category}`;
    tdCategory.appendChild(catChip);

    const tdComment = document.createElement("td");
    tdComment.textContent = e.comment || "—";

    const tdAmount = document.createElement("td");
    tdAmount.className = "col-right";
    tdAmount.textContent = formatAmount(e.amount);

    const tdActions = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn";
    delBtn.textContent = "✕";
    delBtn.title = "Удалить";
    delBtn.addEventListener("click", () => {
      const current = loadExpenses();
      const filtered = current.filter((item) => item.id !== e.id);
      saveExpenses(filtered);
      renderAll();
    });
    tdActions.appendChild(delBtn);

    if (isInPeriod(e.date, selectedDate, period)) {
      tr.style.boxShadow = "inset 2px 0 0 0 rgba(34, 197, 94, 0.7)";
    }

    tr.appendChild(tdDate);
    tr.appendChild(tdCategory);
    tr.appendChild(tdComment);
    tr.appendChild(tdAmount);
    tr.appendChild(tdActions);
    tbody.appendChild(tr);
  }
}

function renderBudgetProgress() {
  const limit = getMonthlyLimit();
  const expenses = loadExpenses();
  const monthExpenses = getExpensesForCurrentMonth(expenses);
  const spent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

  const fillEl = document.getElementById("budgetProgressFill");
  const remainingEl = document.getElementById("budgetRemaining");
  const blockEl = document.getElementById("budgetBlock");

  if (!fillEl || !remainingEl) return;

  if (limit <= 0) {
    if (blockEl) blockEl.style.display = "none";
    return;
  }
  if (blockEl) blockEl.style.display = "";

  const percent = Math.min(100, (spent / limit) * 100);
  const remaining = Math.max(0, limit - spent);
  fillEl.style.width = percent + "%";
  fillEl.classList.toggle("is-over", percent >= 100);
  if (fillEl.closest("[role=progressbar]")) {
    fillEl.closest("[role=progressbar]").setAttribute("aria-valuenow", Math.round(percent));
  }
  remainingEl.textContent = formatAmount(remaining);
}

const LAST_OPERATIONS_COUNT = 5;

function renderLastOperations(expenses) {
  const container = document.getElementById("lastOperationsList");
  if (!container) return;

  container.innerHTML = "";

  const sorted = [...expenses].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const last = sorted.slice(0, LAST_OPERATIONS_COUNT);

  if (last.length === 0) {
    const empty = document.createElement("div");
    empty.className = "last-operations-empty";
    empty.textContent = "Пока нет операций";
    container.appendChild(empty);
    return;
  }

  last.forEach((e) => {
    const item = document.createElement("div");
    item.className = "last-operation-item";
    const iconCircle = document.createElement("div");
    iconCircle.className = "last-operation__icon";
    iconCircle.style.backgroundColor = getCategoryColor(e.category);
    iconCircle.textContent = getCategoryEmoji(e.category);
    const body = document.createElement("div");
    body.className = "last-operation__body";
    const title = document.createElement("span");
    title.className = "last-operation__title";
    title.textContent = e.category;
    const date = document.createElement("span");
    date.className = "last-operation__date";
    date.textContent = e.date;
    body.appendChild(title);
    body.appendChild(date);
    const amount = document.createElement("span");
    amount.className = "last-operation__amount";
    amount.textContent = formatAmount(e.amount);
    item.appendChild(iconCircle);
    item.appendChild(body);
    item.appendChild(amount);
    container.appendChild(item);
  });
}

function renderInsights(expenses) {
  const container = document.getElementById("insightsScroll");
  if (!container) return;

  container.innerHTML = "";

  const today = todayISO();
  const yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  })();

  const weekAgo = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  })();

  const weekExpenses = expenses.filter((e) => e.date >= weekAgo && e.date <= today);
  const byCategory = {};
  for (const e of weekExpenses) {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  }
  let topWeek = null;
  let topSum = 0;
  for (const [name, sum] of Object.entries(byCategory)) {
    if (sum > topSum) {
      topSum = sum;
      topWeek = name;
    }
  }

  const todaySum = expenses.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);
  const yesterdaySum = expenses.filter((e) => e.date === yesterday).reduce((s, e) => s + e.amount, 0);
  let percentDiff = null;
  if (yesterdaySum > 0) {
    percentDiff = Math.round(((todaySum - yesterdaySum) / yesterdaySum) * 100);
  }

  function addCard(emoji, text) {
    const card = document.createElement("div");
    card.className = "insight-mini-card";
    card.innerHTML = `<span class="insight-mini-card__emoji">${emoji}</span><span class="insight-mini-card__text">${text}</span>`;
    container.appendChild(card);
  }

  if (topWeek) {
    addCard("🏆", `Топ недели: ${topWeek}`);
  }
  if (percentDiff !== null) {
    if (percentDiff < 0) {
      addCard("📉", `Траты на ${Math.abs(percentDiff)}% ниже, чем вчера`);
    } else if (percentDiff > 0) {
      addCard("📈", `Траты на ${percentDiff}% выше, чем вчера`);
    }
  }
  addCard("📅", "До зарплаты: —");
}

function analyzeExpenses(expenses) {
  const result = {
    topCategory: null,
    topCategoryPercent: 0,
    anomalyDate: null,
    dailyBudgetAdvice: null
  };

  if (!expenses.length) return result;

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const byCategory = {};
  for (const e of expenses) {
    const key = e.category;
    byCategory[key] = (byCategory[key] || 0) + e.amount;
  }

  let topName = null;
  let topSum = 0;
  for (const [name, sum] of Object.entries(byCategory)) {
    if (sum > topSum) {
      topSum = sum;
      topName = name;
    }
  }
  result.topCategory = topName;
  result.topCategoryPercent = total > 0 ? (topSum / total) * 100 : 0;

  const dayTotals = {};
  for (const e of expenses) {
    dayTotals[e.date] = (dayTotals[e.date] || 0) + e.amount;
  }
  const daysWithData = Object.keys(dayTotals).length;
  const avgDaily = daysWithData > 0 ? total / daysWithData : 0;
  let anomalyDate = null;
  let maxRatio = 1.3;
  for (const [date, sum] of Object.entries(dayTotals)) {
    if (avgDaily > 0 && sum >= avgDaily * 1.5 && sum / avgDaily > maxRatio) {
      maxRatio = sum / avgDaily;
      anomalyDate = date;
    }
  }
  if (!anomalyDate && daysWithData > 0) {
    const entries = Object.entries(dayTotals).sort((a, b) => b[1] - a[1]);
    if (entries[0] && entries[0][1] > avgDaily * 1.2) {
      anomalyDate = entries[0][0];
    }
  }
  result.anomalyDate = anomalyDate;

  const limit = getMonthlyLimit();
  if (limit > 0) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const today = now.getDate();
    const daysLeft = Math.max(1, lastDay - today + 1);
    const monthExpenses = getExpensesForCurrentMonth(expenses);
    const monthSpent = monthExpenses.reduce((s, e) => s + e.amount, 0);
    const remaining = Math.max(0, limit - monthSpent);
    result.dailyBudgetAdvice = remaining / daysLeft;
  }

  return result;
}

function renderAICards() {
  const expenses = loadExpenses();
  const analysis = analyzeExpenses(expenses);

  const topEl = document.getElementById("aiTextTopCategory");
  const anomalyEl = document.getElementById("aiTextAnomaly");
  const adviceEl = document.getElementById("aiTextAdvice");

  if (topEl) {
    if (!analysis.topCategory) {
      topEl.textContent = "Пока нет данных о тратах по категориям.";
    } else {
      const pct = formatAmount(analysis.topCategoryPercent);
      topEl.textContent = `Больше всего ты тратишь на ${analysis.topCategory}. Это ${pct}% от всех расходов.`;
    }
  }

  if (anomalyEl) {
    if (!analysis.anomalyDate) {
      anomalyEl.textContent = "Заметных аномалий по дням нет — траты распределены ровно.";
    } else {
      anomalyEl.textContent = `Ого, ${analysis.anomalyDate} был затратный день!`;
    }
  }

  if (adviceEl) {
    if (analysis.dailyBudgetAdvice != null && analysis.dailyBudgetAdvice > 0) {
      adviceEl.textContent = `Чтобы уложиться в бюджет, старайся тратить не более ${formatAmount(analysis.dailyBudgetAdvice)} в день.`;
    } else {
      adviceEl.textContent = "Укажите месячный лимит в Настройках — тогда появится совет по дневному лимиту.";
    }
  }
}

function renderAll() {
  const expenses = loadExpenses();
  const dateISO = getSelectedDate();
  const period = getSelectedPeriod();
  const totals = calculateTotalsForPeriod(expenses, dateISO, period);
  renderSummary(totals);
  renderTable(expenses);
  renderAnalytics(totals, dateISO, period);

  const todayValueEl = document.getElementById("todaySpentValue");
  if (todayValueEl) {
    const today = todayISO();
    const todayTotal = expenses
      .filter((e) => e.date === today)
      .reduce((sum, e) => sum + e.amount, 0);
    todayValueEl.textContent = formatAmount(todayTotal);
  }

  renderBudgetProgress();
  renderLastOperations(expenses);
  renderGreeting();
  renderInsights(expenses);
}

function setupForm() {
  const form = document.getElementById("expenseForm");
  const amountInput = document.getElementById("amount");
  const categoryInput = document.getElementById("category");
  const dateInput = document.getElementById("date");
  const commentInput = document.getElementById("comment");
  const clearAllBtn = document.getElementById("clearAll");
  const filterDateInput = document.getElementById("filterDate");
  const periodSelect = document.getElementById("periodSelect");
  const historySearchInput = document.getElementById("historySearch");

  const today = todayISO();
  if (dateInput) dateInput.value = today;
  if (filterDateInput) filterDateInput.value = today;

  const categoryGrid = document.getElementById("categoryGrid");
  if (categoryGrid && categoryInput) {
    CATEGORIES.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-btn";
      btn.dataset.category = c.label;
      btn.innerHTML = `<span class="category-btn__emoji">${c.emoji}</span><span class="category-btn__label">${c.label}</span>`;
      btn.addEventListener("click", () => {
        categoryGrid.querySelectorAll(".category-btn").forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        categoryInput.value = c.label;
      });
      categoryGrid.appendChild(btn);
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const amountValue = Number(amountInput?.value);

    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      alert("Введите корректную сумму больше 0");
      return;
    }

    const categoryValue = (categoryInput && categoryInput.value) ? categoryInput.value.trim() : "";
    if (!categoryValue) {
      alert("Выберите категорию");
      return;
    }

    const dateValue = dateInput?.value || todayISO();
    const commentValue = commentInput?.value ?? "";

    const newItem = createExpense(
      amountValue,
      categoryValue,
      dateValue,
      commentValue
    );

    const current = loadExpenses();
    current.push(newItem);
    saveExpenses(current);

    form.reset();
    if (dateInput) dateInput.value = dateValue;
    if (categoryInput) categoryInput.value = "";
    categoryGrid?.querySelectorAll(".category-btn").forEach((b) => b.classList.remove("is-selected"));
    renderAll();
  });

  if (filterDateInput) filterDateInput.addEventListener("change", () => renderAll());
  if (periodSelect) periodSelect.addEventListener("change", () => renderAll());

  if (historySearchInput) {
    historySearchInput.addEventListener("input", () => {
      const expenses = loadExpenses();
      renderTable(expenses);
    });
  }

  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", () => {
      if (!confirm("Удалить все сохранённые расходы?")) return;
      localStorage.removeItem(STORAGE_KEY);
      renderAll();
    });
  }

  const showAllHistoryBtn = document.getElementById("showAllHistory");
  if (showAllHistoryBtn) {
    showAllHistoryBtn.addEventListener("click", () => setActiveView("history"));
  }

  const monthlyLimitInput = document.getElementById("monthlyLimit");
  if (monthlyLimitInput) {
    const limit = getMonthlyLimit();
    monthlyLimitInput.value = limit > 0 ? limit : "";
    monthlyLimitInput.addEventListener("change", () => {
      const val = monthlyLimitInput.value.trim();
      setMonthlyLimit(val === "" ? 0 : val);
      renderBudgetProgress();
    });
    monthlyLimitInput.addEventListener("input", () => {
      const val = monthlyLimitInput.value.trim();
      setMonthlyLimit(val === "" ? 0 : val);
      renderBudgetProgress();
    });
  }
}

function setActiveView(viewName) {
  const views = document.querySelectorAll("[data-view]");
  views.forEach((v) => {
    v.classList.toggle("active", v.dataset.view === viewName);
  });

  const navItems = document.querySelectorAll("[data-nav]");
  navItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.nav === viewName);
  });

  if (viewName === "ai") {
    renderAICards();
  }
  if (viewName === "analytics") {
    const expenses = loadExpenses();
    const dateISO = getSelectedDate();
    const period = getSelectedPeriod();
    const totals = calculateTotalsForPeriod(expenses, dateISO, period);
    renderAnalytics(totals, dateISO, period);
  }
}

function setupNavigation() {
  const navItems = document.querySelectorAll("[data-nav]");
  if (!navItems.length) return;

  navItems.forEach((item) => {
    item.addEventListener("click", () => {
      const target = item.dataset.nav || "home";
      setActiveView(target);
    });
  });

  setActiveView("home");
}

document.addEventListener("DOMContentLoaded", () => {
  setupForm();
  setupNavigation();
  renderAll();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});

