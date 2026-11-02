import type { SchemaNode, SearchChangeInfo, SearchFreeBaggage, SearchOtherFareRule, SearchRefundInfo } from './search';

/** Generated from QTE (Pricing) qte_schema.yaml. Fields marked optional (?) are NOT required by the schema. */
export interface QteSegment {
  marketingCarrier: string;
  flightSeq: string; // schema says string: order within the direction, starting at 1
  depAirport: string;
  depTime: string; // YYYYMMDDHHMM local
  arrAirport: string;
  arrTime: string; // YYYYMMDDHHMM local
  duration: number;
  rbd: string;
  flightNumber: number;
  codeShare: boolean | string; // schema says string, the PKFARE sample sends a boolean; both are accepted
  operatingCarrier: string;
  operatingFlightNumber: number;
  travelDirection: number; // 1 outbound, 2 return
  aircraftCode: string;
  cabinClass: string;
  stopAirport?: string; // stopover airports separated by /
}
export interface QteRouting {
  data: string; // plain string taken from the search offer
  fromSegments: QteSegment[];
  retSegments: QteSegment[]; // schema types the items as string (doc error); segment objects are sent
  tag: string;
}
export interface QteRequest {
  vendorCode: string;
  referenceId: string;
  cutOffTime: number; // milliseconds
  tripType: '1' | '2' | string; // 1 one-way, 2 round-trip
  adultNumber: number; // 1-9
  childNumber: number; // 0-9
  infantNumber: number; // 0-9
  routing: QteRouting;
}

/** Segment as returned by the adapter: codeShare is the string "true"/"false" and there is no flightSeq (order = array order). */
export interface QteResponseSegment extends Omit<QteSegment, 'flightSeq' | 'codeShare' | 'stopAirport'> {
  codeShare: boolean | string;
  flightSeq?: string;
  stopAirport?: string;
  depTerminal?: string;
  arrTerminal?: string;
}
/** QTE price rows have no maxFare (unlike search). */
export interface QtePrice { passengerType: number; fare: number; tax: number }
export interface QteResponseRouting {
  data?: string; // stage P token re-minted from the priced offer: differs from the search data
  fromSegments?: QteResponseSegment[];
  retSegments?: QteResponseSegment[];
  tag?: string;
  priceList?: QtePrice[];
  eligibility?: string;
  validatingCarrier?: string;
  fareBasis?: string; // one per segment, ";"-joined in itinerary order
  freeBaggageList?: SearchFreeBaggage[];
  refundInfoList?: SearchRefundInfo[];
  changeInfoList?: SearchChangeInfo[];
  currency?: string;
  productType?: string; // PUB | PRV
  otherFareRules?: SearchOtherFareRule[];
  note?: string;
  penalty?: string;
}
export interface QteResponse {
  status: number;
  msg: string; // < 64 chars
  errorCode?: string | null;
  errorMsg?: string | null;
  sessionId?: string;
  maxSeats?: number;
  routing?: QteResponseRouting;
}

export const QTE_STATUS_LABELS: Record<number, string> = {
  0: 'Success', 1: 'Insufficient remaining seats', 2: 'All seats sold', 3: 'Failed (other reason)', 4: 'Bad request',
  5: 'Program exception', 6: 'Inconsistent currency', 7: 'Upstream timeout', 111: 'Invalid date range',
  201: 'No fare returned', 202: 'Invalid fare returned',
};

/** Required-field tree of the QTE response (QTE_SCHEMA.yaml), used by validateAgainstSchema. errorCode/errorMsg are null on success, so they are not checked. */
const leaf = (required: string[], children?: Record<string, SchemaNode>): SchemaNode => ({ required, children });
const arr = (n: SchemaNode): SchemaNode => ({ ...n, array: true });
const SEGMENT = ['marketingCarrier', 'depAirport', 'depTime', 'arrAirport', 'arrTime', 'duration', 'rbd', 'flightNumber', 'codeShare', 'aircraftCode', 'cabinClass', 'operatingCarrier', 'operatingFlightNumber', 'travelDirection'];
export const QTE_RESPONSE_SCHEMA: SchemaNode = leaf(['status', 'msg', 'sessionId', 'maxSeats', 'routing'], {
  routing: leaf(['data', 'fromSegments', 'retSegments', 'priceList', 'eligibility', 'validatingCarrier', 'fareBasis', 'freeBaggageList', 'refundInfoList', 'changeInfoList', 'currency', 'productType'], {
    fromSegments: arr(leaf(SEGMENT)),
    retSegments: arr(leaf(SEGMENT)),
    priceList: arr(leaf(['passengerType', 'fare', 'tax'])),
    freeBaggageList: arr(leaf(['travelDirection', 'flightSeq', 'passengerType', 'baggagePiece', 'baggageWeight', 'carryOnPiece', 'carryOnWeight'])),
    refundInfoList: arr(leaf(['passengerType', 'refundType', 'conditionList'], { conditionList: arr(leaf(['start', 'end', 'unit', 'refundable', 'currency'])) })),
    changeInfoList: arr(leaf(['passengerType', 'changeType', 'conditionList'], { conditionList: arr(leaf(['start', 'end', 'unit', 'changeable', 'currency'])) })),
    otherFareRules: arr(leaf(['passengerType', 'detail'])),
  }),
});
