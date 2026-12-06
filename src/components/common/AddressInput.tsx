'use client';

import { useState, useEffect } from 'react';
import { DaumPostcodeEmbed } from 'react-daum-postcode';
import { Country, State, City } from 'country-state-city';
import type { ICountry, IState, ICity } from 'country-state-city';
// TASK-B-427 (Issue #1695): 주소 규칙 공용화 — 가입/내 정보 서버 검증과 같은 함수를 쓴다.
// (TASK-B-343 쉼표 차단 · TASK-B-305 영문 전용 정규식의 단일 출처)
import {
  sanitizeAddressComma,
  ADDRESS_ENGLISH_ONLY_REGEX as ENGLISH_ONLY_REGEX,
} from '@/lib/validation/address';

interface AddressInputProps {
  t: (key: string) => string;
  fieldErrors?: Record<string, string>;
  defaultValues?: {
    country_code?: string | null;
    state_province?: string | null;
    city?: string | null;
    address?: string | null;
    address_detail?: string | null;
    address_english?: string | null;
    address_detail_english?: string | null;
    zipcode?: string | null;
  };
  mode?: 'form-action' | 'rhf';
  prefix?: string;
  register?: any;
  readOnly?: boolean;
  setValue?: (name: any, value: any) => void;
  required?: boolean;
  requiredCountry?: boolean;
  requiredZipcode?: boolean;
  requiredCity?: boolean;
  requiredStateProvince?: boolean;
  englishDetailOnly?: boolean; // TASK-B-305: 화주/수하인 상세주소 영문 전용 검증
}

function rhf(p: string, n: string, r?: any) {
  return r ? r(`${p ? `${p}_` : ''}${n}`) : {};
}

export function AddressInput({
  t,
  fieldErrors = {},
  defaultValues = {},
  mode = 'form-action',
  prefix = '',
  register,
  readOnly = false,
  setValue,
  required = false,
  requiredCountry = false,
  requiredZipcode = false,
  requiredCity = false,
  requiredStateProvince = false,
  englishDetailOnly = false, // TASK-B-305
}: AddressInputProps) {
  const [countryCode, setCountryCode] = useState(defaultValues.country_code || 'KR');
  // TASK-B-340 (Issue #1256): 국가코드가 ''/null/undefined면 화면 표시(54행 `|| 'KR'`)와 동일하게
  //   KR로 간주한다. `=== 'KR'` 엄격 비교만 하면 ''일 때 한국 주소(roadAddress)가 비어 보인다.
  const normalizedDefaultCountryCode = defaultValues.country_code || 'KR';
  const [countries, setCountries] = useState<ICountry[]>([]);
  const [states, setStates] = useState<IState[]>([]);
  const [cities, setCities] = useState<ICity[]>([]);
  const [selectedState, setSelectedState] = useState(defaultValues.state_province || '');
  const [selectedCity, setSelectedCity] = useState(defaultValues.city || '');
  const [streetAddress, setStreetAddress] = useState(defaultValues.address || '');
  const [detailAddress, setDetailAddress] = useState(defaultValues.address_detail || '');
  const [postalCode, setPostalCode] = useState(defaultValues.zipcode || '');
  const [roadAddress, setRoadAddress] = useState(normalizedDefaultCountryCode === 'KR' ? (defaultValues.address || '') : '');
  const [addressEnglish, setAddressEnglish] = useState(defaultValues.address_english || '');
  const [addressDetailEnglish, setAddressDetailEnglish] = useState(defaultValues.address_detail_english || '');
  const [showPostcode, setShowPostcode] = useState(false);
  const [detailError, setDetailError] = useState<string>('');
  // TASK-B-429 (Issue #1702, 안 A): 해외 주소 칸의 영문만 허용 게이트 오류
  const [streetError, setStreetError] = useState<string>('');

  // TASK-B-305: 영문 전용 검증 정규식 (화주/수하인 상세주소) — TASK-B-343 입력 차단 포함
  // (단일 출처: @/lib/validation/address — TASK-B-427에서 공용화)

  useEffect(() => {
    setCountries(Country.getAllCountries());
  }, []);

  useEffect(() => {
    if (defaultValues.country_code) setCountryCode(defaultValues.country_code);
    if (defaultValues.state_province) setSelectedState(defaultValues.state_province);
    if (defaultValues.city) setSelectedCity(defaultValues.city);
    if (defaultValues.address !== undefined) {
      setStreetAddress(defaultValues.address || '');
      if (normalizedDefaultCountryCode === 'KR') setRoadAddress(defaultValues.address || '');
    }
    if (defaultValues.address_detail !== undefined) setDetailAddress(sanitizeAddressComma(defaultValues.address_detail || ''));
    if (defaultValues.zipcode !== undefined) setPostalCode(defaultValues.zipcode || '');
    if (defaultValues.address_english !== undefined) {
      setAddressEnglish(defaultValues.address_english || '');
    }
  }, [defaultValues.country_code, defaultValues.state_province, defaultValues.city, defaultValues.address, defaultValues.address_detail, defaultValues.zipcode, defaultValues.address_english]);

  // 국가 변경 시 state 목록 갱신 (리셋은 onChange에서 처리 — Issue #530)
  useEffect(() => {
    if (countryCode) {
      setStates(State.getStatesOfCountry(countryCode) ?? []);
      setCities([]);
    }
  }, [countryCode]);

  // 시/도 변경 시 city 목록 갱신 (리셋은 onChange에서 처리 — Issue #530)
  useEffect(() => {
    if (selectedState && countryCode) {
      setCities(City.getCitiesOfState(countryCode, selectedState) ?? []);
    }
  }, [selectedState, countryCode]);

  const a = (name: string) => (mode === 'rhf' ? rhf(prefix, name, register) : { name });

  return (
    <div className="border-t border-slate-100 pt-5">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">{t('form_address')}{required && <span className="text-rose-500"> *</span>}</p>

      <div className="mb-4">
        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_country')}{requiredCountry && <span className="text-rose-500"> *</span>}</label>
        <select
          value={countryCode}
          onChange={(e) => {
            const nextCountry = e.target.value;
            // TASK-B-429 (보완 2): 국가를 바꾸면 이전 국가에서 채워진 주소·영문 값이
            // 저장되지 않도록 정리한다. form-action(가입·내 정보·법인) 한정 —
            // 오더(rhf)의 국가 전환 동작은 바꾸지 않는다(판정 기준 4).
            if (nextCountry !== countryCode && mode === 'form-action') {
              setStreetAddress('');
              setDetailAddress('');
              setPostalCode('');
              setRoadAddress('');
              setAddressEnglish('');
              setAddressDetailEnglish('');
              setStreetError('');
              setDetailError('');
              if (setValue && prefix) {
                setValue(`${prefix}_address`, '');
                setValue(`${prefix}_address_detail`, '');
                setValue(`${prefix}_zipcode`, '');
                setValue(`${prefix}_address_english`, '');
                setValue(`${prefix}_address_detail_english`, '');
              }
            }
            setCountryCode(nextCountry);
            setSelectedState('');
            setSelectedCity('');
            if (setValue && prefix) {
              setValue(`${prefix}_country_code`, nextCountry);
              setValue(`${prefix}_state_province`, '');
              setValue(`${prefix}_city`, '');
            }
          }}
          disabled={readOnly}
          className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
        >
          {countries.map((c) => (
            <option key={c.isoCode} value={c.isoCode}>{c.name}</option>
          ))}
        </select>
        {mode === 'form-action'
          ? <input name="country_code" type="hidden" value={countryCode} />
          : <input type="hidden" {...rhf(prefix, 'country_code', register)} value={countryCode} />
        }
      </div>

      {countryCode === 'KR' ? (
        <div className="mb-4">
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_zipcode')}{requiredZipcode && <span className="text-rose-500"> *</span>}</label>
          <div className="flex gap-2">
            <input
              {...a('zipcode')}
              value={postalCode}
              readOnly
              placeholder={t('form_zipcode')}
              className="flex-1 h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:outline-none"
            />
            <button type="button" onClick={() => setShowPostcode(true)}
              disabled={readOnly}
              className="h-10 px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors shrink-0 disabled:opacity-50">
              {t('form_address_search')}
            </button>
          </div>
        </div>
      ) : null}

      {countryCode === 'KR' && (
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_state_province')}{requiredStateProvince && <span className="text-rose-500"> *</span>}</label>
            <select
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedCity('');
                if (setValue && prefix) {
                  setValue(`${prefix}_state_province`, e.target.value);
                  setValue(`${prefix}_city`, '');
                }
              }}
              disabled={readOnly || !countryCode}
              className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
            >
              <option value="">{t('form_state_province')}</option>
              {states.map((s) => (
                <option key={s.isoCode} value={s.isoCode}>{s.name}</option>
              ))}
            </select>
            <input type="hidden" {...(mode === 'rhf' ? rhf(prefix, 'state_province', register) : { name: 'state_province' })} value={selectedState} />
            {fieldErrors.state_province && <p className="text-xs text-red-500 mt-1">{fieldErrors.state_province}</p>}
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_city')}{requiredCity && <span className="text-rose-500"> *</span>}</label>
            <select
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                if (setValue && prefix) setValue(`${prefix}_city`, e.target.value);
              }}
              disabled={readOnly || !selectedState}
              className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 ${readOnly ? 'bg-slate-50' : ''}`}
            >
              <option value="">{t('form_city')}</option>
              {cities.map((c) => (
                <option key={`${c.name}-${c.stateCode}`} value={c.name}>{c.name}</option>
              ))}
            </select>
            <input type="hidden" {...(mode === 'rhf' ? rhf(prefix, 'city', register) : { name: 'city' })} value={selectedCity} />
            {fieldErrors.city && <p className="text-xs text-red-500 mt-1">{fieldErrors.city}</p>}
          </div>
        </div>
      )}

      {countryCode === 'KR' ? (
        <>
          <div className="mb-4">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_address')}</label>
            <input
              {...a('address')}
              value={roadAddress}
              readOnly
              placeholder={countryCode === 'KR' ? t('form_address_search') : ''}
              className="w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:outline-none"
            />
            {fieldErrors.address && <p className="text-xs text-red-500 mt-1">{fieldErrors.address}</p>}
          </div>
          <div className="mb-4">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">
              {t('form_address_detail')}
              {englishDetailOnly && <span className="text-slate-400 ml-1">(English only)</span>}
            </label>
            <input
              {...a('address_detail')}
              value={detailAddress}
              onChange={(e) => {
                const raw = e.target.value;
                const value = sanitizeAddressComma(raw);
                // TASK-B-305: 영문 전용 검증 (화주/수하인 상세주소)
                if (englishDetailOnly && value && !ENGLISH_ONLY_REGEX.test(value)) {
                  setDetailError('상세주소는 영문만 입력 가능합니다 (English only)');
                  return;
                }
                setDetailError('');
                setDetailAddress(value);
                if (setValue && prefix) {
                  setValue(`${prefix}_address_detail`, value);
                  // TASK-B-305: 영문 전용 입력 시 address_detail_english에도 동일 반영
                  if (englishDetailOnly && prefix === 'shipper') {
                    setValue('shipper_address_detail_english', value);
                  }
                }
              }}
              disabled={readOnly}
              placeholder={englishDetailOnly ? 'English only (e.g., Apt 101, Suite 200)' : ''}
              className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
            />
            {(fieldErrors.address_detail || detailError) && (
              <p className="text-xs text-red-500 mt-1">{detailError || fieldErrors.address_detail}</p>
            )}
          </div>
          {mode === 'form-action' && <input name="state_province" type="hidden" value={selectedState} />}
          {mode === 'form-action' && <input name="city" type="hidden" value={selectedCity} />}
          {mode === 'form-action' && <input name="address_english" type="hidden" value={addressEnglish} />}
          {mode === 'form-action' && <input name="address_detail_english" type="hidden" value={addressDetailEnglish} />}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_state_province')}{requiredStateProvince && <span className="text-rose-500"> *</span>}</label>
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedCity('');
                  if (setValue && prefix) {
                    setValue(`${prefix}_state_province`, e.target.value);
                    setValue(`${prefix}_city`, '');
                  }
                }}
                disabled={readOnly || !countryCode}
                className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
              >
                <option value="">{t('form_state_province')}</option>
                {states.map((s) => (
                  <option key={s.isoCode} value={s.isoCode}>{s.name}</option>
                ))}
              </select>
              <input type="hidden" {...(mode === 'rhf' ? rhf(prefix, 'state_province', register) : { name: 'state_province' })} value={selectedState} />
              {fieldErrors.state_province && <p className="text-xs text-red-500 mt-1">{fieldErrors.state_province}</p>}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_city')}{requiredCity && <span className="text-rose-500"> *</span>}</label>
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  if (setValue && prefix) setValue(`${prefix}_city`, e.target.value);
                }}
                disabled={readOnly || !selectedState}
                className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 ${readOnly ? 'bg-slate-50' : ''}`}
              >
                <option value="">{t('form_city')}</option>
                {cities.map((c) => (
                  <option key={`${c.name}-${c.stateCode}`} value={c.name}>{c.name}</option>
                ))}
              </select>
              <input type="hidden" {...(mode === 'rhf' ? rhf(prefix, 'city', register) : { name: 'city' })} value={selectedCity} />
              {fieldErrors.city && <p className="text-xs text-red-500 mt-1">{fieldErrors.city}</p>}
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_address')}</label>
            <input
              {...a('address')}
              value={streetAddress}
              onChange={(e) => {
                const value = sanitizeAddressComma(e.target.value);
                // TASK-B-429 (Issue #1702, 안 A 확정): 해외는 주소 칸에 영문으로 직접 입력 —
                // 영문만 허용하고 그 값을 영문 주소(address_english)로도 동일하게 반영한다.
                // 주소를 건드리지 않으면 저장된 영문 주소(defaultValues.address_english)는 유지된다(보완 1).
                // 영문 게이트는 form-action(가입·내 정보·법인 관리) 한정 — 오더(rhf)는
                // 이번 변경 전과 같은 입력을 허용한다(판정 기준 4, TASK-B-305 유지).
                if (mode === 'form-action' && value && !ENGLISH_ONLY_REGEX.test(value)) {
                  setStreetError(t('form_english_only'));
                  return;
                }
                setStreetError('');
                setStreetAddress(value);
                if (setValue && prefix) {
                  setValue(`${prefix}_address`, value);
                }
                if (mode === 'form-action') {
                  setAddressEnglish(value);
                }
              }}
              disabled={readOnly}
              placeholder={t('form_english_only_placeholder')}
              className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
            />
            {(fieldErrors.address || streetError) && (
              <p className="text-xs text-red-500 mt-1">{streetError || fieldErrors.address}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                {t('form_address_detail')}
                {englishDetailOnly && <span className="text-slate-400 ml-1">(English only)</span>}
              </label>
              <input
                {...a('address_detail')}
                value={detailAddress}
              onChange={(e) => {
                const raw = e.target.value;
                const value = sanitizeAddressComma(raw);
                // TASK-B-305: 영문 전용 검증 (화주/수하인 상세주소)
                if (englishDetailOnly && value && !ENGLISH_ONLY_REGEX.test(value)) {
                  setDetailError('상세주소는 영문만 입력 가능합니다 (English only)');
                  return;
                }
                // TASK-B-429 (보완 3): 해외 상세주소도 영문만 허용하고 영문 상세주소로 동일 반영 —
                // form-action 한정(오더 rhf는 englishDetailOnly 기존 규칙만 적용, 판정 기준 4).
                if (mode === 'form-action' && countryCode !== 'KR' && value && !ENGLISH_ONLY_REGEX.test(value)) {
                  setDetailError(t('form_english_only'));
                  return;
                }
                setDetailError('');
                setDetailAddress(value);
                if (mode === 'form-action' && countryCode !== 'KR') {
                  setAddressDetailEnglish(value);
                }
                if (setValue && prefix) {
                  setValue(`${prefix}_address_detail`, value);
                  // TASK-B-305: 영문 전용 입력 시 address_detail_english에도 동일 반영
                  if (englishDetailOnly && prefix === 'shipper') {
                    setValue('shipper_address_detail_english', value);
                  }
                }
              }}
                disabled={readOnly}
                placeholder={(englishDetailOnly || (mode === 'form-action' && countryCode !== 'KR')) ? t('form_english_only_placeholder') : ''}
                className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
              />
              {(fieldErrors.address_detail || detailError) && (
                <p className="text-xs text-red-500 mt-1">{detailError || fieldErrors.address_detail}</p>
              )}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{t('form_zipcode')}{requiredZipcode && <span className="text-rose-500"> *</span>}</label>
              <input
                {...a('zipcode')}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                disabled={readOnly}
                className={`w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${readOnly ? 'bg-slate-50' : ''}`}
              />
              {fieldErrors.zipcode && <p className="text-xs text-red-500 mt-1">{fieldErrors.zipcode}</p>}
            </div>
          </div>
          {mode === 'form-action' && <input name="address_english" type="hidden" value={addressEnglish} />}
          {mode === 'form-action' && <input name="address_detail_english" type="hidden" value={addressDetailEnglish} />}
        </>
      )}

      {showPostcode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setShowPostcode(false)}
        >
          <div
            className="bg-white rounded-2xl overflow-auto w-full max-w-md shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <DaumPostcodeEmbed
              onComplete={(data) => {
                const roadKorean = data.roadAddress || '';
                setRoadAddress(roadKorean);
                setPostalCode(data.zonecode);
                setShowPostcode(false);
                // TASK-B-343: 도로명 추출 순서 유지를 위해 다음우편번호 영문주소는 쉼표 치환하지 않음
                // (resolveRoadAddress가 첫 쉼표 토막 = 도로명으로 사용, city/state는 별도 필드)
                const englishAddr = (data as any).roadAddressEnglish || '';
                setAddressEnglish(englishAddr);
                const KR_SIDO_TO_ISOCODE: Record<string, string> = {
                  '서울': '11', '부산': '26', '대구': '27', '인천': '28', '광주': '29',
                  '대전': '30', '울산': '31', '세종': '50', '경기': '41', '강원': '42',
                  '충북': '43', '충남': '44', '전북': '45', '전남': '46', '경북': '47',
                  '경남': '48', '제주': '49',
                };
                const matchedIso = Object.entries(KR_SIDO_TO_ISOCODE).find(([key]) => (data as any).sido?.startsWith(key))?.[1] ?? '';
                // TASK-B-298 (Issue #1106, DEF-B-064): Kakao `sigunguEnglish`(영문)는 필수가 아니어서 일부 도로
                // (예: 대왕판교로)에서 비어있거나 불완전할 수 있음 → 신뢰할 수 있는 한글 `sigungu`를 1차 매칭 소스로 사용.
                // 구(區)가 설치된 전국 12개 일반시를 한글 시 이름 → 라이브러리 문자열로 매핑 (라이브러리 실데이터 대조 완료).
                // - '수원시'→'Suwon'처럼 라이브러리에 '-si' 접미사가 없는 예외 존재
                // - '천안시'/'전주시'/'포항시'/'창원시'는 라이브러리에 '-si' 없는 동명이인이 별개로 존재 → 반드시 '-si' 버전 선택
                const KR_GU_CITY_TO_LIBNAME: Record<string, string> = {
                  '수원시': 'Suwon',
                  '성남시': 'Seongnam-si',
                  '안양시': 'Anyang-si',
                  '부천시': 'Bucheon-si',
                  '안산시': 'Ansan-si',
                  '고양시': 'Goyang-si',
                  '용인시': 'Yongin-si',
                  '청주시': 'Cheongju-si',
                  '천안시': 'Cheonan-si',
                  '전주시': 'Jeonju-si',
                  '포항시': 'Pohang-si',
                  '창원시': 'Changwon-si',
                };
                const cityList = City.getCitiesOfState('KR', matchedIso) ?? [];
                const sigunguEn = (data as any).sigunguEnglish ?? '';
                const sigunguFirstToken = String((data as any).sigungu ?? '').split(' ')[0] || '';
                const mappedCityName = KR_GU_CITY_TO_LIBNAME[sigunguFirstToken];
                // TASK-B-297 (Issue #1104, DEF-B-063): 라이브러리에 없는 구 단위 값("Seongnam-si Bundang-gu")은
                // 가장 길게 prefix 일치하는 실제 라이브러리 옵션("Seongnam-si")으로 매칭한다.
                // "Gwangju" vs "Gwangju-si"가 둘 다 존재하므로 반드시 일치 길이 내림차순 정렬 후 최장 일치 선택
                // (단순 .find() 사용 시 "Gwangju-si OO-gu"가 더 짧고 부정확한 "Gwangju"에 매칭되는 오매칭 버그 발생).
                // TASK-B-298: 한글 매핑 우선 → 매핑에 없으면(서울 구 단위 등) 이 폴백 로직 그대로 유지.
                const matched = cityList
                  .filter((c) => sigunguEn.startsWith(c.name))
                  .sort((a, b) => b.name.length - a.name.length)[0];
                const matchedCity = mappedCityName ?? matched?.name ?? sigunguEn;
                setSelectedState(matchedIso);
                setSelectedCity(matchedCity);
                if (setValue && prefix) {
                  setValue(`${prefix}_address`, roadKorean);
                  setValue(`${prefix}_zipcode`, data.zonecode);
                  setValue(`${prefix}_address_detail`, '');
                  setValue(`${prefix}_address_english`, englishAddr);
                  setValue(`${prefix}_state_province`, matchedIso);
                  setValue(`${prefix}_city`, matchedCity);
                }
                setDetailAddress('');
              }}
              style={{ height: 460 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
