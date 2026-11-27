import type { CategoryKind } from "./types";

export interface DefaultCategory {
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
}

/** Categorías que se crean en el onboarding (editables después). */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Comida", kind: "expense", color: "#ef4444", icon: "utensils" },
  { name: "Transporte", kind: "expense", color: "#f97316", icon: "bus" },
  { name: "Vivienda", kind: "expense", color: "#a16207", icon: "house" },
  { name: "Servicios", kind: "expense", color: "#eab308", icon: "zap" },
  { name: "Salud", kind: "expense", color: "#ec4899", icon: "heart-pulse" },
  { name: "Educación", kind: "expense", color: "#6366f1", icon: "graduation-cap" },
  { name: "Familia", kind: "expense", color: "#14b8a6", icon: "users" },
  { name: "Entretenimiento", kind: "expense", color: "#8b5cf6", icon: "popcorn" },
  { name: "Compras", kind: "expense", color: "#0ea5e9", icon: "shopping-bag" },
  { name: "Suscripciones", kind: "expense", color: "#d946ef", icon: "repeat" },
  { name: "Deudas y cuotas", kind: "expense", color: "#64748b", icon: "credit-card" },
  { name: "Otros gastos", kind: "expense", color: "#78716c", icon: "tag" },
  { name: "Sueldo", kind: "income", color: "#16a34a", icon: "briefcase" },
  { name: "Gratificación", kind: "income", color: "#22c55e", icon: "gift" },
  { name: "Freelance", kind: "income", color: "#0d9488", icon: "laptop" },
  { name: "Ventas", kind: "income", color: "#2563eb", icon: "store" },
  { name: "Reembolsos", kind: "income", color: "#0891b2", icon: "undo-2" },
  { name: "Otros ingresos", kind: "income", color: "#4d7c0f", icon: "piggy-bank" },
];

export const CATEGORY_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#84cc16", "#16a34a", "#14b8a6",
  "#0ea5e9", "#2563eb", "#6366f1", "#8b5cf6", "#d946ef", "#ec4899",
  "#a16207", "#64748b", "#78716c", "#0f172a",
];
