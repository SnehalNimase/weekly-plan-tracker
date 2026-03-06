import { CycleStatus } from '../enums/cycle-status.enum';

export interface Cycle {
  id: string;
  weekStartDate: string;
  status: CycleStatus;
  totalBudgetHours: number;
  activeMembers: number;
  categoryBudgets?: CategoryBudget[];
  createdAt: string;
}

export interface CategoryBudget {
  id: string;
  cycleId: string;
  categoryName: string;
  percentage: number;
  budgetHours: number;
}

export interface CycleSetupDto {
  categoryBudgets: { categoryName: string; percentage: number }[];
}

export interface StartCycleDto {
  weekStartDate: string;
}
