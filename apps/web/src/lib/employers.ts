import { employerSchema, employersSchema, type EmployerRequest } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';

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

/** Writes a SIRET in groups, as on official documents: 732 829 320 00074. */
export const formatSiret = (siret: string) =>
  siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4');
