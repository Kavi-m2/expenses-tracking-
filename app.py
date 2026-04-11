"""
Flask Web Server for Expense Tracker
Serves the web frontend and provides REST API endpoints.
All amounts are in INR (₹).
"""

from flask import Flask, request, jsonify, send_from_directory, Response
from flask_cors import CORS
from datetime import datetime, date
from collections import defaultdict
import csv
import io
import storage
from models import Expense

app = Flask(__name__, static_folder="static")
CORS(app)


# ─── Serve Frontend ────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/static/<path:path>")
def serve_static(path):
    return send_from_directory("static", path)


# ─── API: Expenses ──────────────────────────────────────────────────────────────

@app.route("/api/expenses", methods=["GET"])
def get_expenses():
    """Get all expenses, with optional filtering."""
    expenses = storage.load_expenses()

    category = request.args.get("category")
    search = request.args.get("search")
    date_from = request.args.get("from")
    date_to = request.args.get("to")
    sort_by = request.args.get("sort", "date")
    order = request.args.get("order", "desc")

    if category:
        expenses = [e for e in expenses if e.category.lower() == category.lower()]
    if search:
        expenses = [e for e in expenses if search.lower() in (e.description or "").lower()
                     or search.lower() in e.category.lower()]
    if date_from:
        dt_from = datetime.strptime(date_from, "%Y-%m-%d").date()
        expenses = [e for e in expenses if e.date >= dt_from]
    if date_to:
        dt_to = datetime.strptime(date_to, "%Y-%m-%d").date()
        expenses = [e for e in expenses if e.date <= dt_to]

    reverse = order == "desc"
    if sort_by == "amount":
        expenses.sort(key=lambda e: e.amount, reverse=reverse)
    elif sort_by == "category":
        expenses.sort(key=lambda e: e.category.lower(), reverse=reverse)
    else:
        expenses.sort(key=lambda e: e.date, reverse=reverse)

    return jsonify([e.model_dump(mode="json") for e in expenses])


@app.route("/api/expenses", methods=["POST"])
def create_expense():
    """Create a new expense."""
    data = request.json
    try:
        expense = Expense(
            amount=float(data["amount"]),
            category=data["category"],
            description=data.get("description"),
            date=datetime.strptime(data.get("date", str(date.today())), "%Y-%m-%d").date()
        )
        storage.add_expense(expense)
        return jsonify(expense.model_dump(mode="json")), 201
    except (KeyError, ValueError) as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/expenses/<expense_id>", methods=["PUT"])
def update_expense(expense_id):
    """Update an existing expense."""
    data = request.json
    updates = {}
    if "amount" in data:
        updates["amount"] = float(data["amount"])
    if "category" in data:
        updates["category"] = data["category"]
    if "description" in data:
        updates["description"] = data["description"]
    if "date" in data:
        updates["date"] = datetime.strptime(data["date"], "%Y-%m-%d").date()

    if storage.update_expense(expense_id, **updates):
        return jsonify({"success": True})
    return jsonify({"error": "Expense not found"}), 404


@app.route("/api/expenses/<expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    """Delete an expense."""
    if storage.delete_expense(expense_id):
        return jsonify({"success": True})
    return jsonify({"error": "Expense not found"}), 404


# ─── API: Summary ───────────────────────────────────────────────────────────────

@app.route("/api/summary", methods=["GET"])
def get_summary():
    """Get spending summary with budget tracking."""
    expenses = storage.load_expenses()
    today = date.today()
    current_month = today.strftime("%Y-%m")

    # Overall total
    total = sum(e.amount for e in expenses)

    # This month
    month_expenses = [e for e in expenses if e.date.month == today.month and e.date.year == today.year]
    month_total = sum(e.amount for e in month_expenses)

    # Today's spending
    today_expenses = [e for e in expenses if e.date == today]
    today_total = sum(e.amount for e in today_expenses)

    # By category
    category_totals = defaultdict(float)
    for e in expenses:
        category_totals[e.category] += e.amount

    # Month by category
    month_category = defaultdict(float)
    for e in month_expenses:
        month_category[e.category] += e.amount

    # Daily spending this month
    daily_spending = defaultdict(float)
    for e in month_expenses:
        daily_spending[str(e.date)] += e.amount

    # Monthly trend
    monthly_trend = defaultdict(float)
    for e in expenses:
        key = e.date.strftime("%Y-%m")
        monthly_trend[key] += e.amount
    sorted_months = sorted(monthly_trend.items())

    # Top category
    top_category = max(category_totals, key=category_totals.get) if category_totals else "N/A"

    # Budget
    budget = storage.get_budget(current_month)
    budget_remaining = (budget - month_total) if budget else None
    days_in_month = 30  # approximate
    days_passed = today.day
    days_left = max(days_in_month - days_passed, 1)
    daily_allowance = budget_remaining / days_left if budget_remaining is not None else None

    return jsonify({
        "total": total,
        "month_total": month_total,
        "today_total": today_total,
        "expense_count": len(expenses),
        "top_category": top_category,
        "by_category": dict(category_totals),
        "month_by_category": dict(month_category),
        "daily_spending": dict(daily_spending),
        "monthly_trend": {k: v for k, v in sorted_months},
        "budget": budget,
        "budget_remaining": budget_remaining,
        "daily_allowance": daily_allowance,
        "days_left": days_left,
        "current_month": current_month,
    })


# ─── API: Budget ────────────────────────────────────────────────────────────────

@app.route("/api/budget", methods=["GET"])
def get_budget():
    """Get current month's budget."""
    current_month = date.today().strftime("%Y-%m")
    month = request.args.get("month", current_month)
    budget = storage.get_budget(month)
    return jsonify({"month": month, "amount": budget})


@app.route("/api/budget", methods=["POST"])
def set_budget():
    """Set monthly budget."""
    data = request.json
    month = data.get("month", date.today().strftime("%Y-%m"))
    amount = float(data["amount"])
    storage.set_budget(month, amount)
    return jsonify({"success": True, "month": month, "amount": amount})


# ─── API: Categories ────────────────────────────────────────────────────────────

@app.route("/api/categories", methods=["GET"])
def get_categories():
    """Get list of all unique categories."""
    expenses = storage.load_expenses()
    categories = sorted(set(e.category for e in expenses))
    return jsonify(categories)


# ─── API: Export ────────────────────────────────────────────────────────────────

@app.route("/api/export", methods=["GET"])
def export_csv():
    """Export expenses as CSV."""
    expenses = storage.load_expenses()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Date", "Category", "Amount (₹)", "Description"])
    for e in expenses:
        writer.writerow([e.id, str(e.date), e.category, f"{e.amount:.2f}", e.description or ""])
    csv_content = output.getvalue()
    return csv_content, 200, {
        "Content-Type": "text/csv",
        "Content-Disposition": "attachment; filename=expenses.csv"
    }


@app.route("/api/export/excel", methods=["GET"])
def export_excel():
    """Download the auto-synced Excel file."""
    from pathlib import Path
    excel_path = Path("expenses_history.xlsx")
    if not excel_path.exists():
        # Force a sync
        expenses = storage.load_expenses()
        storage.sync_to_excel(expenses)
    return send_from_directory(".", "expenses_history.xlsx",
                               as_attachment=True,
                               download_name="expenses_history.xlsx")


if __name__ == "__main__":
    app.run(debug=True, port=5000)
