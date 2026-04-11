import os
import json
from pathlib import Path
from models import Expense
import storage

def test_add_and_delete():
    # Setup
    test_file = Path("test_expenses.json")
    if test_file.exists():
        test_file.unlink()
    
    # Override storage file
    original_storage = storage.STORAGE_FILE
    storage.STORAGE_FILE = test_file
    
    try:
        # Test Add
        e = Expense(amount=10.0, category="Test", description="Test Desc", date="2026-04-11")
        storage.add_expense(e)
        
        expenses = storage.load_expenses()
        assert len(expenses) == 1
        assert expenses[0].id == e.id
        assert expenses[0].amount == 10.0
        
        # Test Delete
        res = storage.delete_expense(e.id)
        assert res is True
        expenses = storage.load_expenses()
        assert len(expenses) == 0
        
        # Test Delete non-existent
        res = storage.delete_expense("none")
        assert res is False
        
    finally:
        # Cleanup
        if test_file.exists():
            test_file.unlink()
        storage.STORAGE_FILE = original_storage

if __name__ == "__main__":
    try:
        test_add_and_delete()
        print("Tests passed!")
    except Exception as ex:
        print(f"Tests failed: {ex}")
        exit(1)
