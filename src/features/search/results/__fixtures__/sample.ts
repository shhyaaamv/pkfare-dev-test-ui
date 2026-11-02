import type { SearchRequest, SearchResponse, SearchFlight, SearchShoppingResult, SearchTicket } from '../../../../types/search';

export const fixtureRequest: SearchRequest = {
  adultNumber: 2, arrCity: 'DXB', cabinClass: 'Y', childNumber: 1, cutOffTime: 20, depCity: 'COK', fromDate: '20261120',
  infantNumber: 1, retDate: '20261127', tripType: '2', vendorCode: 'PKFARETESTCODE',
};
const f = (n: number, mc: string, no: number, dep: string, arr: string, dt: string, at: string, dur: number, extra: Partial<SearchFlight> = {}): SearchFlight =>
  ({ flightRefNum: n, marketingCarrier: mc, flightNumber: no, depAirport: dep, arrAirport: arr, depTime: dt, arrTime: at, codeShare: false, aircraftCode: '320', duration: dur, operatingCarrier: mc, ...extra });
export const fixtureFlights: SearchFlight[] = [
  f(1, 'EK', 531, 'COK', 'DXB', '202611202225', '202611210055', 245, { depTerminal: '3', arrTerminal: '3', aircraftCode: '77W' }),
  f(2, 'EK', 530, 'DXB', 'COK', '202611270245', '202611270755', 240),
  f(3, 'AI', 934, 'COK', 'BOM', '202611200600', '202611200805', 125, { codeShare: true, operatingCarrier: 'UK', operatingFlightNumber: 811 }),
  f(4, 'AI', 995, 'BOM', 'DXB', '202611201100', '202611201250', 200, { stops: [{ stopAirport: 'AUH' }] }),
  f(5, 'AI', 996, 'DXB', 'COK', '202611271400', '202611271850', 250),
];
const ticket = (seq: number, base: number, carrier: string): SearchTicket => ({
  ticketSeq: seq, validatingCarrier: carrier, productType: 'GDS', currency: 'USD', ticketIssueTime: 60, tag: '', fareBasis: 'LLX0IN',
  priceList: [{ passengerType: 0, fare: base, maxFare: base, tax: 120.5 }, { passengerType: 1, fare: base * 0.75, maxFare: base * 0.75, tax: 120.5 }, { passengerType: 2, fare: base * 0.1, maxFare: base * 0.1, tax: 20 }],
  freeBaggageList: [0, 1, 2].map((p) => ({ travelDirection: 1, flightSeq: 1, passengerType: p, baggagePiece: p === 2 ? 1 : 2, baggageWeight: p === 2 ? 10 : 30, carryOnPiece: 1, carryOnWeight: 7, carryOnSize: [55, 40, 20] })),
  refundInfoList: [{ passengerType: 0, refundType: 0, conditionList: [{ start: '-1', end: '-1', unit: 'h', refundable: true, refundFee: 100, currency: 'USD' }] }],
  changeInfoList: [{ passengerType: 0, changeType: 0, conditionList: [{ start: '0', end: '24', unit: 'h', changeable: false, changeFee: 0, currency: 'USD' }, { start: '24', end: '-1', unit: 'h', changeable: true, changeFee: 50, currency: 'USD' }] }],
  otherFareRules: [{ passengerType: 0, detail: ['Advance purchase 7 days', 'Min stay 3 days'] }],
});
const result = (refs: Array<[number, number, number, number]>, tickets: SearchTicket[]): SearchShoppingResult => ({
  flightRefList: refs.map(([flightRefNum, travelDirection, flightSeq, ticketSeq]) => ({ flightRefNum, travelDirection, flightSeq, ticketSeq, cabinClass: 'Y', rbd: 'L', seatCount: 9 })),
  data: btoa(JSON.stringify({ offerId: 'demo', note: 'fixture offer data' })), ticketList: tickets, tag: '', threshold: 0,
});
const many = Array.from({ length: 60 }, (_, i) => result([[1, 1, 1, 1], [2, 2, 1, 1]], [ticket(1, 300 + i * 7, 'EK')]));
export const fixtureResponse: SearchResponse = {
  status: 0, msg: 'success', flightList: fixtureFlights,
  shoppingResultList: [...many, result([[3, 1, 1, 1], [4, 1, 2, 1], [5, 2, 1, 1]], [ticket(1, 280, 'AI')]),
    { ...result([[999, 1, 1, 1]], []), flightRefList: [{ flightRefNum: 999, travelDirection: 1, flightSeq: 1, ticketSeq: 1, cabinClass: 'Y', rbd: 'L', seatCount: 1 }] }],
};
