-- Budget levels for projects outside the capital: an aimag's budget and a
-- soum's. Adding enum values changes no existing row.
ALTER TYPE "BudgetLevel" ADD VALUE 'AIMAG';
ALTER TYPE "BudgetLevel" ADD VALUE 'SOUM';
