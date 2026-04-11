# 💰 Expense Tracker

A simple, beautiful expense tracking app for everyone. Track daily spending in **₹ INR**, set monthly budgets, and auto-sync to Excel.

> **Anyone can use this** — simple enough for everyone, powerful enough for proper tracking.

## ✨ Features

| Feature | Description |
|---------|-------------|
| 💰 **INR Currency** | All amounts in Indian Rupees (₹) |
| 📊 **Monthly Budget** | Set how much to spend this month, track daily |
| 📅 **Daily Tracking** | See today's spending and daily allowance |
| 📋 **Expense List** | Add, edit, delete expenses with one click |
| 🏷️ **Categories** | Quick-select chips: Food, Travel, Utilities, etc. |
| 🍩 **Category Chart** | See where your money goes |
| 📈 **Monthly Trend** | Bar chart of monthly spending |
| 📥 **CSV Export** | Download expenses as CSV |
| 📊 **Excel Auto-Sync** | Every change auto-saves to Excel (.xlsx) |
| 🔍 **Search & Filter** | Find expenses by text, category, date range |
| 💻 **CLI** | Command-line interface still works |

## 🚀 Quick Start

### 1. Install
```bash
pip install -r requirements.txt
```

### 2. Run
```bash
python app.py
```
Open **http://localhost:5000** in your browser.

### 3. Use
1. Click **"Set Budget"** → Enter your monthly limit (e.g., ₹30,000)
2. Click **"Add Expense"** → Pick category, enter amount
3. Watch your budget bar, daily allowance, and charts update automatically!

## 🖥️ CLI (Optional)
```bash
python main.py add 50.0 Food --desc "Lunch"
python main.py list-expenses
python main.py summary
python main.py delete <ID>
```

## 📁 Files
```
├── app.py              # Web server (Flask)
├── main.py             # CLI interface
├── models.py           # Data models
├── storage.py          # JSON + Excel storage
├── requirements.txt    # Dependencies
├── expenses.json       # Expense data
├── budget.json         # Monthly budgets
├── expenses_history.xlsx  # Auto-synced Excel
├── static/
│   ├── index.html      # Dashboard
│   ├── style.css       # Dark theme
│   └── app.js          # Frontend logic
```

## 🛠️ Tech Stack
- **Backend**: Python + Flask
- **Frontend**: HTML + CSS + JavaScript
- **Charts**: Chart.js
- **Excel**: openpyxl (auto-sync)
- **Data**: JSON file storage
