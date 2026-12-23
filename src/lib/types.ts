// Error Types
export interface AppError {
  readonly message: string;
  readonly code?: string;
  readonly timestamp: number;
}

// Storage Types
export type StorageValue<T> = T | ((prev: T) => T);
