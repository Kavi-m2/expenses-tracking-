import typer
from rich.console import Console
from rich.table import Table
from datetime import datetime, date
from typing import Optional
import storage
from models import Expense

app = typer.Typer(help="An intuitive Expense Tracking CLI.")
console = Console()

@app.command()
def add(
    amount: float = typer.Argument(..., help="Expense amount"),
    category: str = typer.Argument(..., help="Expense category (e.g., Food, Travel)"),
    description: Optional[str] = typer.Option(None, "--desc", "-d", help="Short description"),
    expense_date: str = typer.Option(
        None, "--date", help="Date in YYYY-MM-DD format (default: today)"
    ),
):
    """Add a new expense."""
    dt_date = (
        datetime.strptime(expense_date, "%Y-%m-%d").date()
        if expense_date
        else date.today()
    )
    new_expense = Expense(
        amount=amount,
        category=category,
        description=description,
        date=dt_date
    )
    storage.add_expense(new_expense)
    console.print(f"[green]Added expense:[/] {new_expense.id} - {amount} in {category}")

@app.command()
def list_expenses(
    category: Optional[str] = typer.Option(None, "--category", "-c", help="Filter by category")
):
    """List all expenses."""
    expenses = storage.load_expenses()
    if category:
        expenses = [e for e in expenses if e.category.lower() == category.lower()]

    if not expenses:
        console.print("[yellow]No expenses found.[/]")
        return

    table = Table(title="Expenses")
    table.add_column("ID", style="cyan", no_wrap=True)
    table.add_column("Date", style="magenta")
    table.add_column("Category", style="green")
    table.add_column("Amount", justify="right", style="bold")
    table.add_column("Description")

    for e in expenses:
        table.add_row(e.id, str(e.date), e.category, f"{e.amount:.2f}", e.description or "")

    console.print(table)

@app.command()
def delete(expense_id: str = typer.Argument(..., help="ID of the expense to delete")):
    """Delete an expense by its ID."""
    if storage.delete_expense(expense_id):
        console.print(f"[green]Deleted expense {expense_id}.[/]")
    else:
        console.print(f"[red]Expense {expense_id} not found.[/]")

@app.command()
def summary(category: Optional[str] = typer.Option(None, "--category", "-c", help="Summary for specific category")):
    """Show total summary of expenses."""
    expenses = storage.load_expenses()
    if category:
        expenses = [e for e in expenses if e.category.lower() == category.lower()]

    total = sum(e.amount for e in expenses)
    console.print(f"\n[bold]Total Expenses[/]: [green]${total:.2f}[/]")

    if not category:
        # Show breakdown by category
        from collections import defaultdict
        category_totals = defaultdict(float)
        for e in expenses:
            category_totals[e.category] += e.amount

        table = Table(title="Summary by Category")
        table.add_column("Category", style="green")
        table.add_column("Total", justify="right", style="bold")
        for cat, total in category_totals.items():
            table.add_row(cat, f"{total:.2f}")
        console.print(table)

if __name__ == "__main__":
    app()
