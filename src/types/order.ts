import type { SchemaNode } from './search';
import type { QteResponseRouting } from './pricing';

/** Generated from ORDER order_schema.yaml. Fields marked optional (?) are NOT required by the schema. */
export interface OrderContact {
  email: string;
  mobile: string;
  name: string;
}
export interface OrderPassenger {
  birthday: string; // YYYYMMDD
  docExpiredAt: string; // YYYYMMDD, "" when booking without a document
  docNumber: string; // up to 15 chars, "" when booking without a document
  docType: 'PP' | 'O' | string; // PP passport, O other
  gender: 'M' | 'F' | string;
  issueCountry: string; // 2-letter country code
  name: string; // LASTNAME/FIRSTNAME MIDDLENAME
  nationality: string; // 2-letter country code
  passengerType: number; // 0 adult, 1 child, 2 infant
}
export interface OrderSegment {
  aircraftCode?: string;
  arrAirport: string;
  arrTime: string; // YYYYMMDDHHMM
  cabinClass: string;
  codeShare: boolean;
  depAirport: string;
  depTime: string; // YYYYMMDDHHMM
  duration: string; // minutes, schema types it as string
  flightNumber: number;
  marketingCarrier: string;
  rbd: string;
  operatingCarrier?: string;
  operatingFlightNumber?: number;
  travelDirection: string; // schema says string: 1 outbound, 2 return
  stopAirport?: string;
  flightSeq: string; // order within the direction, from 1
}
export interface OrderRouting {
  data: string; // routing.data of the QTE response
  fromSegments: OrderSegment[];
  retSegments?: OrderSegment[];
  tag?: string;
}
export interface OrderRequest {
  contact: OrderContact;
  cutOffTime: number; // milliseconds
  modifyTktNumType: number; // 0 not allowed, 1 allowed
  orderNumber: number; // PKFARE order number
  passengers: OrderPassenger[];
  referenceId: string;
  routing: OrderRouting;
  sessionId: string;
  tripType: '1' | '2' | string;
  vendorCode: string;
  passengerBaggages?: unknown[]; // paid baggage: not booked by the adapter, raw JSON only
  passengerSeats?: unknown[]; // paid seats: not booked by the adapter, raw JSON only
}

export interface OrderResponse {
  status: number;
  msg: string;
  errorCode?: string | null;
  errorMsg?: string | null;
  sessionId?: string | null;
  maxSeats?: number | null;
  vendorOrderNumber?: string | null; // adapter: Owner|OrderID
  pnr?: string | null;
  routing?: QteResponseRouting | null; // same shape as the QTE routing
  extraInfo?: Record<string, unknown>;
  orderContact?: { name?: string; email?: string; mobile?: string | number };
  passengers?: OrderPassenger[]; // echo of the request passengers
  passengerSeats?: unknown[];
  passengerBaggages?: unknown[];
}

export const ORDER_STATUS_LABELS: Record<number, string> = {
  0: 'Success', 1: 'All seats sold', 2: 'Insufficient cabin seats', 3: 'Failed (other reason)', 4: 'Bad request', 5: 'Program exception',
  6: 'Price changed', 7: 'PNR is null', 8: 'Flight not matched', 9: 'Fare not found', 10: 'Airline/GDS timeout', 101: 'Duplicate booking',
  200: 'Airline/GDS exception', 211: 'Passenger info error', 212: 'Name format error', 213: 'Name length error', 214: 'Passenger count error',
  215: 'Operating/validating carrier error', 217: 'Baggage booking failed',
};

export const ORDER_STATUS_HINTS: Record<number, string> = {
  6: 'The order total differs from the QTE price. The order is NOT cancelled: PNR and vendorOrderNumber are still returned.',
  8: 'The segments do not match the QTE offer data (same segments, same order). The order is NOT cancelled.',
  9: 'routing.data has no priced fare: send the data from the QTE response, not the search one.',
  211: 'Passenger details are invalid (type, gender, birthday, document or infant association).',
  212: 'Names must be LASTNAME/FIRSTNAME using letters and spaces only.',
  214: 'Passengers per type must equal the counts the offer was priced for (adultNumber / childNumber / infantNumber of the QTE).',
  217: 'Paid baggage and seats are not booked by the adapter: remove passengerBaggages / passengerSeats.',
};

/** Required-field tree of a successful Order response (order_schema.yaml), used by validateAgainstSchema. */
const leaf = (required: string[], children?: Record<string, SchemaNode>): SchemaNode => ({ required, children });
const arr = (n: SchemaNode): SchemaNode => ({ ...n, array: true });
const SEGMENT = ['marketingCarrier', 'depAirport', 'depTime', 'arrAirport', 'arrTime', 'duration', 'rbd', 'flightNumber', 'codeShare', 'cabinClass', 'operatingCarrier', 'operatingFlightNumber', 'travelDirection'];
export const ORDER_RESPONSE_SCHEMA: SchemaNode = leaf(['status', 'msg', 'sessionId', 'maxSeats', 'vendorOrderNumber', 'pnr', 'routing', 'orderContact', 'passengers'], {
  routing: leaf(['data', 'fromSegments', 'priceList', 'validatingCarrier', 'fareBasis', 'freeBaggageList', 'refundInfoList', 'changeInfoList', 'currency', 'productType'], {
    fromSegments: arr(leaf(SEGMENT)),
    retSegments: arr(leaf(SEGMENT)),
    priceList: arr(leaf(['passengerType', 'fare', 'tax'])),
  }),
  orderContact: leaf(['name', 'email', 'mobile']),
});
