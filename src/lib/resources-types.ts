// Client-safe type definitions shared between server registry and client UI.
// Intentionally free of any server-only imports (db, etc).
export type FieldType =
  | "text"
  | "number"
  | "textarea"
  | "select"
  | "asyncSelect"
  | "email"
  | "tel";

export interface FieldConfig {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  help?: string;
  min?: number;
  step?: number;
  default?: string | number;
  asyncOptions?: { resource: string; valueKey: string; labelKey: string };
}

export interface ColumnConfig {
  key: string;
  header: string;
  className?: string;
  badgeColor?: boolean;
}
