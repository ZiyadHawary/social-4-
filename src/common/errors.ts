import { z } from "zod";
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export function requireFound<T>(value: T): NonNullable<T> {
  if (value == null) throw new AppError(404, "Not found");
  return value;
}
