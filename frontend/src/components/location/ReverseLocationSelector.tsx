import React, { useMemo, useState } from 'react';
import { ChevronDown, MapPin, RotateCcw } from 'lucide-react';
import {
  findLocationByCityAndCountry,
  getCitiesByPincodeAndDistrict,
  getCountriesByLocation,
  getDistrictsByPincode,
  getPincodeOptions,
  getStateByLocation,
} from '../../data/locationHierarchy';

export interface ReverseLocationValue {
  pincode: string;
  district: string;
  city: string;
  country: string;
  state: string;
}

interface ReverseLocationSelectorProps {
  initialCity?: string | null;
  initialCountry?: string | null;
  initialState?: string | null;
  onChange: (value: ReverseLocationValue) => void;
  idPrefix?: string;
  optional?: boolean;
  columnsClassName?: string;
}

/**
 * Sequential bottom-up location chooser (no free-text typing):
 *   1. Pincode -> 2. District -> 3. City -> 4. Country
 * Each dropdown filters the next step strictly based on prior selections.
 */
export const ReverseLocationSelector: React.FC<ReverseLocationSelectorProps> = ({
  initialCity,
  initialCountry,
  initialState,
  onChange,
  idPrefix = 'founder-loc',
  optional = true,
  columnsClassName = 'grid grid-cols-1 sm:grid-cols-2 gap-4',
}) => {
  const initialMatch = useMemo(
    () => findLocationByCityAndCountry(initialCity, initialCountry),
    [initialCity, initialCountry]
  );

  const [pincode, setPincode] = useState<string>(() => initialMatch?.pincode || '');
  const [district, setDistrict] = useState<string>(() => initialMatch?.district || '');
  const [city, setCity] = useState<string>(() => initialMatch?.city || '');
  const [country, setCountry] = useState<string>(() => initialMatch?.country || '');

  const hasLegacyUnmatched = Boolean(
    !pincode && (initialCity?.trim() || initialCountry?.trim())
  );

  const pincodeOptions = useMemo(() => getPincodeOptions(), []);
  const districtOptions = useMemo(() => getDistrictsByPincode(pincode), [pincode]);
  const cityOptions = useMemo(
    () => getCitiesByPincodeAndDistrict(pincode, district),
    [pincode, district]
  );
  const countryOptions = useMemo(
    () => getCountriesByLocation(pincode, district, city),
    [pincode, district, city]
  );

  const handlePincodeChange = (nextPincode: string) => {
    setPincode(nextPincode);
    setDistrict('');
    setCity('');
    setCountry('');
    onChange({
      pincode: nextPincode,
      district: '',
      city: '',
      country: '',
      state: '',
    });
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setCity('');
    setCountry('');
    onChange({
      pincode,
      district: nextDistrict,
      city: '',
      country: '',
      state: '',
    });
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setCountry('');
    onChange({
      pincode,
      district,
      city: nextCity,
      country: '',
      state: '',
    });
  };

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    const derivedState = getStateByLocation(pincode, district, city, nextCountry);
    onChange({
      pincode,
      district,
      city,
      country: nextCountry,
      state: derivedState || initialState || '',
    });
  };

  const handleClear = () => {
    setPincode('');
    setDistrict('');
    setCity('');
    setCountry('');
    onChange({
      pincode: '',
      district: '',
      city: '',
      country: '',
      state: '',
    });
  };

  const selectBaseClass =
    'w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl text-sm bg-white border border-[#DCE7E3] text-[#102A35] focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15 transition-all disabled:bg-[#F6F5ED] disabled:text-[#7E939B] disabled:cursor-not-allowed cursor-pointer';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#07545A]">
          <MapPin className="h-3.5 w-3.5 text-[#087C80]" />
          <span>Choose sequentially: Pincode &rarr; District &rarr; City &rarr; Country</span>
        </div>

        {(pincode || district || city || country) && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52656B] hover:text-[#087C80] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {hasLegacyUnmatched && (
        <div className="px-3.5 py-2 rounded-xl bg-[#F6F5ED] border border-[#DCE7E3] text-[11px] text-[#52656B]">
          Current saved location:{' '}
          <span className="font-semibold text-[#102A35]">
            {[initialCity, initialCountry].filter(Boolean).join(', ')}
          </span>
          . Choose a pincode below to update.
        </div>
      )}

      <div className={columnsClassName}>
        {/* 1. Pincode */}
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-pincode`} className="block text-xs font-semibold text-[#102A35]">
            1. Pincode {optional && <span className="text-[#52656B] font-normal">(Optional)</span>}
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-pincode`}
              value={pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
              className={selectBaseClass}
            >
              <option value="">Select Pincode</option>
              {pincodeOptions.map((opt) => (
                <option key={opt.pincode} value={opt.pincode}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52656B]" />
          </div>
        </div>

        {/* 2. District (filtered by Pincode) */}
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-district`} className="block text-xs font-semibold text-[#102A35]">
            2. District
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-district`}
              value={district}
              disabled={!pincode}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className={selectBaseClass}
            >
              <option value="">
                {pincode ? 'Select District' : 'Choose pincode first'}
              </option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52656B]" />
          </div>
        </div>

        {/* 3. City (filtered by Pincode + District) */}
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-city`} className="block text-xs font-semibold text-[#102A35]">
            3. City
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-city`}
              value={city}
              disabled={!district}
              onChange={(e) => handleCityChange(e.target.value)}
              className={selectBaseClass}
            >
              <option value="">
                {district ? 'Select City' : 'Choose district first'}
              </option>
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52656B]" />
          </div>
        </div>

        {/* 4. Country (filtered by Pincode + District + City) */}
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-country`} className="block text-xs font-semibold text-[#102A35]">
            4. Country
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-country`}
              value={country}
              disabled={!city}
              onChange={(e) => handleCountryChange(e.target.value)}
              className={selectBaseClass}
            >
              <option value="">
                {city ? 'Select Country' : 'Choose city first'}
              </option>
              {countryOptions.map((co) => (
                <option key={co} value={co}>
                  {co}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52656B]" />
          </div>
        </div>
      </div>
    </div>
  );
};
