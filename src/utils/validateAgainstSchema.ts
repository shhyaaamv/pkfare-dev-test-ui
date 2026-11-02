import { SEARCH_RESPONSE_SCHEMA, type SchemaNode } from '../types/search';

export interface SchemaWarning {
  path: string; // JSON path, e.g. $.shoppingResultList[0].ticketList[1].fareBasis
  message: string;
}

const isMissing = (v: unknown) => v === undefined || v === null;

function walk(value: unknown, node: SchemaNode, path: string, out: SchemaWarning[]): void {
  if (node.array) {
    if (!Array.isArray(value)) return void out.push({ path, message: 'Expected an array' });
    value.forEach((item, i) => walk(item, { ...node, array: false }, `${path}[${i}]`, out));
    return;
  }
  if (typeof value !== 'object' || value === null) return void out.push({ path, message: 'Expected an object' });
  const obj = value as Record<string, unknown>;
  node.required.forEach((k) => {
    if (isMissing(obj[k])) out.push({ path: `${path}.${k}`, message: 'Required field is missing or null' });
  });
  Object.entries(node.children ?? {}).forEach(([k, child]) => {
    if (!isMissing(obj[k])) walk(obj[k], child, `${path}.${k}`, out);
  });
}

/** Walks a response against a required-field tree and returns warnings with JSON paths. */
export function validateAgainstSchema(response: unknown, schema: SchemaNode = SEARCH_RESPONSE_SCHEMA): SchemaWarning[] {
  const out: SchemaWarning[] = [];
  walk(response, schema, '$', out);
  return out;
}

/** Extra semantic checks from the Postman suite (reference integrity, msg length). */
export function validateSearchSemantics(rs: any): SchemaWarning[] {
  const out: SchemaWarning[] = [];
  if (typeof rs?.msg === 'string' && rs.msg.length >= 64) out.push({ path: '$.msg', message: 'msg must be shorter than 64 chars' });
  const flights = new Set<number>((rs?.flightList ?? []).map((f: any) => f.flightRefNum));
  (rs?.shoppingResultList ?? []).forEach((r: any, i: number) => {
    const seqs = new Set<number>((r.ticketList ?? []).map((t: any) => t.ticketSeq));
    (r.flightRefList ?? []).forEach((ref: any, j: number) => {
      if (!flights.has(ref.flightRefNum))
        out.push({ path: `$.shoppingResultList[${i}].flightRefList[${j}].flightRefNum`, message: `flightRefNum ${ref.flightRefNum} not in flightList` });
      if (!seqs.has(ref.ticketSeq))
        out.push({ path: `$.shoppingResultList[${i}].flightRefList[${j}].ticketSeq`, message: `ticketSeq ${ref.ticketSeq} not in ticketList` });
    });
    if (typeof r.data !== 'string' || r.data === '') out.push({ path: `$.shoppingResultList[${i}].data`, message: 'data must be a non-empty string' });
  });
  return out;
}
