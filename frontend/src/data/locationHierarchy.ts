/**
 * TryLo Reverse Location Hierarchy Dataset
 *
 * Supports sequential bottom-up filtering:
 *   Pincode -> District -> City -> Country (+ optional Indian State/UT mapping)
 */

export interface LocationRecord {
  pincode: string;
  areaHint: string;
  district: string;
  city: string;
  state: string;
  country: string;
}

export const LOCATION_RECORDS: LocationRecord[] = [
  // Karnataka
  { pincode: '560001', areaHint: 'MG Road / Central', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '560034', areaHint: 'Koramangala', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '560038', areaHint: 'Indiranagar', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '560066', areaHint: 'Whitefield', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '560100', areaHint: 'Electronic City', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '560102', areaHint: 'HSR Layout', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  { pincode: '570001', areaHint: 'Mysuru Central', district: 'Mysuru', city: 'Mysuru', state: 'Karnataka', country: 'India' },
  { pincode: '575001', areaHint: 'Hampankatta', district: 'Dakshina Kannada', city: 'Mangaluru', state: 'Karnataka', country: 'India' },
  { pincode: '580001', areaHint: 'Hubballi', district: 'Dharwad', city: 'Hubballi-Dharwad', state: 'Karnataka', country: 'India' },

  // Maharashtra
  { pincode: '400001', areaHint: 'Fort / South Mumbai', district: 'Mumbai City', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  { pincode: '400051', areaHint: 'Bandra Kurla Complex', district: 'Mumbai Suburban', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  { pincode: '400076', areaHint: 'Powai', district: 'Mumbai Suburban', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  { pincode: '400601', areaHint: 'Thane West', district: 'Thane', city: 'Thane', state: 'Maharashtra', country: 'India' },
  { pincode: '400703', areaHint: 'Vashi', district: 'Thane', city: 'Navi Mumbai', state: 'Maharashtra', country: 'India' },
  { pincode: '411001', areaHint: 'Camp / Central', district: 'Pune', city: 'Pune', state: 'Maharashtra', country: 'India' },
  { pincode: '411014', areaHint: 'Viman Nagar', district: 'Pune', city: 'Pune', state: 'Maharashtra', country: 'India' },
  { pincode: '411057', areaHint: 'Hinjewadi IT Park', district: 'Pune', city: 'Pune', state: 'Maharashtra', country: 'India' },
  { pincode: '440001', areaHint: 'Sitabuldi', district: 'Nagpur', city: 'Nagpur', state: 'Maharashtra', country: 'India' },
  { pincode: '422001', areaHint: 'Nashik Central', district: 'Nashik', city: 'Nashik', state: 'Maharashtra', country: 'India' },

  // Delhi NCR (Delhi, Haryana, Uttar Pradesh)
  { pincode: '110001', areaHint: 'Connaught Place', district: 'New Delhi', city: 'New Delhi', state: 'Delhi', country: 'India' },
  { pincode: '110016', areaHint: 'Hauz Khas / IIT', district: 'South Delhi', city: 'New Delhi', state: 'Delhi', country: 'India' },
  { pincode: '110020', areaHint: 'Okhla Industrial', district: 'South East Delhi', city: 'New Delhi', state: 'Delhi', country: 'India' },
  { pincode: '110075', areaHint: 'Dwarka', district: 'South West Delhi', city: 'New Delhi', state: 'Delhi', country: 'India' },
  { pincode: '122001', areaHint: 'Civil Lines', district: 'Gurugram', city: 'Gurugram', state: 'Haryana', country: 'India' },
  { pincode: '122002', areaHint: 'DLF Cyber City', district: 'Gurugram', city: 'Gurugram', state: 'Haryana', country: 'India' },
  { pincode: '121001', areaHint: 'Faridabad NIT', district: 'Faridabad', city: 'Faridabad', state: 'Haryana', country: 'India' },
  { pincode: '201301', areaHint: 'Sector 18 / Noida', district: 'Gautam Buddha Nagar', city: 'Noida', state: 'Uttar Pradesh', country: 'India' },
  { pincode: '201309', areaHint: 'Sector 62 Tech Hub', district: 'Gautam Buddha Nagar', city: 'Noida', state: 'Uttar Pradesh', country: 'India' },
  { pincode: '201001', areaHint: 'Ghaziabad Central', district: 'Ghaziabad', city: 'Ghaziabad', state: 'Uttar Pradesh', country: 'India' },

  // Telangana & Andhra Pradesh
  { pincode: '500001', areaHint: 'Abids / Central', district: 'Hyderabad', city: 'Hyderabad', state: 'Telangana', country: 'India' },
  { pincode: '500032', areaHint: 'Gachibowli', district: 'Rangareddy', city: 'Hyderabad', state: 'Telangana', country: 'India' },
  { pincode: '500081', areaHint: 'HITEC City / Madhapur', district: 'Rangareddy', city: 'Hyderabad', state: 'Telangana', country: 'India' },
  { pincode: '506001', areaHint: 'Warangal', district: 'Warangal', city: 'Warangal', state: 'Telangana', country: 'India' },
  { pincode: '530001', areaHint: 'Visakhapatnam', district: 'Visakhapatnam', city: 'Visakhapatnam', state: 'Andhra Pradesh', country: 'India' },
  { pincode: '520001', areaHint: 'Vijayawada', district: 'NTR', city: 'Vijayawada', state: 'Andhra Pradesh', country: 'India' },

  // Tamil Nadu & Puducherry
  { pincode: '600001', areaHint: 'Parrys / Central', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  { pincode: '600036', areaHint: 'IIT Madras / Guindy', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  { pincode: '600113', areaHint: 'Taramani / OMR', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  { pincode: '641001', areaHint: 'Town Hall', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', country: 'India' },
  { pincode: '625001', areaHint: 'Madurai Central', district: 'Madurai', city: 'Madurai', state: 'Tamil Nadu', country: 'India' },
  { pincode: '605001', areaHint: 'White Town', district: 'Puducherry', city: 'Puducherry', state: 'Puducherry', country: 'India' },

  // Gujarat
  { pincode: '380001', areaHint: 'Lal Darwaja', district: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
  { pincode: '380015', areaHint: 'Satellite / SG Highway', district: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
  { pincode: '382010', areaHint: 'GIFT City / Gandhinagar', district: 'Gandhinagar', city: 'Gandhinagar', state: 'Gujarat', country: 'India' },
  { pincode: '395001', areaHint: 'Surat Central', district: 'Surat', city: 'Surat', state: 'Gujarat', country: 'India' },
  { pincode: '390001', areaHint: 'Vadodara Central', district: 'Vadodara', city: 'Vadodara', state: 'Gujarat', country: 'India' },

  // West Bengal
  { pincode: '700001', areaHint: 'BBD Bagh', district: 'Kolkata', city: 'Kolkata', state: 'West Bengal', country: 'India' },
  { pincode: '700091', areaHint: 'Salt Lake Sector V', district: 'North 24 Parganas', city: 'Kolkata', state: 'West Bengal', country: 'India' },
  { pincode: '734001', areaHint: 'Siliguri', district: 'Darjeeling', city: 'Siliguri', state: 'West Bengal', country: 'India' },

  // Rajasthan
  { pincode: '302001', areaHint: 'MI Road', district: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', country: 'India' },
  { pincode: '302019', areaHint: 'Vaishali Nagar / Malviya', district: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', country: 'India' },
  { pincode: '313001', areaHint: 'Udaipur', district: 'Udaipur', city: 'Udaipur', state: 'Rajasthan', country: 'India' },
  { pincode: '342001', areaHint: 'Jodhpur', district: 'Jodhpur', city: 'Jodhpur', state: 'Rajasthan', country: 'India' },

  // Kerala
  { pincode: '682001', areaHint: 'Fort Kochi', district: 'Ernakulam', city: 'Kochi', state: 'Kerala', country: 'India' },
  { pincode: '682030', areaHint: 'Kakkanad Infopark', district: 'Ernakulam', city: 'Kochi', state: 'Kerala', country: 'India' },
  { pincode: '695001', areaHint: 'Technopark / Central', district: 'Thiruvananthapuram', city: 'Thiruvananthapuram', state: 'Kerala', country: 'India' },
  { pincode: '673001', areaHint: 'Kozhikode', district: 'Kozhikode', city: 'Kozhikode', state: 'Kerala', country: 'India' },

  // Uttar Pradesh & Uttarakhand
  { pincode: '226001', areaHint: 'Hazratganj', district: 'Lucknow', city: 'Lucknow', state: 'Uttar Pradesh', country: 'India' },
  { pincode: '208001', areaHint: 'Kanpur Central', district: 'Kanpur Nagar', city: 'Kanpur', state: 'Uttar Pradesh', country: 'India' },
  { pincode: '221001', areaHint: 'Varanasi', district: 'Varanasi', city: 'Varanasi', state: 'Uttar Pradesh', country: 'India' },
  { pincode: '248001', areaHint: 'Rajpur Road', district: 'Dehradun', city: 'Dehradun', state: 'Uttarakhand', country: 'India' },

  // Madhya Pradesh & Chhattisgarh
  { pincode: '452001', areaHint: 'Vijay Nagar / Central', district: 'Indore', city: 'Indore', state: 'Madhya Pradesh', country: 'India' },
  { pincode: '462001', areaHint: 'Bhopal Central', district: 'Bhopal', city: 'Bhopal', state: 'Madhya Pradesh', country: 'India' },
  { pincode: '492001', areaHint: 'Raipur', district: 'Raipur', city: 'Raipur', state: 'Chhattisgarh', country: 'India' },

  // Punjab, Chandigarh, Himachal Pradesh, J&K, Ladakh
  { pincode: '160017', areaHint: 'Sector 17', district: 'Chandigarh', city: 'Chandigarh', state: 'Chandigarh', country: 'India' },
  { pincode: '160055', areaHint: 'Mohali IT City', district: 'SAS Nagar', city: 'Mohali', state: 'Punjab', country: 'India' },
  { pincode: '141001', areaHint: 'Ludhiana', district: 'Ludhiana', city: 'Ludhiana', state: 'Punjab', country: 'India' },
  { pincode: '143001', areaHint: 'Amritsar', district: 'Amritsar', city: 'Amritsar', state: 'Punjab', country: 'India' },
  { pincode: '171001', areaHint: 'The Mall', district: 'Shimla', city: 'Shimla', state: 'Himachal Pradesh', country: 'India' },
  { pincode: '190001', areaHint: 'Lal Chowk', district: 'Srinagar', city: 'Srinagar', state: 'Jammu and Kashmir', country: 'India' },
  { pincode: '180001', areaHint: 'Jammu Tawi', district: 'Jammu', city: 'Jammu', state: 'Jammu and Kashmir', country: 'India' },
  { pincode: '194101', areaHint: 'Leh Main', district: 'Leh', city: 'Leh', state: 'Ladakh', country: 'India' },

  // Odisha, Bihar, Jharkhand
  { pincode: '751001', areaHint: 'Bhubaneswar Central', district: 'Khordha', city: 'Bhubaneswar', state: 'Odisha', country: 'India' },
  { pincode: '800001', areaHint: 'Patna Junction', district: 'Patna', city: 'Patna', state: 'Bihar', country: 'India' },
  { pincode: '834001', areaHint: 'Ranchi Main', district: 'Ranchi', city: 'Ranchi', state: 'Jharkhand', country: 'India' },
  { pincode: '831001', areaHint: 'Bistupur', district: 'East Singhbhum', city: 'Jamshedpur', state: 'Jharkhand', country: 'India' },

  // Goa & Islands
  { pincode: '403001', areaHint: 'Panaji', district: 'North Goa', city: 'Panaji', state: 'Goa', country: 'India' },
  { pincode: '396210', areaHint: 'Daman', district: 'Daman', city: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu', country: 'India' },
  { pincode: '744101', areaHint: 'Port Blair', district: 'South Andaman', city: 'Sri Vijaya Puram', state: 'Andaman and Nicobar Islands', country: 'India' },
  { pincode: '682555', areaHint: 'Kavaratti', district: 'Lakshadweep', city: 'Kavaratti', state: 'Lakshadweep', country: 'India' },

  // North-East India
  { pincode: '781001', areaHint: 'Pan Bazaar', district: 'Kamrup Metropolitan', city: 'Guwahati', state: 'Assam', country: 'India' },
  { pincode: '793001', areaHint: 'Police Bazar', district: 'East Khasi Hills', city: 'Shillong', state: 'Meghalaya', country: 'India' },
  { pincode: '737101', areaHint: 'MG Marg', district: 'Gangtok', city: 'Gangtok', state: 'Sikkim', country: 'India' },
  { pincode: '799001', areaHint: 'Agartala', district: 'West Tripura', city: 'Agartala', state: 'Tripura', country: 'India' },
  { pincode: '795001', areaHint: 'Imphal', district: 'Imphal West', city: 'Imphal', state: 'Manipur', country: 'India' },
  { pincode: '796001', areaHint: 'Aizawl', district: 'Aizawl', city: 'Aizawl', state: 'Mizoram', country: 'India' },
  { pincode: '797001', areaHint: 'Kohima', district: 'Kohima', city: 'Kohima', state: 'Nagaland', country: 'India' },
  { pincode: '791111', areaHint: 'Itanagar', district: 'Papum Pare', city: 'Itanagar', state: 'Arunachal Pradesh', country: 'India' },

  // International Tech Hubs (for global founders)
  { pincode: '94105', areaHint: 'SoMa Tech Hub', district: 'San Francisco County', city: 'San Francisco', state: '', country: 'United States' },
  { pincode: '10001', areaHint: 'Midtown / Chelsea', district: 'New York County', city: 'New York', state: '', country: 'United States' },
  { pincode: 'EC1A 1BB', areaHint: 'Central London', district: 'City of London', city: 'London', state: '', country: 'United Kingdom' },
  { pincode: '018956', areaHint: 'Marina Bay', district: 'Central Region', city: 'Singapore', state: '', country: 'Singapore' },
  { pincode: '00000', areaHint: 'Internet City / DIFC', district: 'Dubai', city: 'Dubai', state: '', country: 'United Arab Emirates' },
];

export interface PincodeOption {
  pincode: string;
  label: string;
}

export function getPincodeOptions(): PincodeOption[] {
  const seen = new Set<string>();
  const options: PincodeOption[] = [];

  for (const rec of LOCATION_RECORDS) {
    if (seen.has(rec.pincode)) continue;
    seen.add(rec.pincode);
    const regionLabel = rec.state ? `${rec.city}, ${rec.state}` : `${rec.city}, ${rec.country}`;
    options.push({
      pincode: rec.pincode,
      label: `${rec.pincode} — ${rec.areaHint} (${regionLabel})`,
    });
  }

  return options.sort((a, b) => a.pincode.localeCompare(b.pincode, undefined, { numeric: true }));
}

export function getDistrictsByPincode(pincode: string): string[] {
  if (!pincode) return [];
  return Array.from(
    new Set(LOCATION_RECORDS.filter((r) => r.pincode === pincode).map((r) => r.district))
  );
}

export function getCitiesByPincodeAndDistrict(pincode: string, district: string): string[] {
  if (!pincode || !district) return [];
  return Array.from(
    new Set(
      LOCATION_RECORDS.filter((r) => r.pincode === pincode && r.district === district).map(
        (r) => r.city
      )
    )
  );
}

export function getCountriesByLocation(pincode: string, district: string, city: string): string[] {
  if (!pincode || !district || !city) return [];
  return Array.from(
    new Set(
      LOCATION_RECORDS.filter(
        (r) => r.pincode === pincode && r.district === district && r.city === city
      ).map((r) => r.country)
    )
  );
}

export function getStateByLocation(
  pincode: string,
  district: string,
  city: string,
  country: string
): string {
  const match = LOCATION_RECORDS.find(
    (r) =>
      r.pincode === pincode &&
      r.district === district &&
      r.city === city &&
      r.country === country
  );
  return match?.state || '';
}

export function findLocationByCityAndCountry(
  city?: string | null,
  country?: string | null
): LocationRecord | null {
  if (!city) return null;
  const normCity = city.trim().toLowerCase();
  const normCountry = (country || '').trim().toLowerCase();

  if (normCountry) {
    const exact = LOCATION_RECORDS.find(
      (r) => r.city.toLowerCase() === normCity && r.country.toLowerCase() === normCountry
    );
    if (exact) return exact;
  }

  return LOCATION_RECORDS.find((r) => r.city.toLowerCase() === normCity) || null;
}
