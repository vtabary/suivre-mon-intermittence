import {
  employerSchema,
  employersSchema,
  type Contract,
  type Employer,
  type EmployerRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { simplify } from '@/lib/text';

export const employersPath = '/employeurs';
export const newEmployerPath = `${employersPath}/nouveau`;

export const employersQuery = queryOptions({
  queryKey: ['employers'],
  queryFn: ({ signal }) => sendAndRead(employersSchema, '/api/employers', { signal }),
});

const pathOf = (id: string) => `/api/employers/${encodeURIComponent(id)}`;

export const createEmployer = (body: EmployerRequest) =>
  sendAndRead(employerSchema, '/api/employers', { method: 'POST', body });

export const updateEmployer = (id: string, body: EmployerRequest) =>
  sendAndRead(employerSchema, pathOf(id), { method: 'PUT', body });

export const deleteEmployer = (id: string) => send(pathOf(id), { method: 'DELETE' });

/** Those with the most contracts come first. The others keep their order. */
export function sortByUse(employers: Employer[], contracts: Contract[]): Employer[] {
  const uses = Map.groupBy(contracts, ({ employerId }) => employerId);
  const countOf = ({ id }: Employer) => uses.get(id)?.length ?? 0;
  return employers.toSorted((a, b) => countOf(b) - countOf(a));
}

/** Looks for a text in the names, and in the SIRET numbers whatever their spaces. */
export function searchEmployers(employers: Employer[], text: string): Employer[] {
  const searched = simplify(text.trim());
  const digits = searched.replace(/\s/g, '');
  return employers.filter(
    ({ name, siret }) => simplify(name).includes(searched) || siret?.includes(digits),
  );
}

/** Receives the employer that is added from the page of a contract. */
export type EmployerAdded = (id: string) => void;

/** Writes a SIRET in groups, as on official documents: 732 829 320 00074. */
export const formatSiret = (siret: string) =>
  siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4');
