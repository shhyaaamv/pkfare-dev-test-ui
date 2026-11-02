export interface Airport { code: string; city: string }
export const AIRPORTS: Airport[] = [
  ['COK','Kochi'],['DXB','Dubai'],['DEL','Delhi'],['BOM','Mumbai'],['BLR','Bengaluru'],['MAA','Chennai'],['HYD','Hyderabad'],['CCU','Kolkata'],
  ['LHR','London'],['JFK','New York'],['SIN','Singapore'],['BKK','Bangkok'],['KUL','Kuala Lumpur'],['HKG','Hong Kong'],['DOH','Doha'],['AUH','Abu Dhabi'],
  ['CDG','Paris'],['FRA','Frankfurt'],['AMS','Amsterdam'],['IST','Istanbul'],['SYD','Sydney'],['LAX','Los Angeles'],['PEK','Beijing'],['PVG','Shanghai'],['ISB','Islamabad'],
].map(([code, city]) => ({ code, city }));
