
export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE'
}

export type Category = 
  | 'Bydlení' 
  | 'Potraviny' 
  | 'Doprava' 
  | 'Zábava' 
  | 'Zdraví' 
  | 'Nákupy' 
  | 'Příjem' 
  | 'Ostatní';

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  category: Category;
  type: TransactionType;
}

export interface RecurringExpense {
  id: string;
  name: string;
  amount: number;
  isPaid: boolean;
}

export interface MonthlySummary {
  income: number;
  expenses: number;
  balance: number;
  unpaidRecurringTotal: number;
  projectedBalance: number;
  topCategories: { category: string; amount: number }[];
}

export interface AIAdvice {
  summary: string;
  suggestions: string[];
  savingsPotential: string;
}
