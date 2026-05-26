export interface ImportField {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date';
  required?: boolean;
  maxLength?: number;
  columnIndex: number;
}

export interface ImportSchema {
  entityType: string;
  fields: ImportField[];
  uniqueKey?: string;
  duplicateCheck?: (value: string | number) => Promise<boolean>;
}

export interface ImportRowResult {
  row: number;
  success: boolean;
  errors?: string[];
  data: Record<string, any>;
}

export interface ImportResult {
  total: number;
  successCount: number;
  failCount: number;
  results: ImportRowResult[];
}

export interface ExportColumn {
  key: string;
  label: string;
  width?: number;
}
