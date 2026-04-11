"""
Storage layer — JSON + Excel auto-sync.
Every save also writes to expenses_history.xlsx automatically.
"""

import json
import os
from pathlib import Path
from typing import List, Optional
from datetime import date
from models import Expense, Budget

STORAGE_FILE = Path("expenses.json")
BUDGET_FILE = Path("budget.json")
EXCEL_FILE = Path("expenses_history.xlsx")


# ─── Excel Sync ─────────────────────────────────────────────────────────────

def sync_to_excel(expenses: List[Expense]):
    """Write all expenses to Excel file automatically."""
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

        wb = Workbook()
        ws = wb.active
        ws.title = "Expenses"

        # Header styling
        header_font = Font(name="Calibri", bold=True, size=12, color="FFFFFF")
        header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
        header_align = Alignment(horizontal="center", vertical="center")
        thin_border = Border(
            left=Side(style="thin"),
            right=Side(style="thin"),
            top=Side(style="thin"),
            bottom=Side(style="thin"),
        )

        headers = ["ID", "Date", "Category", "Amount (₹)", "Description"]
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = header_align
            cell.border = thin_border

        # Data rows
        data_font = Font(name="Calibri", size=11)
        for row_idx, e in enumerate(expenses, 2):
            ws.cell(row=row_idx, column=1, value=e.id).font = data_font
            ws.cell(row=row_idx, column=2, value=str(e.date)).font = data_font
            ws.cell(row=row_idx, column=3, value=e.category).font = data_font
            amount_cell = ws.cell(row=row_idx, column=4, value=e.amount)
            amount_cell.font = data_font
            amount_cell.number_format = '₹#,##0.00'
            ws.cell(row=row_idx, column=5, value=e.description or "").font = data_font

            for col in range(1, 6):
                ws.cell(row=row_idx, column=col).border = thin_border

        # Column widths
        ws.column_dimensions['A'].width = 12
        ws.column_dimensions['B'].width = 14
        ws.column_dimensions['C'].width = 18
        ws.column_dimensions['D'].width = 16
        ws.column_dimensions['E'].width = 30

        # Summary sheet
        ws2 = wb.create_sheet("Summary")
        ws2.cell(row=1, column=1, value="Total Expenses").font = Font(bold=True, size=12)
        ws2.cell(row=1, column=2, value=sum(e.amount for e in expenses)).number_format = '₹#,##0.00'

        # Category breakdown
        ws2.cell(row=3, column=1, value="Category").font = header_font
        ws2.cell(row=3, column=1).fill = header_fill
        ws2.cell(row=3, column=2, value="Total (₹)").font = header_font
        ws2.cell(row=3, column=2).fill = header_fill

        from collections import defaultdict
        cat_totals = defaultdict(float)
        for e in expenses:
            cat_totals[e.category] += e.amount
        for i, (cat, total) in enumerate(sorted(cat_totals.items()), 4):
            ws2.cell(row=i, column=1, value=cat)
            ws2.cell(row=i, column=2, value=total).number_format = '₹#,##0.00'

        ws2.column_dimensions['A'].width = 20
        ws2.column_dimensions['B'].width = 18

        wb.save(str(EXCEL_FILE))
    except Exception as ex:
        print(f"[Excel Sync Warning] {ex}")


# ─── Expense CRUD ───────────────────────────────────────────────────────────

def load_expenses() -> List[Expense]:
    if not STORAGE_FILE.exists():
        return []
    try:
        with open(STORAGE_FILE, "r") as f:
            data = json.load(f)
            return [Expense(**item) for item in data]
    except (json.JSONDecodeError, ValueError):
        return []


def save_expenses(expenses: List[Expense]):
    with open(STORAGE_FILE, "w") as f:
        json.dump([e.model_dump(mode='json') for e in expenses], f, indent=4)
    # Auto-sync to Excel
    sync_to_excel(expenses)


def add_expense(expense: Expense):
    expenses = load_expenses()
    expenses.append(expense)
    save_expenses(expenses)


def delete_expense(expense_id: str) -> bool:
    expenses = load_expenses()
    initial_count = len(expenses)
    expenses = [e for e in expenses if e.id != expense_id]
    if len(expenses) < initial_count:
        save_expenses(expenses)
        return True
    return False


def get_expense_by_id(expense_id: str):
    expenses = load_expenses()
    for e in expenses:
        if e.id == expense_id:
            return e
    return None


def update_expense(expense_id: str, **kwargs) -> bool:
    expenses = load_expenses()
    for i, e in enumerate(expenses):
        if e.id == expense_id:
            data = e.model_dump()
            data.update(kwargs)
            expenses[i] = Expense(**data)
            save_expenses(expenses)
            return True
    return False


# ─── Budget CRUD ────────────────────────────────────────────────────────────

def load_budgets() -> dict:
    """Load all budget data. Returns dict like {"2026-04": 30000}."""
    if not BUDGET_FILE.exists():
        return {}
    try:
        with open(BUDGET_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, ValueError):
        return {}


def save_budgets(budgets: dict):
    with open(BUDGET_FILE, "w") as f:
        json.dump(budgets, f, indent=4)


def set_budget(month: str, amount: float):
    """Set monthly budget. month format: 'YYYY-MM'."""
    budgets = load_budgets()
    budgets[month] = amount
    save_budgets(budgets)


def get_budget(month: str) -> Optional[float]:
    """Get budget for a specific month."""
    budgets = load_budgets()
    return budgets.get(month)
