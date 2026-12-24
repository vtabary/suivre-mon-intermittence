import { z } from 'zod';

export const employerNameMaxLength = 200;

/** Checks the key of a SIRET, which reveals most typing errors. */
function hasValidKey(siret: string): boolean {
  const digits = Array.from(siret, Number);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  // The establishments of La Poste have a rule of their own.
  if (siret.startsWith('356000000') && sum(digits) % 5 === 0) return true;
  // Luhn algorithm: every other digit is doubled, and the digits of the result are added.
  const doubled = digits.map((digit, index) => (index % 2 === 0 ? digit * 2 : digit));
  return sum(doubled.map((value) => (value > 9 ? value - 9 : value))) % 10 === 0;
}

/** Identifies an establishment. Spaces are ignored, since it is usually written in groups. */
export const siretSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ''))
  .pipe(
    z
      .string()
      .regex(/^\d{14}$/)
      .refine(hasValidKey),
  );

/** Body of `POST /api/employers` and of `PUT /api/employers/:id`. */
export const employerRequestSchema = z.object({
  name: z.string().trim().min(1).max(employerNameMaxLength),
  /** Unknown for some employers, such as private individuals. */
  siret: siretSchema.nullable(),
});
export type EmployerRequest = z.infer<typeof employerRequestSchema>;

export const employerSchema = z.object({
  id: z.string(),
  name: z.string(),
  siret: z.string().nullable(),
});
export type Employer = z.infer<typeof employerSchema>;

/** Response of `GET /api/employers`, by name. */
export const employersSchema = z.array(employerSchema);
