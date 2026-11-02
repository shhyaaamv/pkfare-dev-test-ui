/** Generated from pkfare-api-schema SEARCH_SCHEMA.yaml. Fields marked optional (?) are NOT required by the schema. */
export interface SearchRequest {
  adultNumber: number;
  arrCity: string;
  cabinClass: string; // F | C | S | Y
  childNumber: number;
  cutOffTime: number;
  depCity: string;
  fromDate: string; // YYYYMMDD
  infantNumber: number;
  retDate: string; // YYYYMMDD ('' for one way)
  returnTagPrice?: 'Y' | 'N' | string;
  tag?: string;
  tripType: '1' | '2' | string; // 1 one-way, 2 round-trip
  vendorCode: string;
}

export interface SearchFlightReference {
  flightRefNum: number;
  travelDirection: number; // 1 outbound, 2 return
  flightSeq: number;
  ticketSeq: number;
  cabinClass: string;
  rbd: string;
  seatCount: number;
}
export interface SearchPrice {
  passengerType: number;
  fare: number;
  maxFare: number;
  tax: number;
  minPrice?: number;
}
export interface SearchFreeBaggage {
  travelDirection: number;
  flightSeq: number;
  passengerType: number;
  baggagePiece: number;
  baggageWeight: number;
  carryOnPiece: number;
  carryOnWeight: number;
  carryOnSize?: number[];
}
export interface SearchRefundCondition {
  start: string; end: string; unit: string; refundable: boolean; refundFee: number; currency: string;
}
export interface SearchRefundInfo { passengerType: number; refundType: number; conditionList: SearchRefundCondition[] }
export interface SearchChangeCondition {
  start: string; end: string; unit: string; changeable: boolean; changeFee: number; currency: string;
}
export interface SearchChangeInfo { passengerType: number; changeType: number; conditionList: SearchChangeCondition[] }
export interface SearchOtherFareRule { passengerType: number; detail: string[] }

export interface SearchTicket {
  ticketSeq: number;
  priceList: SearchPrice[];
  validatingCarrier: string;
  productType: string;
  freeBaggageList: SearchFreeBaggage[];
  refundInfoList: SearchRefundInfo[];
  changeInfoList: SearchChangeInfo[];
  currency: string;
  ticketIssueTime: number;
  tag: string;
  otherFareRules: SearchOtherFareRule[];
  fareBasis: string;
}
export interface SearchShoppingResult {
  flightRefList: SearchFlightReference[];
  data: string; // plain string, consumed by QTE
  ticketList: SearchTicket[];
  tag: string;
  threshold: number;
}
export interface SearchStop { stopAirport?: string }
export interface SearchFlight {
  flightRefNum: number;
  marketingCarrier: string;
  flightNumber: number;
  depAirport: string;
  arrAirport: string;
  depTime: string;
  arrTime: string;
  codeShare: boolean;
  aircraftCode: string;
  duration: number;
  operatingCarrier: string;
  arrTerminal?: string;
  depTerminal?: string;
  operatingFlightNumber?: number;
  stops?: SearchStop[];
}
export interface SearchResponse {
  status: number; // 0 ok, 3 auth/other, 4 bad request, 5 internal
  msg: string; // < 64 chars
  shoppingResultList: SearchShoppingResult[];
  flightList: SearchFlight[];
}

export const PASSENGER_TYPES: Record<number, string> = { 0: 'ADT', 1: 'CHD', 2: 'INF' };
export const STATUS_LABELS: Record<number, string> = { 0: 'Success', 3: 'Auth / other failure', 4: 'Bad request', 5: 'Internal error' };

/** Required-field tree used by validateAgainstSchema. '[]' = array of, '*' = required leaf. */
export type SchemaNode = { required: string[]; children?: Record<string, SchemaNode>; array?: boolean };
const leaf = (required: string[], children?: Record<string, SchemaNode>): SchemaNode => ({ required, children });
const arr = (n: SchemaNode): SchemaNode => ({ ...n, array: true });

export const SEARCH_RESPONSE_SCHEMA: SchemaNode = leaf(['status', 'msg', 'shoppingResultList', 'flightList'], {
  shoppingResultList: arr(leaf(['flightRefList', 'data', 'ticketList', 'tag', 'threshold'], {
    flightRefList: arr(leaf(['flightRefNum', 'travelDirection', 'flightSeq', 'ticketSeq', 'cabinClass', 'rbd', 'seatCount'])),
    ticketList: arr(leaf(['ticketSeq', 'priceList', 'validatingCarrier', 'productType', 'freeBaggageList', 'refundInfoList',
      'changeInfoList', 'currency', 'ticketIssueTime', 'tag', 'otherFareRules', 'fareBasis'], {
      priceList: arr(leaf(['passengerType', 'fare', 'maxFare', 'tax'])),
      freeBaggageList: arr(leaf(['travelDirection', 'flightSeq', 'passengerType', 'baggagePiece', 'baggageWeight', 'carryOnPiece', 'carryOnWeight'])),
      refundInfoList: arr(leaf(['passengerType', 'refundType', 'conditionList'], {
        conditionList: arr(leaf(['start', 'end', 'unit', 'refundable', 'refundFee', 'currency'])),
      })),
      changeInfoList: arr(leaf(['passengerType', 'changeType', 'conditionList'], {
        conditionList: arr(leaf(['start', 'end', 'unit', 'changeable', 'changeFee', 'currency'])),
      })),
      otherFareRules: arr(leaf(['passengerType', 'detail'])),
    })),
  })),
  flightList: arr(leaf(['flightRefNum', 'marketingCarrier', 'flightNumber', 'depAirport', 'arrAirport', 'depTime', 'arrTime',
    'codeShare', 'aircraftCode', 'duration', 'operatingCarrier'])),
});
