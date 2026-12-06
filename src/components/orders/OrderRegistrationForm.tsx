"use client";
import { logger } from '@/lib/logger';

import React, { useMemo, useEffect, useCallback, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm, useFieldArray, Control, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast, Toaster } from 'sonner';
import { buildAddressBookPayload } from '@/lib/orders/build-address-book-payload';
import { 
  Package, Plus, Trash2, Save, 
  ChevronRight, AlertCircle, CheckCircle2, Box, Layers, Plane, Ship, Zap, Truck, PackageCheck, Lock
} from 'lucide-react';
import { ZenCard, ZenButton, ZenInput, ZenBadge } from '@/components/ui/ZenUI';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { createOrder } from '@/app/actions/orders';
import { updateOrder } from '@/app/actions/operations/orders';
import { createAddressBookEntry } from '@/app/actions/operations/address-book';
import { getCurrentUserAffiliation } from '@/app/actions/master';
import { UpsFreightEstimateSection } from './UpsFreightEstimateSection';
import { UpsFreightEstimate } from '@/app/actions/ups/freight';
import { UpsServiceSelector } from './UpsServiceSelector';
import { USER_ROLES } from '@/lib/auth/rbac';
import { orderRegistrationSchema, OrderRegistrationInput } from '@/lib/validation/order';
import { HS_CODE_MAX, ITEM_NAME_MAX, SHIPPER_COMPANY_MAX, stripNonDigits } from '@/lib/validation/shxk-limits';
import { resolveShipperAddressDefaults } from '@/lib/orders/edit-defaults';
import { COUNTRY_ORIGIN_CODES, defaultOriginForLocale, formatCountryOrigin } from '@/lib/orders/country-origin';
import type { OrderEditScope } from '@/lib/logistics/status-machine';
import { estimateFreightCost, TransportMode } from '@/utils/logistics/freight-calculator';
import { getAvailableServiceRates, getUsdKrwRate, getBaseCurrency, AvailableServiceRates } from '@/app/actions/operations/service-rates';
import { createOrderServices } from '@/app/actions/operations/order-services';
import AddressBookSelector from '@/components/address-book/AddressBookSelector';
import { AddressInput } from '@/components/common/AddressInput';
import ItemsTotalSummary from './ItemsTotalSummary';
import { PACKING_UNIT_OPTIONS, DEFAULT_PACKING_UNIT } from '@/lib/orders/packing-units';
import { ITEM_CURRENCIES, isItemCurrency } from '@/lib/orders/item-currency';

interface OrderRegistrationFormProps {
  shippers: any[];
  ports: any[];
  onSuccess?: () => void;
  orderId?: string;
  defaultValues?: Partial<OrderRegistrationInput>;
  editScope?: OrderEditScope;
  measuredPackageIds?: string[];
}

type Affiliation = {
  userId: string;
  userName: string;
  userEmail: string;
  role: string | null;
  orgId: string | null;
  orgName: string | null;
  orgAddress: string | null;
  orgBizNo: string | null;
  orgCountryCode: string | null;
  orgStateProvince: string | null;
  orgCity: string | null;
  orgAddressStreet: string | null;
  orgAddressDetail: string | null;
  orgZipcode: string | null;
  // TASK-B-427 (Issue #1695, 판정 4): 주소 자동채움용 — 개인 프로필 주소와 조직 영문 주소
  orgAddressEnglish: string | null;
  orgAddressDetailEnglish: string | null;
  personalAddress: Record<string, string | null> | null;
  isIndividual: boolean;
  dummyIndividualId: string;
} | null;

/**
 * 📦 패킹 단위 내부의 아이템 리스트 관리 컴포넌트 (Nested Field Array)
 */
const NestedItems: React.FC<{
  nestIndex: number;
  control: any;
  register: any;
  errors: any;
  t: any;
  isUps?: boolean;
  hsLookupLoadingMap?: Record<string, boolean>;
  hsLookupResultMap?: Record<string, { hs_code: string; confidence: 'high' | 'medium' | 'low' } | null>;
  onItemNameBlur?: (k: number) => void;
  onAcceptHsLookup?: (k: number) => void;
  // TASK-B-421 후속: 화면 언어별 원산지 기본값과 선택지(빈 값 없음, alpha-2)
  defaultCountryOrigin: string;
  countryOriginOptions: { value: string; label: string }[];
}> = ({ nestIndex, control, register, errors, t, isUps = false, hsLookupLoadingMap = {}, hsLookupResultMap = {}, onItemNameBlur, onAcceptHsLookup, defaultCountryOrigin, countryOriginOptions }) => {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `packages.${nestIndex}.items` as any
  });
  // TASK-B-416 (Issue #1652): 기존 오더의 허용 밖 화폐(예: KRW·JPY)를 USD로 덮어쓰지 않고
  // 그대로 보여주기 위해 현재 입력값을 구독한다(전송은 검증에서 차단).
  const watchedItems = useWatch({ control, name: `packages.${nestIndex}.items` as any }) as
    | { currency?: string | null }[]
    | undefined;

  return (
    <div className="space-y-2 mt-3 ml-4 border-l-2 border-slate-100 pl-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter flex items-center gap-1">
          <Layers size={12} /> {t('section_items')} ({fields.length})
        </span>
        <button 
          type="button" 
          onClick={() => append({ item_name: '', quantity: 1, unit_price: 0, currency: 'USD', item_packing_unit: DEFAULT_PACKING_UNIT, country_origin: defaultCountryOrigin })}
          className="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded-md hover:bg-blue-100 transition-colors flex items-center gap-1"
        >
          <Plus size={10} /> {t('add_item')}
        </button>
      </div>

      <div className="space-y-2">
        {fields.map((item, k) => (
          <div key={item.id} className="bg-slate-50/50 p-2 rounded-xl border border-dashed border-slate-200 group">
            {/* REQ-07/J: Row 1 — 품명 / HSCode / Qty */}
            <div className="grid grid-cols-12 gap-2 items-start mb-2">
              <div className="col-span-4">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">{t('item_name')} <span className="text-rose-500">*</span></label>
                <ZenInput 
                  placeholder={t('item_name')}
                  maxLength={isUps ? ITEM_NAME_MAX : undefined}
                  {...register(`packages.${nestIndex}.items.${k}.item_name`)}
                  onBlur={(e) => {
                    register(`packages.${nestIndex}.items.${k}.item_name`).onBlur?.(e);
                    onItemNameBlur?.(k);
                  }}
                  className="bg-white py-2 text-xs"
                />
                {errors?.packages?.[nestIndex]?.items?.[k]?.item_name && (
                  <p className="text-[9px] text-rose-500 mt-1">{errors.packages[nestIndex].items[k].item_name?.message}</p>
                )}
              </div>
              <div className="col-span-4">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">HS Code{isUps && <span className="text-rose-500"> *</span>}</label>
                <div className="relative">
                  <ZenInput 
                    placeholder="HS Code"
                    {...register(`packages.${nestIndex}.items.${k}.hs_code`)}
                    className="bg-white py-2 text-xs"
                  />
                  {hsLookupLoadingMap[`${nestIndex}-${k}`] && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-blue-400 animate-pulse">
                      AI 추출 중...
                    </span>
                  )}
                </div>
                {errors?.packages?.[nestIndex]?.items?.[k]?.hs_code && (
                  <p className="text-[9px] text-rose-500 mt-1">{errors.packages[nestIndex].items[k].hs_code?.message}</p>
                )}
                {hsLookupResultMap[`${nestIndex}-${k}`] && !hsLookupLoadingMap[`${nestIndex}-${k}`] && (
                  <div className="mt-1 flex items-center gap-1">
                    <span className={`text-[9px] font-bold px-1 rounded ${
                      hsLookupResultMap[`${nestIndex}-${k}`]!.confidence === 'high'
                        ? 'text-emerald-600 bg-emerald-50'
                        : hsLookupResultMap[`${nestIndex}-${k}`]!.confidence === 'medium'
                          ? 'text-amber-600 bg-amber-50'
                          : 'text-slate-500 bg-slate-100'
                    }`}>
                      {hsLookupResultMap[`${nestIndex}-${k}`]!.confidence === 'high' ? 'High'
                        : hsLookupResultMap[`${nestIndex}-${k}`]!.confidence === 'medium' ? 'Medium' : 'Low'}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {hsLookupResultMap[`${nestIndex}-${k}`]!.hs_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAcceptHsLookup?.(k)}
                      className="text-[9px] text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded transition-colors font-bold"
                    >
                      적용
                    </button>
                  </div>
                )}
              </div>
              <div className="col-span-4">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">Qty <span className="text-rose-500">*</span></label>
                <ZenInput 
                  type="number"
                  placeholder="Qty"
                  {...register(`packages.${nestIndex}.items.${k}.quantity`, { valueAsNumber: true })}
                  className="bg-white py-2 text-xs"
                />
              </div>
            </div>
            {/* REQ-07/J: Row 2 — Packing Unit / Unit Price / Currency / 삭제 */}
            <div className="grid grid-cols-12 gap-2 items-start">
              <div className="col-span-3">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">Packing Unit</label>
                <select 
                  {...register(`packages.${nestIndex}.items.${k}.item_packing_unit`)}
                  className="w-full text-xs h-9 bg-white border border-slate-200 rounded-lg focus:outline-none"
                >
                  {PACKING_UNIT_OPTIONS.map((u) => (
                    <option key={u.value} value={u.value} title={u.title}>{u.value}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-3">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">Unit Price</label>
                <ZenInput
                  type="number"
                  step="0.0001"
                  min="0"
                  placeholder="0.0000"
                  {...register(`packages.${nestIndex}.items.${k}.unit_price`, { valueAsNumber: true })}
                  className="bg-white py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">Currency</label>
                <select
                  {...register(`packages.${nestIndex}.items.${k}.currency`)}
                  className="w-full text-xs h-9 bg-white border border-slate-200 rounded-lg"
                >
                  {/* TASK-B-416 (Issue #1652): 허용 화폐는 USD·EUR·JPY 3종(기본 USD). */}
                  {ITEM_CURRENCIES.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                  {(() => {
                    const current = watchedItems?.[k]?.currency;
                    if (!current || isItemCurrency(current)) return null;
                    // 기존 오더의 허용 밖 값은 보존해 표시한다(기본 USD로 덮어쓰지 않음).
                    const raw = String(current).trim().toUpperCase();
                    return (
                      <option value={current} disabled>
                        {`${raw} (허용 외 — 전송 차단)`}
                      </option>
                    );
                  })()}
                </select>
              </div>
              <div className="col-span-3">
                <label className="text-[9px] font-bold text-slate-400 mb-1 block">
                  Country of Origin <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register(`packages.${nestIndex}.items.${k}.country_origin`)}
                  aria-label="Country of Origin"
                  className="w-full text-xs h-9 bg-white border border-slate-200 rounded-lg"
                >
                  {/* TASK-B-421 (Issue #1677): 빈 선택지를 두지 않는다. 값은 alpha-3, 표시는 코드 우선. */}
                  {countryOriginOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                {errors?.packages?.[nestIndex]?.items?.[k]?.country_origin && (
                  <p className="text-[9px] text-rose-500 mt-1">{errors.packages[nestIndex].items[k].country_origin?.message}</p>
                )}
              </div>
              <div className="col-span-1 flex items-end justify-center pb-1">
                <button 
                  type="button" 
                  onClick={() => remove(k)}
                  disabled={fields.length === 1}
                  className="text-slate-300 hover:text-rose-500 transition-colors disabled:opacity-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ORDER_REGISTRATION_DEFAULT_VALUES = {
  order_type: 'B2B' as const,
  transport_mode: 'AIR' as const,
  delivery_method: 'DIRECT' as const,
  incoterms: 'DDP' as const,
  packages: [
    {
      packing_unit: 'BOX',
      packing_count: 1,
      gross_weight: 0,
      special_cargo_type: 'NONE',
      content_type: 'GENERAL',
      domestic_ref_no: '',
      items: [{ item_name: '', quantity: 1, unit_price: 0, currency: 'USD', item_packing_unit: DEFAULT_PACKING_UNIT, country_origin: 'KR' }],
    },
  ],
};

export const OrderRegistrationForm: React.FC<OrderRegistrationFormProps> = ({
  shippers,
  ports,
  onSuccess,
  orderId,
  defaultValues: externalDefaults,
  editScope,
  measuredPackageIds = [],
}) => {
  const t = useTranslations('Orders');
  const te = useTranslations('Errors');
  const router = useRouter();
  // TASK-B-421 후속: 화면 언어에 따른 원산지 기본값(ko→KR, ja→JP, zh→CN, 그 외→US)
  const locale = useLocale();
  const defaultCountryOrigin = defaultOriginForLocale(locale);
  const countryOriginOptions = useMemo(
    () => COUNTRY_ORIGIN_CODES.map((code) => ({ value: code, label: formatCountryOrigin(code, locale) })),
    [locale],
  );
  const [affiliation, setAffiliation] = React.useState<Affiliation>(null);
  const [isLoadingAffiliation, setIsLoadingAffiliation] = React.useState(true);

  const { 
    register, 
    control, 
    handleSubmit,
    setFocus,
    watch, 
    setValue,
    trigger,
    formState: { errors, isSubmitting } 
  } = useForm<OrderRegistrationInput>({
    resolver: zodResolver(orderRegistrationSchema) as any,
    defaultValues: (externalDefaults ?? {
      ...ORDER_REGISTRATION_DEFAULT_VALUES,
      packages: ORDER_REGISTRATION_DEFAULT_VALUES.packages.map((pkg) => ({
        ...pkg,
        items: pkg.items.map((item) => ({ ...item, country_origin: defaultCountryOrigin })),
      })),
    }) as any,
  });

  const isAgencyShipper = affiliation?.role === USER_ROLES.AGENCY_SHIPPER;
  const destPort = ports.find((p) => p.id === watch('dest_port_id'));

  // TASK-B-295 (Issue #1100): 화주명(발송인 표시명) 자유 입력 — "내 정보 사용/수기입력" 토글
  const [shipperNameMode, setShipperNameMode] = React.useState<'auto' | 'manual'>('auto');
  // TASK-B-333 (Issue #1240): 수정 모드에서 사용자가 auto/수기입력 토글을 누른 적이 있는지 추적.
  // 토글 전에는 화주 AddressInput에 저장값을, 토글 후에는 기존 로직(manual 빈 값 / auto 소속값)을 사용.
  const [shipperToggled, setShipperToggled] = React.useState(false);
  // 내 정보 사용 모드에서 표시할 화주명 (법인→orgName, 개인→userName, 그 외→선택된 화주 조직명)
  const autoShipperName = affiliation?.isIndividual
    ? (affiliation?.userName || '')
    : (affiliation?.orgName || shippers.find((s: any) => s.id === watch('shipper_id'))?.name || '');

  // TASK-B-296 (Issue #1102): 화주 정보 전체 필드 — 수기입력 시 초기화/복원 대상
  const SHIPPER_INFO_FIELDS = [
    'shipper_name', 'shipper_contact_name', 'shipper_contact_phone', 'shipper_contact_email',
    'shipper_address', 'shipper_address_english', 'shipper_address_detail', 'shipper_address_detail_english',
    'shipper_country_code', 'shipper_state_province', 'shipper_city', 'shipper_zipcode', 'shipper_biz_no',
    // TASK-B-399 PR2 (Issue #1566): 수기 전환 시 회사명도 초기화
    'shipper_company',
  ] as const;

  const clearShipperInfoFields = useCallback(() => {
    SHIPPER_INFO_FIELDS.forEach((f) => setValue(f, ''));
  }, [setValue]);
  // TASK-B-401 (Issue #1573, IMP-220) 안 1: "내 정보 사용"으로 복원할 affiliation 파생값 맵.
  // - 파생값이 비어 있지 않은 필드만 덮어쓴다 (빈 파생값 → 기존 입력 유지, 저장값 빈 값 소실 방지)
  // - affiliation 미로드(신규 등록 초기·수정 모드 로드 전/실패) 시에도 기존과 동일하게
  //   shippers 목록 기반 autoShipperName은 채운다 (신규 등록 흐름 불변)
  const buildAutoShipperValues = useCallback((): Record<string, string> => {
    const values: Record<string, string> = {};
    const put = (field: string, value: string | null | undefined) => {
      if (value) values[field] = value;
    };
    if (affiliation?.isIndividual) {
      put('shipper_name', affiliation.userName);
      put('shipper_contact_name', affiliation.userName);
      put('shipper_contact_email', affiliation.userEmail);
      put('shipper_contact_phone', stripNonDigits((affiliation as any)?.userPhone || ''));
      // TASK-B-427 (판정 4): 개인 프로필 주소 (비어 있지 않은 값만 반영 — 빈 값은 기존 입력 유지)
      const personal = (affiliation as any).personalAddress;
      if (personal?.address) {
        put('shipper_country_code', personal.country_code || 'KR');
        put('shipper_state_province', personal.state_province);
        put('shipper_city', personal.city);
        put('shipper_address', personal.address);
        put('shipper_address_detail', personal.address_detail);
        put('shipper_zipcode', personal.zipcode);
        put('shipper_address_english', personal.address_english);
        put('shipper_address_detail_english', personal.address_detail_english);
      }
    } else {
      const matchedShipper = shippers.find((s: any) => s.id === affiliation?.orgId);
      put('shipper_name', autoShipperName);
      put('shipper_contact_name', affiliation?.userName);
      put('shipper_contact_email', affiliation?.userEmail);
      put('shipper_contact_phone', stripNonDigits((affiliation as any)?.userPhone || ''));
      put('shipper_address', matchedShipper?.address || affiliation?.orgAddress);
      put('shipper_biz_no', matchedShipper?.biz_no || affiliation?.orgBizNo);
      put('shipper_country_code', affiliation ? (affiliation.orgCountryCode || 'KR') : undefined);
      put('shipper_state_province', affiliation?.orgStateProvince);
      put('shipper_city', affiliation?.orgCity);
      put('shipper_address_detail', affiliation?.orgAddressDetail);
      put('shipper_zipcode', affiliation?.orgZipcode);
      // TASK-B-427 (판정 4): 법인 주소 영문
      put('shipper_address_english', (affiliation as any)?.orgAddressEnglish);
      put('shipper_address_detail_english', (affiliation as any)?.orgAddressDetailEnglish);
    }
    return values;
  }, [affiliation, shippers, autoShipperName]);

  // "내 정보 사용" 재전환 시 affiliation 파생값 복원 (loadAffiliation else-branch와 동일 값,
  // 단 빈 파생값은 기존 입력을 덮어쓰지 않는다 — TASK-B-401 안 1)
  const restoreAutoShipperInfo = useCallback(() => {
    const values = buildAutoShipperValues();
    Object.entries(values).forEach(([field, value]) => setValue(field as any, value));
    setValue('shipper_address_english', '');
    setValue('shipper_address_detail_english', '');
    // TASK-B-399 PR2: auto 전환 시 회사명 클리어 → 서버가 NULL 저장(모드 추론 auto).
    setValue('shipper_company', '');
  }, [buildAutoShipperValues, setValue]);

  // "수기입력" 클릭 — 화주 정보 전체 필드 초기화 + 활성화 (TASK-B-296 ②)
  const handleShipperManualClick = useCallback(() => {
    setShipperToggled(true);
    setShipperNameMode('manual');
    clearShipperInfoFields();
  }, [clearShipperInfoFields]);

  // "내 정보 사용" 클릭 — affiliation 파생값 복원 + 비활성화
  // TASK-B-401 (Issue #1573) 안 1: 수정 모드에서 복원할 파생값이 하나도 없으면 전환을 막아
  // 저장된 화주 정보가 빈 값으로 덮어써지는 것을 차단한다 (신규 등록은 기존 동작 유지).
  // JSJung 결정 (2026-12-04): 로그인 사용자 소속과 오더 화주 조직이 **조직 식별자로 다르면**
  // 전환을 막아 두 조직의 화주 정보가 섞이지 않게 한다 (비교는 표시 이름이 아닌 식별자).
  // - 조직 소속: affiliation.orgId ↔ 오더 shipper_id
  // - 개인 화주: affiliation.dummyIndividualId(개인 화주 식별자) ↔ 오더 shipper_id
  // - affiliation 미로드·식별자 없음: 불확실 시 차단
  const handleShipperAutoClick = useCallback(() => {
    if (orderId) {
      const orderShipperId = (externalDefaults as any)?.shipper_id ?? watch('shipper_id');
      const myShipperId = affiliation?.isIndividual ? affiliation?.dummyIndividualId : affiliation?.orgId;
      if (!affiliation || !myShipperId || !orderShipperId || myShipperId !== orderShipperId) {
        toast.info(t('shipper_auto_org_mismatch'));
        return;
      }
      if (Object.keys(buildAutoShipperValues()).length === 0) {
        toast.info(t('shipper_auto_restore_none'));
        return;
      }
    }
    setShipperToggled(true);
    setShipperNameMode('auto');
    restoreAutoShipperInfo();
  }, [orderId, affiliation, externalDefaults, watch, buildAutoShipperValues, restoreAutoShipperInfo, t]);

  // TASK-B-284 (Issue #1070): WAREHOUSED+UPS 부분 수정 — 잠긴 필드 헬퍼
  const lockTransportMode = !!editScope?.lockTransportMode;
  const isPartialEdit = !!editScope && !editScope.fullEditable;
  const isPackageMeasured = (pkgIndex: number): boolean => {
    if (!editScope?.lockMeasuredPackageDims) return false;
    const pkg = (externalDefaults?.packages as any[] | undefined)?.[pkgIndex];
    return !!pkg?.id && measuredPackageIds.includes(pkg.id as string);
  };

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [selectedCombination, setSelectedCombination] = React.useState<string>('');
  const [availableRates, setAvailableRates] = React.useState<AvailableServiceRates | null>(null);
  const [ratesLoading, setRatesLoading] = React.useState(false);
  const [ratesError, setRatesError] = React.useState<string | null>(null);
  const [selectedRates, setSelectedRates] = React.useState<Record<string, any>>({});
  const [usdKrwRate, setUsdKrwRate] = React.useState<number>(1350);
  const [baseCurrency, setBaseCurrency] = React.useState<string>('KRW');
  const [infoTab, setInfoTab] = React.useState<'shipper' | 'consignee'>('shipper');
  const [savingToAddressBook, setSavingToAddressBook] = React.useState(false);
  const [refetchAddressBook, setRefetchAddressBook] = React.useState(0);
  const [showAddressBookInput, setShowAddressBookInput] = React.useState(false);
  const [addressBookDisplayName, setAddressBookDisplayName] = React.useState('');
  const [upsEstimate, setUpsEstimate] = React.useState<UpsFreightEstimate | null>(null);
  // DTO는 허용 역할에 대해 shipper.finalFreight 또는 platform.totalSellingPrice 중 하나를 보장한다.
  const upsEstimateAmount = upsEstimate?.shipper?.finalFreight ?? upsEstimate?.platform.totalSellingPrice ?? null;
  const [upsProductId, setUpsProductId] = React.useState<string | undefined>();
  const [hsLookupLoadingMap, setHsLookupLoadingMap] = React.useState<Record<string, boolean>>({});
  const [hsLookupResultMap, setHsLookupResultMap] = React.useState<Record<string, { hs_code: string; confidence: 'high' | 'medium' | 'low' } | null>>({});

  const setHsLookupLoading = useCallback((key: string, val: boolean) => {
    setHsLookupLoadingMap(prev => ({ ...prev, [key]: val }));
  }, []);

  const setHsLookupResult = useCallback((key: string, result: { hs_code: string; confidence: 'high' | 'medium' | 'low' } | null) => {
    setHsLookupResultMap(prev => ({ ...prev, [key]: result }));
  }, []);

  const handleItemNameBlur = useCallback(async (nestIndex: number, k: number) => {
    const itemName = watch(`packages.${nestIndex}.items.${k}.item_name`) as string | undefined;
    if (!itemName || itemName.trim().length < 2) return;

    // TASK-B-293 (Issue #1091): 영문 전용 사전 필터 — 비영문(한글 등)이면 AI 호출 자체를 스킵.
    // orderItemSchema 제출 시점 검증과 동일한 정규식으로 이중 방어 (이중 방어 — 제출 검증은 유지)
    const ENGLISH_ONLY_REGEX = /^[A-Za-z0-9\s.,\-()&'"/#%+:]*$/;
    if (!ENGLISH_ONLY_REGEX.test(itemName.trim())) return;

    const key = `${nestIndex}-${k}`;
    setHsLookupLoading(key, true);
    setHsLookupResult(key, null);
    try {
      const res = await fetch('/api/hs-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_name: itemName.trim(), dest_country_code: watch('recipient_country_code') || destPort?.country_code }),
      });
      if (!res.ok) return;
      const result = await res.json();
      if (result.hs_code) {
        setHsLookupResult(key, { hs_code: result.hs_code, confidence: result.confidence });
      } else {
        setHsLookupResult(key, null);
      }
    } catch {
      setHsLookupResult(key, null);
    } finally {
      setHsLookupLoading(key, false);
    }
  }, [watch, destPort?.country_code, setHsLookupLoading, setHsLookupResult]);

  const handleAcceptHsLookup = useCallback((nestIndex: number, k: number) => {
    const key = `${nestIndex}-${k}`;
    const result = hsLookupResultMap[key];
    if (result?.hs_code) {
      setValue(`packages.${nestIndex}.items.${k}.hs_code`, result.hs_code, { shouldValidate: false });
      setHsLookupResult(key, null);
    }
  }, [hsLookupResultMap, setValue, setHsLookupResult]);

  const handleShowAddressBookInput = useCallback(() => {
    const name = watch('recipient_name');
    const address = watch('recipient_address');
    if (!name || !address) {
      toast.error('저장하려면 수하인 이름과 주소를 입력해주세요.');
      return;
    }
    setAddressBookDisplayName(name);
    setShowAddressBookInput(true);
  }, [watch]);

  const handleCancelSaveAddressBook = useCallback(() => {
    setShowAddressBookInput(false);
    setAddressBookDisplayName('');
  }, []);

  const handleConfirmSaveAddressBook = useCallback(async () => {
    const displayName = addressBookDisplayName.trim();
    if (!displayName) {
      toast.error('저장할 이름을 입력해주세요.');
      return;
    }
    setSavingToAddressBook(true);
    try {
      await createAddressBookEntry(buildAddressBookPayload(watch, displayName));
      toast.success('주소록에 저장되었습니다.');
      setRefetchAddressBook(prev => prev + 1);
      setShowAddressBookInput(false);
      setAddressBookDisplayName('');
    } catch (err: any) {
      console.error(err);
      toast.error(te('generic', { code: 'ADDRESS_SAVE' }));
    } finally {
      setSavingToAddressBook(false);
    }
  }, [addressBookDisplayName, watch]);

  useEffect(() => {
    // TASK-B-401 (Issue #1573, 안 A): 수정 모드에서도 affiliation은 로드한다 —
    //   배지 표시·autoShipperName 계산(모드 판정)·"내 정보 사용" 전환 시 복원에만 사용한다.
    async function loadAffiliation() {
      try {
        const data = await getCurrentUserAffiliation();
        setAffiliation(data);
        // TASK-B-287 (Issue #1078 / DEF-B-058) 가드: 폼 값 자동완성(setValue)은 신규 등록에서만 —
        //   수정 모드에서는 저장값을 로그인 계정 소속 정보로 덮어쓰지 않는다 (읽기 전용 로드).
        if (orderId) return;
        if (data.isIndividual) {
          setValue('order_type', 'B2C_ECOM');
          setValue('shipper_id', data.dummyIndividualId);
          setValue('shipper_contact_name', data.userName);
          setValue('shipper_contact_email', data.userEmail);
          setValue('shipper_contact_phone', stripNonDigits(data.userPhone || ''));
          // TASK-B-427 (판정 4): 개인은 자기 프로필 주소로 채운다 (비어 있지 않은 값만)
          const personal = (data as any).personalAddress;
          if (personal?.address) {
            setValue('shipper_country_code', personal.country_code || 'KR');
            setValue('shipper_state_province', personal.state_province || '');
            setValue('shipper_city', personal.city || '');
            setValue('shipper_address', personal.address || '');
            setValue('shipper_address_detail', personal.address_detail || '');
            setValue('shipper_zipcode', personal.zipcode || '');
            setValue('shipper_address_english', personal.address_english || '');
            setValue('shipper_address_detail_english', personal.address_detail_english || '');
          }
        } else {
          const matchedShipper = shippers.find((s: any) => s.id === data.orgId);
          setValue('order_type', 'B2B');
          setValue('shipper_id', data.orgId as string);
          setValue('shipper_contact_name', data.userName);
          setValue('shipper_contact_email', data.userEmail);
          setValue('shipper_contact_phone', stripNonDigits(data.userPhone || ''));
          setValue('shipper_address', matchedShipper?.address || data.orgAddress || '');
          setValue('shipper_biz_no', matchedShipper?.biz_no || data.orgBizNo || '');
          setValue('shipper_country_code', data.orgCountryCode || 'KR');
          setValue('shipper_state_province', data.orgStateProvince || '');
          setValue('shipper_city', data.orgCity || '');
          setValue('shipper_address_detail', data.orgAddressDetail || '');
          setValue('shipper_zipcode', data.orgZipcode || '');
          // TASK-B-427 (판정 4): 법인 주소는 영문까지 채운다
          if ((data as any).orgAddressEnglish) setValue('shipper_address_english', (data as any).orgAddressEnglish);
          if ((data as any).orgAddressDetailEnglish) setValue('shipper_address_detail_english', (data as any).orgAddressDetailEnglish);
        }
      } catch (err) { logger.error(err); } finally { setIsLoadingAffiliation(false); }
    }
    loadAffiliation();
  }, [orderId, setValue, shippers]);

  // TASK-B-295 (Issue #1100): 화주명 토글 모드 초기화 + "내 정보 사용" 모드 자동 동기화.
  // TASK-B-296 (Issue #1102): auto 모드에서 화주 정보 전체 필드를 affiliation 파생값으로 채운다.
  // - 신규 등록: 기본 "내 정보 사용" → affiliation 기반 화주 정보 자동 반영
  // - 수정 모드: 기존 저장값(shipper_name)이 조직명과 다르면 "수기입력"으로 시작 (값 보존 — 초기화 없음)
  // - TASK-B-287 가드 준수: 수정 모드에서 affiliation 자동완성으로 기존 값을 덮어쓰지 않음
  useEffect(() => {
    if (orderId) {
      const saved = (externalDefaults as any)?.shipper_name;
      // TASK-B-399 PR2 (Issue #1566): 저장된 회사명이 있으면 화주명이 자동 계산값과 같아도
      // 수기 모드로 열어 값을 보존한다. 회사명이 NULL인 기존 오더는 ⓐ 확정에 따라
      // 화주명이 다르면 수기 모드로 열리고 필수 컨트롤이 비어 저장이 차단된다.
      const savedCompany = (externalDefaults as any)?.shipper_company;
      // 저장된 회사명은 affiliation 로드 없이도 확정이므로 로드 완료를 기다리지 않고 즉시 수기 모드.
      if (savedCompany) {
        setShipperNameMode('manual');
        return;
      }
      // TASK-B-401 (Issue #1573, 안 A): 조직 정보(affiliation) 로드 완료 전에는 모드를 판정하지 않는다 —
      //   autoShipperName이 빈 값인 상태에서 저장값과 비교하면 항상 불일치해
      //   자동 모드 오인(수기입력으로 열림)이 발생한다.
      if (isLoadingAffiliation) return;
      if (saved && saved !== autoShipperName) {
        setShipperNameMode('manual');
      }
      return;
    }
    if (shipperNameMode === 'auto') {
      restoreAutoShipperInfo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, isLoadingAffiliation, shipperNameMode, autoShipperName, restoreAutoShipperInfo]);

  const { fields: packageFields, append: appendPackage, remove: removePackage } = useFieldArray({
    control,
    name: "packages"
  });

  // 📐 치수 기반 합산 및 예상 운임 엔진 (v2.2 - Chargeable Weight 반영)
  const transportMode = watch('transport_mode') as TransportMode;
  const watchedPackages = useWatch({
    control,
    name: "packages"
  });
  
  const totals = useMemo(() => {
    let weight = 0;
    let volume = 0;
    
    if (!watchedPackages) return { weight: 0, volume: 0, freight: 0 };

    watchedPackages.forEach(pkg => {
      const grossWeight = Number(pkg.gross_weight) || 0;
      
      weight += grossWeight;
      
      const pkgVol = (pkg.length && pkg.width && pkg.height)
        ? (Number(pkg.length) * Number(pkg.width) * Number(pkg.height)) / 1000000 
        : (Number(pkg.volume) || 0);
      volume += pkgVol;
    });

    const freight = estimateFreightCost({
      weight,
      volume,
      mode: transportMode || 'AIR'
    });

    return { weight, volume, freight };
  }, [watchedPackages, transportMode]);

  // 🔄 Transport Mode 변경 시 항구 선택 초기화 (정합성 유지)
  useEffect(() => {
    setValue('origin_port_id', undefined);
    setValue('dest_port_id', undefined);
  }, [transportMode, setValue]);

  // 🔄 Transport Mode 변경 시 서비스 조합 선택 초기화
  useEffect(() => {
    setSelectedCombination('');
  }, [transportMode]);

  // 🔄 DOC content_type 선택 시 치수 초기화 (TASK-B-076)
  const contentTypesKey = useMemo(
    () => (watchedPackages || []).map((p: any) => p.content_type).join(','),
    [watchedPackages]
  );
  useEffect(() => {
    // TASK-B-287 (Issue #1078 / DEF-B-058): 수정(edit) 모드에서는 DOC 치수 초기화 스킵 —
    //   마운트 시점에 저장된 DOC 패키지 치수(length/width/height)를 지우면 안 됨.
    //   (TASK-B-076 원래 의도는 "사용자가 content_type을 DOC로 방금 바꿨을 때" 초기화)
    if (orderId) return;
    if (!watchedPackages) return;
    watchedPackages.forEach((pkg, i) => {
      if (pkg.content_type === 'DOC' && (pkg.length !== undefined || pkg.width !== undefined || pkg.height !== undefined)) {
        setValue(`packages.${i}.length`, undefined);
        setValue(`packages.${i}.width`, undefined);
        setValue(`packages.${i}.height`, undefined);
      }
    });
  }, [orderId, contentTypesKey, setValue]);

  // TASK-B-333 (Issue #1240, 항목 5): UPS 모드에서 저장/잔존 content_type이 DOC/NONDOC이 아니면(GENERAL 등)
  // CONTENT select가 공백으로 렌더링되므로 NONDOC으로 보정한다.
  useEffect(() => {
    if (transportMode !== 'UPS') return;
    if (!watchedPackages) return;
    watchedPackages.forEach((pkg, i) => {
      if (pkg?.content_type !== 'DOC' && pkg?.content_type !== 'NONDOC') {
        setValue(`packages.${i}.content_type`, 'NONDOC', { shouldValidate: false });
      }
    });
  }, [transportMode, contentTypesKey, setValue]);

  const filteredPorts = useMemo(() => {
    if (!transportMode) return ports;
    const mappedType = (transportMode === 'EXP' || transportMode === 'UPS') ? 'AIR' : transportMode;
    return ports.filter(p => p.type === mappedType);
  }, [ports, transportMode]);

  const availableCombinations = useMemo(() => {
    const isSea = transportMode === 'SEA';
    if (isSea) {
      return [
        {
          code: 'SEA_ONLY',
          label: '해운 운송만',
          desc: '해상 운송만 이용합니다. (통관/배송 직접 처리)',
          mode: 'SEA',
          services: ['TRANSPORT (SEA)']
        },
        {
          code: 'SEA_CUSTOMS',
          label: '해운 + 통관',
          desc: '해상 운송과 도착국가 통관 서비스를 포함합니다.',
          mode: 'SEA',
          services: ['TRANSPORT (SEA)', 'CUSTOMS']
        },
        {
          code: 'SEA_CUSTOMS_LOCAL',
          label: '해운 + 통관 + 배송(Local)',
          desc: '해상 운송, 통관, 목적지 인근 현지 배송을 함께 이용합니다.',
          mode: 'SEA',
          services: ['TRANSPORT (SEA)', 'CUSTOMS', 'DELIVERY_LOCAL']
        },
        {
          code: 'DELIVERY_TOTAL',
          label: '배송(Total) — All-in',
          desc: '출발지부터 도착지까지 전 구간 배송(Total)만 일괄 이용합니다.',
          mode: 'SEA',
          services: ['DELIVERY_TOTAL']
        }
      ];
    } else {
      return [
        {
          code: 'AIR_ONLY',
          label: '항공 운송만',
          desc: '항공편을 통한 운송만 이용합니다. (통관/배송 직접 처리)',
          mode: 'AIR',
          services: ['TRANSPORT (AIR)']
        },
        {
          code: 'AIR_CUSTOMS',
          label: '항공 + 통관',
          desc: '항공 운송과 도착국가 통관 서비스를 포함합니다.',
          mode: 'AIR',
          services: ['TRANSPORT (AIR)', 'CUSTOMS']
        },
        {
          code: 'AIR_LOCAL',
          label: '항공 + 배송(Local)',
          desc: '항공 운송과 목적지 인근 현지 배송을 함께 이용합니다.',
          mode: 'AIR',
          services: ['TRANSPORT (AIR)', 'DELIVERY_LOCAL']
        },
        {
          code: 'AIR_CUSTOMS_LOCAL',
          label: '항공 + 통관 + 배송(Local)',
          desc: '항공 운송, 통관 및 목적지 인근 현지 배송을 모두 이용합니다.',
          mode: 'AIR',
          services: ['TRANSPORT (AIR)', 'CUSTOMS', 'DELIVERY_LOCAL']
        },
        {
          code: 'DELIVERY_TOTAL',
          label: '배송(Total) — All-in',
          desc: '출발지부터 도착지까지 전 구간 배송(Total)만 일괄 이용합니다.',
          mode: 'AIR',
          services: ['DELIVERY_TOTAL']
        }
      ];
    }
  }, [transportMode]);

  const requiredServices = useMemo(() => {
    if (!selectedCombination) return [];
    switch (selectedCombination) {
      case 'AIR_ONLY':
        return [{ key: 'transport', type: 'TRANSPORT', label: '항공 운송' }];
      case 'AIR_CUSTOMS':
        return [
          { key: 'transport', type: 'TRANSPORT', label: '항공 운송' },
          { key: 'customs', type: 'CUSTOMS', label: '통관 서비스' }
        ];
      case 'AIR_LOCAL':
        return [
          { key: 'transport', type: 'TRANSPORT', label: '항공 운송' },
          { key: 'deliveryLocal', type: 'DELIVERY_LOCAL', label: '현지 배송 (Local)' }
        ];
      case 'AIR_CUSTOMS_LOCAL':
        return [
          { key: 'transport', type: 'TRANSPORT', label: '항공 운송' },
          { key: 'customs', type: 'CUSTOMS', label: '통관 서비스' },
          { key: 'deliveryLocal', type: 'DELIVERY_LOCAL', label: '현지 배송 (Local)' }
        ];
      case 'DELIVERY_TOTAL':
        return [{ key: 'deliveryTotal', type: 'DELIVERY_TOTAL', label: '전체 배송 (Total)' }];
      case 'SEA_ONLY':
        return [{ key: 'transport', type: 'TRANSPORT', label: '해상 운송' }];
      case 'SEA_CUSTOMS':
        return [
          { key: 'transport', type: 'TRANSPORT', label: '해상 운송' },
          { key: 'customs', type: 'CUSTOMS', label: '통관 서비스' }
        ];
      case 'SEA_CUSTOMS_LOCAL':
        return [
          { key: 'transport', type: 'TRANSPORT', label: '해상 운송' },
          { key: 'customs', type: 'CUSTOMS', label: '통관 서비스' },
          { key: 'deliveryLocal', type: 'DELIVERY_LOCAL', label: '현지 배송 (Local)' }
        ];
      default:
        return [];
    }
  }, [selectedCombination]);

  const handleNextToStep2 = async () => {
    const currentMode = watch('transport_mode');
    const baseFields = ['shipper_id', 'transport_mode', 'recipient_name', 'recipient_address', 'recipient_phone'] as const;
    const portFields = currentMode === 'UPS' ? [] as const : (['origin_port_id', 'dest_port_id'] as const);
    const isStep1Valid = await trigger([...baseFields, ...portFields]);
    if (isStep1Valid) {
      setStep(2);
    } else {
      toast.error("필수 입력 값을 확인해주세요.");
    }
  };

  const handleUpsDirectSubmit = async () => {
    const baseFields = ['shipper_id', 'transport_mode', 'recipient_name', 'recipient_address', 'recipient_phone'] as const;
    const isStep1Valid = await trigger([...baseFields]);
    if (!isStep1Valid) {
      toast.error("필수 입력 값을 확인해주세요.");
      return;
    }
    if (!watch('ups_product_code')) {
      toast.error("UPS 서비스 티어를 선택해주세요.");
      return;
    }
    handleSubmit(onSubmit, onError)();
  };

  const handleGoToStep3 = async () => {
    const currentMode = watch('transport_mode');

    if (currentMode === 'UPS') {
      const family = watch('ups_service_family');
      if (!family) {
        toast.error("UPS 서비스를 선택해주세요.");
        return;
      }
      setStep(3);
      return;
    }

    if (!selectedCombination) {
      toast.error("서비스 조합을 선택해주세요.");
      return;
    }

    setRatesLoading(true);
    setRatesError(null);
    try {
      const originPortId = watch('origin_port_id');
      const destPortId = watch('dest_port_id');

      const originPort = ports.find(p => p.id === originPortId);
      const destPort = ports.find(p => p.id === destPortId);

      if (!originPort || !destPort) {
        throw new Error("출발지/도착지 항구를 올바르게 선택해야 합니다.");
      }

      const mode = watch('transport_mode');
      const mappedMode = mode === 'SEA' ? 'SEA' : 'AIR';

      const [result, fetchedRate, fetchedBase] = await Promise.all([
        getAvailableServiceRates({
          originCode: originPort.code,
          destCode: destPort.code,
          destCountryCode: destPort.country_code || 'US',
          transportMode: mappedMode,
          cargoWeight: totals.weight,
          cargoCbm: totals.volume
        }),
        getUsdKrwRate(),
        getBaseCurrency(),
      ]);

      setUsdKrwRate(fetchedRate);
      setBaseCurrency(fetchedBase);

      if (result.error) {
        throw new Error(result.error);
      }

      if (!result.data) {
        throw new Error("요율 정보가 비어 있습니다.");
      }

      setAvailableRates(result.data);

      const initialSelected: Record<string, any> = {};
      requiredServices.forEach(service => {
        const rates = result.data![service.key as keyof AvailableServiceRates] || [];
        if (rates.length > 0) {
          initialSelected[service.key] = rates[0];
        }
      });
      setSelectedRates(initialSelected);
      setStep(3);
    } catch (err: any) {
      logger.error("Failed to fetch service rates:", err);
      if (err.message?.includes("등록된 비용 정보가 없습니다")) {
        setAvailableRates({ transport: [], customs: [], deliveryLocal: [], deliveryTotal: [] });
        setSelectedRates({});
        setStep(3);
      } else {
        setRatesError(err.message || "요율 정보를 불러오는 데 실패했습니다.");
        console.error(err);
        toast.error(te('generic', { code: 'RATE_LOOKUP' }));
      }
    } finally {
      setRatesLoading(false);
    }
  };

  const hasZeroRatesForRequiredService = useMemo(() => {
    if (!availableRates || !selectedCombination) return false;
    return requiredServices.some(service => {
      const rates = availableRates[service.key as keyof AvailableServiceRates];
      return !rates || rates.length === 0;
    });
  }, [availableRates, selectedCombination, requiredServices]);

  const isAllRatesSelected = useMemo(() => {
    return requiredServices.every(service => !!selectedRates[service.key]);
  }, [requiredServices, selectedRates]);

  const onSubmit = async (data: any) => {
    try {
      if (orderId) {
        const finalData = {
          ...data,
          // TASK-B-399 PR2: 일시적 모드 전달(DB 미저장). 서버가 auto면 company를 NULL로 정리한다.
          shipper_company_mode: shipperNameMode,
          estimated_cost: upsEstimate?.shipper?.finalFreight ?? upsEstimate?.platform?.totalSellingPrice ?? totals.freight,
        };
        await updateOrder(orderId, finalData as OrderRegistrationInput);
        toast.success(t('success_update'), {
          description: `Order #${orderId}`,
          icon: <CheckCircle2 className="text-green-500" />
        });
        if (onSuccess) onSuccess();
        // Issue #1089: UPS 오더는 ups-detail로 리다이렉션 (비UPS는 기존 유지)
        const redirectPath = data.transport_mode === 'UPS' ? `/orders/${orderId}/ups-detail` : `/orders/${orderId}`;
        setTimeout(() => router.push(redirectPath), 1000);
        return;
      }

      // UPS: Step 1에서 이미 ups_product_code가 올바르게 설정됨
      if (data.transport_mode === 'UPS') {
        const finalData = {
          ...data,
          // TASK-B-399 PR2: 일시적 모드 전달(DB 미저장). 서버가 auto면 company를 NULL로 정리한다.
          shipper_company_mode: shipperNameMode,
          estimated_cost: upsEstimate?.shipper?.finalFreight ?? upsEstimate?.platform?.totalSellingPrice ?? totals.freight,
          ups_product_code: data.ups_product_code,
        };
        const orderResult = await createOrder(finalData as OrderRegistrationInput);
        console.log('E2E_ORDER_RESULT:', orderResult);
        if (!orderResult || typeof orderResult === 'string') throw new Error('Order creation failed');
        const r = orderResult as { id: string; order_no: string };
        toast.success(t('success_create'), {
          description: `Order No: ${r.order_no}`,
          icon: <CheckCircle2 className="text-green-500" />
        });
        if (onSuccess) onSuccess();
        // Issue #1089: UPS 신규 등록 성공 시 ups-detail로 리다이렉션
        setTimeout(() => router.push(`/orders/${r.id}/ups-detail`), 1000);
        return;
      }

      if (hasZeroRatesForRequiredService || !isAllRatesSelected) {
        throw new Error("선택하신 서비스 중 일부 서비스에 등록된 비용 정보가 없거나 요율을 선택하지 않았습니다.");
      }

      const finalData = {
        ...data,
        shipper_company_mode: shipperNameMode,
        estimated_cost: totals.freight
      };
      
      const orderResult = await createOrder(finalData as OrderRegistrationInput);
      console.log('E2E_ORDER_RESULT:', orderResult);
      if (!orderResult || typeof orderResult === 'string') throw new Error('Order creation failed');
      const r = orderResult as { id: string; order_no: string };
      
      const selectedServicesMapped = requiredServices.map(service => {
        const selected = selectedRates[service.key];
        return {
          service_type: service.type,
          provider_id: selected.orgId || selected.carrierId,
          rate_card_id: service.key === 'transport' ? selected.id : null,
          customs_rate_id: service.key === 'customs' ? selected.id : null,
          delivery_rate_id: (service.key === 'deliveryLocal' || service.key === 'deliveryTotal') ? selected.id : null,
          quoted_cost: selected.estimatedCost,
          currency: selected.currency || 'USD'
        };
      });

      const serviceResult = await createOrderServices(r.id, selectedServicesMapped);
      if (serviceResult.error) {
        throw new Error(`Order services creation failed: ${serviceResult.error}`);
      }

      toast.success(t('success_create'), { 
        description: `Order No: ${r.order_no}`,
        icon: <CheckCircle2 className="text-green-500" />
      });
      if (onSuccess) onSuccess();
      setTimeout(() => router.push(`/orders/${r.id}`), 1000);
    } catch (err: any) {
      logger.error('Registration failed:', err);
      toast.error('Submission Failed', { 
        description: err.message,
        icon: <AlertCircle className="text-red-500" />
      });
    }
  };

  // TASK-B-315 (Issue #1154): 중첩 필드(packages/items)에서 첫 번째 leaf .message를 재귀적으로 찾는 헬퍼
  // ref/type 키는 재귀 순회에서 건너뛰되, obj.message는 먼저 체크
  const findFirstErrorMessage = (obj: any, depth = 0): string | null => {
    if (depth > 10 || obj == null || typeof obj !== 'object') return null;
    // 먼저 .message 체크 (RHF FieldError: { type, message, ref })
    if (typeof obj.message === 'string' && obj.message) return obj.message;
    // 배열이면 각 요소 순회
    if (Array.isArray(obj)) {
      for (const item of obj) {
        const msg = findFirstErrorMessage(item, depth + 1);
        if (msg) return msg;
      }
      return null;
    }
    // 객체면 값 순회 (ref/type 키는 건너뜀 — DOM 엘리먼트 순회 차단)
    for (const [key, val] of Object.entries(obj)) {
      if (key === 'ref' || key === 'type') continue;
      const msg = findFirstErrorMessage(val, depth + 1);
      if (msg) return msg;
    }
    return null;
  };

  const onError = (errors: any) => {
    // TASK-B-314 (Issue #1152): 필드명+메시지만 로깅 (순환참조 방지)
    const errorSummary = Object.entries(errors).map(([field, err]: [string, any]) => ({
      field,
      message: err?.message || 'Invalid',
    }));
    logger.error('Validation Errors:', errorSummary);
    // TASK-B-399 PR2 (Issue #1566): 수기 회사명 오류는 해당 컨트롤로 포커스 이동(ⓐ 후속 안내).
    if (errors.shipper_company) {
      setFocus('shipper_company');
      setInfoTab('shipper');
    }
    // TASK-B-315: 중첩 필드에서도 실제 에러 메시지 찾기
    const errorMessage = findFirstErrorMessage(errors) || 'Check required fields';
    toast.error('Validation Error', { 
      description: errorMessage,
      action: {
        label: 'Retry',
        onClick: () => logger.info('Retry clicked')
      }
    });
  };

  return (
    <>
      <Toaster position="top-right" richColors />
      
      {/* 🔮 Step Indicator Bar */}
      <div className="w-full max-w-6xl mx-auto mb-8 px-4">
        <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4 flex items-center justify-between shadow-sm">
          {[
            { number: 1, title: "화물/오더 정보", desc: "화물 및 수취인 정보 입력" },
            { number: 2, title: "서비스 선택", desc: "배송 서비스 조합 선택" },
            { number: 3, title: "요율 및 제출", desc: "제공사 요율 확인 및 제출" }
          ].map((s) => {
            const isActive = step === s.number;
            const isCompleted = step > s.number;
            return (
              <div key={s.number} className="flex items-center gap-3 flex-1 last:flex-none">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all ${isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : isCompleted ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                  {isCompleted ? <CheckCircle2 size={16} /> : s.number}
                </div>
                <div className="hidden sm:block">
                  <p className={`text-xs font-bold ${isActive ? 'text-slate-800' : 'text-slate-500'}`}>{s.title}</p>
                  <p className="text-[10px] text-slate-400 font-medium">{s.desc}</p>
                </div>
                {s.number < 3 && (
                  <div className={`h-[2px] flex-1 mx-4 rounded-full ${isCompleted ? 'bg-emerald-500' : 'bg-slate-200'}`}></div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onError)} className="w-full max-w-6xl mx-auto space-y-4 pb-20 px-4">
        
        {isPartialEdit && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-medium text-amber-800">
            <Lock size={14} className="mt-0.5 shrink-0" />
            <div>
              창고에서 입고 확정된 오더입니다 — 화주/운송수단(shipper_id, transport_mode)과
              실측 완료된 패키지의 치수·무게는 수정할 수 없습니다. 그 외 정보는 SHXK 등록 전까지 수정 가능합니다.
            </div>
          </div>
        )}
        
        {/* 🚀 Top Action Bar */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex gap-2">
            {step === 1 && [ 
              { code: 'AIR', icon: Plane, label: '항공' },
              { code: 'SEA', icon: Ship, label: '해상' },
              { code: 'EXP', icon: Zap, label: '특송' },
              { code: 'LAND', icon: Truck, label: '육상' },
              { code: 'UPS', icon: PackageCheck, label: 'UPS Direct' }
            ].map((mode) => (
              <button
                key={mode.code}
                type="button"
                disabled={lockTransportMode}
                onClick={() => setValue('transport_mode', mode.code as any)}
                className={`flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold transition-all ${watch('transport_mode') === mode.code ? 'bg-slate-800 text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-200 hover:bg-slate-50'} ${lockTransportMode ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <mode.icon size={14} /> {mode.label}
              </button>
            ))}
            {step > 1 && (
              <ZenButton
                type="button"
                variant="glass"
                onClick={() => setStep((prev) => (prev - 1) as any)}
                className="px-6 py-2 text-xs font-bold rounded-xl"
              >
                이전 단계
              </ZenButton>
            )}
          </div>

          <div>
            {step === 1 && transportMode === 'UPS' && (
              <ZenButton
                type="button"
                onClick={handleUpsDirectSubmit}
                className="px-8 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700"
              >
                <Save size={14} className="mr-1 inline" /> 오더 등록
              </ZenButton>
            )}
            {step === 1 && transportMode !== 'UPS' && (
              <ZenButton
                type="button"
                onClick={handleNextToStep2}
                className="px-8 py-2 text-xs font-bold rounded-xl"
              >
                다음 단계 (서비스 선택) <ChevronRight size={14} className="ml-1 inline" />
              </ZenButton>
            )}
            {step === 2 && (
              <ZenButton
                type="button"
                onClick={handleGoToStep3}
                loading={ratesLoading}
                className="px-8 py-2 text-xs font-bold rounded-xl"
              >
                다음 단계 (요율 확인) <ChevronRight size={14} className="ml-1 inline" />
              </ZenButton>
            )}
            {step === 3 && (
              <ZenButton
                type="submit"
                loading={isSubmitting}
                disabled={hasZeroRatesForRequiredService || !isAllRatesSelected}
                className="px-8 py-2 text-xs font-bold rounded-xl"
              >
                <Save size={16} className="mr-2 inline" /> {t('submit')}
              </ZenButton>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4"
            >
              {/* Left Column: Basic & Consignee (Tabbed) */}
              <div className="lg:col-span-4 space-y-4">
                <ZenCard className="p-4 bg-slate-50/30 border-slate-200">
                  <div className="flex gap-1 mb-4 bg-slate-100 rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => setInfoTab('shipper')}
                      className={`flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${infoTab === 'shipper' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      기본정보(화주 정보)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInfoTab('consignee')}
                      className={`flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${infoTab === 'consignee' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      수하인 정보
                    </button>
                  </div>

                  <div className={infoTab === 'shipper' ? '' : 'hidden'}>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="text-[10px] font-bold text-slate-500">{t('shipper_label')} <span className="text-rose-500">*</span></label>
                          <ZenBadge variant={affiliation?.isIndividual ? "info" : "success"} className="text-[9px] py-0 px-1">
                            {affiliation
                              ? (affiliation.isIndividual ? "개인 화주" : (affiliation.orgName || "법인 화주"))
                              : (isLoadingAffiliation
                                ? "Checking..."
                                // TASK-B-401 (Issue #1573) 목표 3: affiliation 로드 실패·값 없음 시에도
                                // Checking... 대신 저장값 기반으로 표시해 잔존을 해소한다.
                                : ((externalDefaults as any)?.shipper_company
                                  || (externalDefaults as any)?.shipper_name
                                  || t('shipper_badge_no_info')))}
                          </ZenBadge>
                        </div>

                        {/* TASK-B-295 (Issue #1100) / TASK-B-296 (Issue #1102): 화주명(발송인 표시명) 자유 입력 — 내 정보 사용 / 수기입력 */}
                        <div className="mb-3">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-bold text-slate-500">{t('shipper_label')} (발송인 표시명)</label>
                            <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5">
                              <button
                                type="button"
                                onClick={handleShipperAutoClick}
                                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${shipperNameMode === 'auto' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                              >
                                내 정보 사용
                              </button>
                              <button
                                type="button"
                                onClick={handleShipperManualClick}
                                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${shipperNameMode === 'manual' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                              >
                                수기입력
                              </button>
                            </div>
                          </div>
                          <ZenInput
                            placeholder="화주명 입력 (시스템 미등록 임의 화주명 허용)"
                            disabled={shipperNameMode === 'auto'}
                            {...register('shipper_name')}
                            className={`bg-white/80 py-1.5 text-[11px] ${shipperNameMode === 'auto' ? 'opacity-60 bg-slate-100' : ''}`}
                          />
                          {/* TASK-B-399 PR2 (Issue #1566): 발송인 회사명 — 수기 입력 모드에서만 노출.
                              auto에서는 컨트롤 자체를 숨기고 서버가 DB 값을 NULL로 정리한다. */}
                          {shipperNameMode === 'manual' && (
                            <div className="pt-1">
                              <label className="text-[10px] font-bold text-slate-500">
                                {t('shipper_company')} <span className="text-rose-500">*</span>
                              </label>
                              <ZenInput
                                placeholder="발송인 회사명 입력"
                                maxLength={SHIPPER_COMPANY_MAX}
                                {...register('shipper_company')}
                                error={!!errors.shipper_company}
                                className="bg-white/80 py-1.5 text-[11px]"
                              />
                              {errors.shipper_company && (
                                <p className="mt-1 text-[10px] text-rose-500">
                                  {errors.shipper_company.message === 'Shipper company is required.'
                                    ? t('shipper_company_required')
                                    : String(errors.shipper_company.message)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="bg-white/60 border border-white rounded-2xl p-4 shadow-sm space-y-3">
                          <div className="flex flex-col gap-y-4 text-[11px]">
                            <div>
                              <p className="text-slate-400 font-bold uppercase tracking-tighter mb-1">{t('contact_person')}</p>
                              <ZenInput 
                                placeholder="담당자명"
                                disabled={shipperNameMode === 'auto'}
                                {...register('shipper_contact_name')}
                                className={`bg-white/80 py-1.5 text-[11px] ${shipperNameMode === 'auto' ? 'opacity-60 bg-slate-100' : ''}`}
                              />
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold uppercase tracking-tighter mb-1">{t('shipper_contact')} (Phone){transportMode === 'UPS' && <span className="text-rose-500"> *</span>}</p>
                              <PhoneInput 
                                disabled={shipperNameMode === 'auto'}
                                {...register('shipper_contact_phone')}
                                className={`bg-white/80 py-1.5 text-[11px] ${shipperNameMode === 'auto' ? 'opacity-60 bg-slate-100' : ''}`}
                              />
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold uppercase tracking-tighter mb-1">E-mail (Reference)</p>
                              <ZenInput 
                                placeholder="example@email.com"
                                disabled={shipperNameMode === 'auto'}
                                {...register('shipper_contact_email')}
                                className={`bg-white/80 py-1.5 text-[11px] ${shipperNameMode === 'auto' ? 'opacity-60 bg-slate-100' : ''}`}
                              />
                            </div>
                            {/* TASK-B-296 (Issue #1102): 개인/법인 무관 항상 주소 입력 표시 (auto 모드에선 비활성화) */}
                            {/* TASK-B-297 (Issue #1104, DEF-B-062): key+defaultValues에 shipperNameMode 반영 — 토글 전환 시 강제 리마운트로 주소 필드 실제 갱신 */}
                            <div>
                              <AddressInput
                                mode="rhf"
                                prefix="shipper"
                                register={register}
                                setValue={setValue}
                                t={t}
                                readOnly={shipperNameMode === 'auto'}
                                key={`${affiliation?.orgId || 'no-org'}-${shipperNameMode}`}
                                englishDetailOnly // TASK-B-305: 화주 상세주소 영문 전용
                                defaultValues={resolveShipperAddressDefaults({
                                  isEdit: !!orderId,
                                  touched: shipperToggled,
                                  mode: shipperNameMode,
                                  saved: {
                                    country_code: (externalDefaults as any)?.shipper_country_code,
                                    state_province: (externalDefaults as any)?.shipper_state_province,
                                    city: (externalDefaults as any)?.shipper_city,
                                    address: (externalDefaults as any)?.shipper_address,
                                    address_detail: (externalDefaults as any)?.shipper_address_detail,
                                    zipcode: (externalDefaults as any)?.shipper_zipcode,
                                    address_english: (externalDefaults as any)?.shipper_address_english,
                                    address_detail_english: (externalDefaults as any)?.shipper_address_detail_english,
                                  },
                                  affiliation,
                                })}
                              />
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold uppercase tracking-tighter mb-1">{t('shipper_biz_no')}</p>
                              <ZenInput
                                readOnly={shipperNameMode === 'auto'}
                                {...register('shipper_biz_no')}
                                className={`bg-slate-50 py-1.5 text-[11px] ${shipperNameMode === 'auto' ? 'text-slate-700 font-semibold' : 'bg-white/80 text-slate-900 font-semibold'}`}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={infoTab === 'consignee' ? '' : 'hidden'}>
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-bold text-slate-500">Address Book</label>
                          {!showAddressBookInput ? (
                            <button
                              type="button"
                              onClick={handleShowAddressBookInput}
                              className="text-[9px] text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded transition-colors font-bold"
                            >
                              + 주소록에 저장
                            </button>
                          ) : (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={addressBookDisplayName}
                                onChange={(e) => setAddressBookDisplayName(e.target.value)}
                                placeholder="저장할 이름"
                                className="w-28 text-[9px] h-6 px-1.5 border border-slate-200 rounded"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={handleConfirmSaveAddressBook}
                                disabled={savingToAddressBook}
                                className="text-[9px] text-white bg-blue-600 hover:bg-blue-700 px-1.5 py-0.5 rounded transition-colors font-bold disabled:opacity-50"
                              >
                                {savingToAddressBook ? '...' : '저장'}
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelSaveAddressBook}
                                className="text-[9px] text-slate-500 hover:text-slate-700 px-1 py-0.5 rounded"
                              >
                                취소
                              </button>
                            </div>
                          )}
                        </div>
                        <AddressBookSelector
                          key={refetchAddressBook}
                          onSelect={(entry) => {
                            setValue('recipient_name', entry.recipient_name);
                            // TASK-B-346 (Issue #1278): 주소록(zen_address_book)에는 회사명 컬럼이 없으므로
                            //   주소록 선택 시 회사명을 비운다(이전 입력값이 다른 주소로 남는 것 방지).
                            setValue('recipient_company', '');
                            setValue('recipient_address', entry.recipient_address);
                            setValue('recipient_address_detail', entry.recipient_address_detail || '');
                            setValue('recipient_address_local', entry.recipient_address_local || '');
                            setValue('recipient_phone', stripNonDigits(entry.recipient_phone || ''));
                            setValue('recipient_country_code', entry.country_code || '');
                            setValue('recipient_state_province', entry.state_province || '');
                            setValue('recipient_city', entry.city || '');
                            setValue('recipient_zipcode', entry.zipcode || '');
                            setValue('recipient_pccc', entry.recipient_pccc || '');
                            setValue('recipient_email', entry.recipient_email || '');
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">Recipient Name <span className="text-rose-500">*</span></label>
                        <ZenInput placeholder="Full Name" {...register('recipient_name')} error={!!errors.recipient_name} className="py-2 text-xs" />
                      </div>
                      <div>
                        {/* TASK-B-346 (Issue #1278): 수하인 회사명 — SHXK consignee_company (선택) */}
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">Company</label>
                        <ZenInput placeholder="Company Name" {...register('recipient_company')} error={!!errors.recipient_company} className="py-2 text-xs" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">Phone <span className="text-rose-500">*</span></label>
                        <PhoneInput {...register('recipient_phone')} error={!!errors.recipient_phone} className="py-2 text-xs" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">PCCC</label>
                        <ZenInput placeholder="P1234..." {...register('recipient_pccc')} className="py-2 text-xs" />
                         <AddressInput
                            mode="rhf"
                            prefix="recipient"
                            register={register}
                            setValue={setValue}
                            t={t}
                            englishDetailOnly // TASK-B-305: 수하인 상세주소 영문 전용
                            defaultValues={{
                              country_code: watch('recipient_country_code') || 'KR',
                              address: watch('recipient_address') || '',
                              address_detail: watch('recipient_address_detail') || '',
                              state_province: watch('recipient_state_province') || '',
                              city: watch('recipient_city') || '',
                              zipcode: watch('recipient_zipcode') || '',
                            }}
                            required
                            // TASK-B-301 (Issue #1121): UPS 모드에서만 하위 필드 필수표시 (SHXK API 요구사항)
                            requiredCountry={transportMode === 'UPS'}
                            requiredZipcode={transportMode === 'UPS'}
                            requiredCity={transportMode === 'UPS'}
                            requiredStateProvince={watch('recipient_country_code') === 'CN'}
                          />
                          {watch('recipient_country_code') === 'CN' && (
                            <p className="text-[10px] text-amber-600 mt-1.5">※ 중국 배송은 UPS Zone이 지역(성/직할시)에 따라 달라지므로 시/도를 선택해야 합니다.</p>
                          )}
                       </div>
                       <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">Email</label>
                        <ZenInput placeholder="email@example.com" {...register('recipient_email')} error={!!errors.recipient_email} className="py-2 text-xs" />
                       </div>
                     </div>
                   </div>
                 </ZenCard>

                 {/* 🚢 Port Selection — UPS 모드에서는 숨김 */}
                 {transportMode !== 'UPS' && (
                 <ZenCard className="p-3 border-slate-200">
                   <h4 className="text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-wider">{t('origin_port')} / {t('dest_port')} <span className="text-rose-500">*</span></h4>
                   <div className="grid grid-cols-2 gap-2">
                     <select {...register('origin_port_id')} className="w-full bg-white border border-slate-200 text-xs px-2 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-50">
                       <option value="">{transportMode === 'AIR' || transportMode === 'EXP' ? 'Origin Airport' : 'Origin Port'}</option>
                       {filteredPorts.map(p => <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>)}
                     </select>
                     <select {...register('dest_port_id')} className="w-full bg-white border border-slate-200 text-xs px-2 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-50">
                       <option value="">{transportMode === 'AIR' || transportMode === 'EXP' ? 'Dest Airport' : 'Dest Port'}</option>
                       {filteredPorts.map(p => <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>)}
                     </select>
                   </div>
                 </ZenCard>
                 )}

                {/* 🚚 Delivery Method & Pickup Details (IMP-118) */}
                <ZenCard className="p-3 border-slate-200 mt-3">
                  <h4 className="text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-wider">
                    {t('delivery_method_label')}
                  </h4>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => setValue('delivery_method', 'DIRECT')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                        watch('delivery_method') === 'DIRECT' || !watch('delivery_method')
                          ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                          : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {t('delivery_method_direct')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setValue('delivery_method', 'PICKUP')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                        watch('delivery_method') === 'PICKUP'
                          ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                          : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {t('delivery_method_pickup')}
                    </button>
                  </div>

                  {watch('delivery_method') === 'PICKUP' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                          {t('pickup_location')} <span className="text-rose-500">*</span>
                        </label>
                        <AddressInput
                          mode="rhf"
                          prefix="pickup"
                          register={register}
                          setValue={setValue}
                          t={t}
                          defaultValues={{
                            country_code: watch('pickup_country_code') || 'KR',
                            address: watch('pickup_address') || '',
                            address_detail: watch('pickup_address_detail') || '',
                            state_province: watch('pickup_state_province') || '',
                            city: watch('pickup_city') || '',
                            zipcode: watch('pickup_zipcode') || '',
                          }}
                          required
                        />
                        {errors.pickup_address && (
                          <p className="text-[9px] text-rose-500 mt-1">
                            {errors.pickup_address.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                          {t('pickup_contact_name')} <span className="text-rose-500">*</span>
                        </label>
                        <ZenInput
                          placeholder="담당자 이름 입력"
                          {...register('pickup_contact_name')}
                          error={!!errors.pickup_contact_name}
                          className="py-2 text-xs"
                        />
                        {errors.pickup_contact_name && (
                          <p className="text-[9px] text-rose-500 mt-1">
                            {errors.pickup_contact_name.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                          {t('pickup_contact_tel')} <span className="text-rose-500">*</span>
                        </label>
                        <PhoneInput
                          allowHyphens
                          placeholder="010-XXXX-XXXX"
                          {...register('pickup_contact_tel')}
                          error={!!errors.pickup_contact_tel}
                          className="py-2 text-xs"
                        />
                        {errors.pickup_contact_tel && (
                          <p className="text-[9px] text-rose-500 mt-1">
                            {errors.pickup_contact_tel.message}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </ZenCard>
              </div>

              {/* Right Column: Packages & Items (Hierarchical) */}
              <div className="lg:col-span-8 space-y-4">
                <ZenCard className="p-5 border-emerald-100 min-h-[400px]">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                      <Box size={16} className="text-emerald-500" /> 📦 패킹 및 품목 관리
                    </h4>
                    <ZenButton 
                      type="button" 
                      variant="glass" 
                      onClick={() => appendPackage({ packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, gross_weight: 0, special_cargo_type: 'NONE', content_type: transportMode === 'UPS' ? 'NONDOC' : 'GENERAL', domestic_ref_no: '', items: [{ item_name: '', quantity: 1, unit_price: 0, currency: 'USD', item_packing_unit: DEFAULT_PACKING_UNIT, country_origin: defaultCountryOrigin }] })}
                      className="px-3 py-1 text-xs"
                    >
                      <Plus size={14} /> 패키지 추가
                    </ZenButton>
                  </div>

                  <div className="space-y-6">
                    {packageFields.map((pkg, i) => (
                      <motion.div 
                        key={pkg.id} 
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between absolute -top-3 left-4">
                          <ZenBadge variant="info" className="px-3 py-1 shadow-sm border border-white">PKG #{i + 1}</ZenBadge>
                          {isPackageMeasured(i) && (
                            <ZenBadge variant="warning" className="px-3 py-1 shadow-sm border border-white ml-1">
                              <Lock size={10} className="inline mr-0.5" /> 실측 완료
                            </ZenBadge>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removePackage(i)}
                          disabled={packageFields.length === 1}
                          className="absolute top-2 right-2 p-1.5 text-rose-300 hover:text-rose-500 transition-colors disabled:opacity-0"
                        >
                          <Trash2 size={16} />
                        </button>

                        {/* REQ-07/J: Row 1 — 화물구분 / UNIT·CONTENT(통합) / COUNT / LOCAL TRACKING NO */}
                        <div className="grid grid-cols-12 gap-2 mt-4 items-end">
                          <div className="col-span-3">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">화물 구분</label>
                            <select
                              {...register(`packages.${i}.special_cargo_type`)}
                              className="w-full text-[11px] h-9 bg-slate-50 border border-slate-100 rounded-lg px-2 outline-none focus:ring-1 focus:ring-blue-100"
                            >
                              <option value="NONE">일반</option>
                              <option value="DANGEROUS">위험물</option>
                              <option value="FROZEN">냉동/냉장</option>
                              <option value="VALUABLE">고가품</option>
                              <option value="USED">중고품</option>
                            </select>
                          </div>
                          <div className="col-span-3">
                            {transportMode === 'UPS' ? (
                              <>
                                <label className="text-[9px] font-bold text-slate-400">CONTENT <span className="text-rose-500">*</span></label>
                                <select {...register(`packages.${i}.content_type`)} className="w-full text-[11px] h-9 bg-slate-50 border border-slate-100 rounded-lg px-2 outline-none focus:ring-1 focus:ring-blue-100">
                                  <option value="NONDOC">NONDOC</option>
                                  <option value="DOC">DOC</option>
                                </select>
                              </>
                            ) : (
                              <>
                                <label className="text-[9px] font-bold text-slate-400">UNIT <span className="text-rose-500">*</span></label>
                                <select {...register(`packages.${i}.packing_unit`)} className="w-full text-[11px] h-9 bg-slate-50 border border-slate-100 rounded-lg px-1 outline-none focus:ring-1 focus:ring-blue-100">
                                  <option value="BOX">BOX</option><option value="PLT">PLT</option><option value="CRT">CRT</option>
                                </select>
                              </>
                            )}
                          </div>
                          <div className="col-span-3">
                            <label className="text-[9px] font-bold text-slate-400">COUNT</label>
                            <ZenInput type="number" disabled={isPackageMeasured(i)} {...register(`packages.${i}.packing_count`, { valueAsNumber: true })} className={`py-2 text-xs ${isPackageMeasured(i) ? 'opacity-40 bg-slate-100' : ''}`} />
                          </div>
                          <div className="col-span-3">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                              LOCAL TRACKING NO <span className="text-[8px] text-slate-300">(택배운송장)</span>
                            </label>
                            <ZenInput
                              placeholder="지역 택배 운송장번호 입력 (선택)"
                              disabled={watch('delivery_method') === 'PICKUP'}
                              {...register(`packages.${i}.domestic_ref_no`)}
                              className={`py-2 text-xs ${watch('delivery_method') === 'PICKUP' ? 'opacity-40 bg-slate-100' : ''}`}
                            />
                          </div>
                        </div>

                        {/* REQ-07/J: Row 2 — 치수 L/W/H + WEIGHT */}
                        <div className="grid grid-cols-12 gap-2 mt-2 items-end">
                          <div className="col-span-9">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Dimensions (L/W/H) <span className="text-[8px] text-slate-300 ml-1">cm</span></label>
                            <div className="grid grid-cols-3 gap-1 relative">
                              {(() => {
                                const isDoc = watch(`packages.${i}.content_type`) === 'DOC';
                                const isMeasured = isPackageMeasured(i);
                                const dimDisabled = isDoc || isMeasured;
                                const dimClass = `${dimDisabled ? 'opacity-40 bg-slate-100' : ''}`;
                                return (
                                  <>
                                    <div className="relative">
                                      <ZenInput type="number" placeholder="L" disabled={dimDisabled} {...register(`packages.${i}.length`, { valueAsNumber: true })} className={`py-2 text-xs pr-4 ${dimClass}`} />
                                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] text-slate-300 font-bold">L</span>
                                    </div>
                                    <div className="relative">
                                      <ZenInput type="number" placeholder="W" disabled={dimDisabled} {...register(`packages.${i}.width`, { valueAsNumber: true })} className={`py-2 text-xs pr-4 ${dimClass}`} />
                                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] text-slate-300 font-bold">W</span>
                                    </div>
                                    <div className="relative">
                                      <ZenInput type="number" placeholder="H" disabled={dimDisabled} {...register(`packages.${i}.height`, { valueAsNumber: true })} className={`py-2 text-xs pr-4 ${dimClass}`} />
                                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] text-slate-300 font-bold">H</span>
                                    </div>
                                  </>
                                );
                              })()}
                            </div>
                          </div>
                          <div className="col-span-3">
                            <label className="text-[9px] font-bold text-slate-400">WEIGHT <span className="text-rose-500">*</span> <span className="text-[8px] text-slate-300">kg</span></label>
                            <div className="relative">
                              <ZenInput type="number" step="0.01" disabled={isPackageMeasured(i)} {...register(`packages.${i}.gross_weight`, { valueAsNumber: true })} className={`py-2 text-xs pr-6 ${isPackageMeasured(i) ? 'opacity-40 bg-slate-100' : ''}`} />
                              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-300 font-bold">kg</span>
                            </div>
                          </div>
                        </div>

                        {/* 📦 Nested Items for this Package */}
                        <NestedItems 
                          nestIndex={i}
                          control={control}
                          register={register}
                          errors={errors}
                          t={t}
                          isUps={transportMode === 'UPS'}
                          hsLookupLoadingMap={hsLookupLoadingMap}
                          hsLookupResultMap={hsLookupResultMap}
                          onItemNameBlur={(k) => handleItemNameBlur(i, k)}
                          onAcceptHsLookup={(k) => handleAcceptHsLookup(i, k)}
                          defaultCountryOrigin={defaultCountryOrigin}
                          countryOriginOptions={countryOriginOptions}
                        />
                      </motion.div>
                    ))}
                  </div>

                  {/* 🚚 UPS Freight Estimate (inside packages section, ISS300) */}
                  {transportMode === 'UPS' && (
                    <div className="mt-6 p-4 bg-blue-50/30 border border-blue-100 rounded-2xl">
                      <h4 className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-2 uppercase tracking-wide">
                        <Truck size={14} className="text-blue-500" /> UPS 서비스
                      </h4>
                      <UpsFreightEstimateSection
                        shipperOrgId={affiliation?.orgId ?? null}
                        destCountryCode={watch('recipient_country_code') || undefined}
                        destStateProvince={watch('recipient_state_province') || undefined}
                        packages={watchedPackages || []}
                        selectedProductId={upsProductId}
                        selectedIncoterms={watch('incoterms')}
                        onProductChange={(id, code) => { setUpsProductId(id); setValue('ups_product_code', code); }}
                        onIncotermsChange={(value) => setValue('incoterms', value)}
                        onEstimateChange={setUpsEstimate}
                      />
                    </div>
                  )}

                  {/* 📊 Aggregated Stats (Live) */}
                  <div className="mt-8 flex justify-between items-center px-6 py-4 bg-slate-900 rounded-3xl text-white shadow-2xl ring-1 ring-white/10">
                    <span className="text-xs font-bold text-slate-500 tracking-widest">SHIPMENT SUMMARY</span>
                    <div className="flex gap-10 items-center">
                      <div className="text-right">
                        <p className="text-[9px] text-slate-500 font-bold tracking-tight mb-0.5">TOTAL WEIGHT</p>
                        <p className="text-xl font-black">{totals.weight.toFixed(2)}<span className="text-[10px] text-slate-500 ml-1">KG</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] text-slate-500 font-bold tracking-tight mb-0.5">TOTAL VOLUME</p>
                        <p className="text-xl font-black">{totals.volume.toFixed(4)}<span className="text-[10px] text-slate-500 ml-1">CBM</span></p>
                      </div>
                      {transportMode === 'UPS' && upsEstimate && upsEstimateAmount != null && (
                        <div className="text-right">
                          <p className="text-[9px] text-blue-400 font-bold tracking-tight mb-0.5">UPS 예상운임</p>
                          <p className="text-xl font-black text-blue-300">{new Intl.NumberFormat('ko-KR', { style: 'currency', currency: upsEstimate.platform.currency || 'USD' }).format(upsEstimateAmount)}</p>
                        </div>
                      )}
                      {transportMode === 'UPS' && <ItemsTotalSummary packages={watchedPackages || []} className="text-right" />}
                    </div>
                  </div>
                </ZenCard>

                {/* 📝 Remarks / Special Instructions */}
                <ZenCard className="p-4 border-slate-200">
                  <h4 className="text-xs font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wide">
                    <AlertCircle size={14} className="text-slate-400" /> {t('description')}
                  </h4>
                  <textarea 
                    {...register('description')}
                    className="w-full text-xs p-3 border border-slate-200 rounded-xl bg-white resize-none h-24 outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="Ex) 배송 시 경비실에 맡겨주세요. / 특정 시간대 배송 요망 등"
                  />
                </ZenCard>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <ZenCard className="p-6">
                {transportMode === 'UPS' ? (
                  <>
                    <h3 className="text-base font-black text-slate-800 mb-2 flex items-center gap-2">
                      <PackageCheck size={18} className="text-brand-600" /> UPS 서비스 선택
                    </h3>
                    <p className="text-xs text-slate-500 mb-6">
                      UPS Direct 운송에 사용할 서비스 종류를 선택해주세요.
                    </p>
                    <UpsServiceSelector control={control} register={register} />
                  </>
                ) : (
                  <>
                    <h3 className="text-base font-black text-slate-800 mb-2 flex items-center gap-2">
                      <Layers size={18} className="text-blue-500" /> 배송 서비스 조합 선택
                    </h3>
                    <p className="text-xs text-slate-500 mb-6">
                      화물의 운송 모드({(transportMode as string) === 'SEA' ? '해상' : (transportMode as string) === 'AIR' ? '항공' : (transportMode as string) === 'EXP' ? '특송' : (transportMode as string) === 'UPS' ? 'UPS Direct' : '육상'})에 따라 제공되는 서비스 조합 중 원하시는 방식을 선택해주세요.
                    </p>
                  </>
                )}

                {transportMode !== 'UPS' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {availableCombinations.map((combo) => {
                      const isSelected = selectedCombination === combo.code;
                      return (
                      <button
                        key={combo.code}
                        type="button"
                        onClick={() => setSelectedCombination(combo.code)}
                        className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between h-40 ${isSelected ? 'bg-blue-50/50 border-blue-500 ring-2 ring-blue-100 shadow-md' : 'bg-white border-slate-200 hover:bg-slate-50/50'}`}
                      >
                        <div className="w-full">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm text-slate-800">{combo.label}</span>
                            <ZenBadge variant={isSelected ? "success" : "info"} className="text-[10px]">
                              {combo.mode}
                            </ZenBadge>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed">{combo.desc}</p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {combo.services.map((svc, idx) => (
                            <span key={idx} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-bold">
                              {svc}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              </ZenCard>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Warning Banner if 0 rates for any required service */}
              {hasZeroRatesForRequiredService && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-rose-800 shadow-sm">
                  <AlertCircle className="text-rose-500 shrink-0 mt-0.5" size={18} />
                  <div>
                    <h4 className="text-sm font-bold mb-1">이용 불가 서비스 감지</h4>
                    <p className="text-xs text-rose-600">
                      선택하신 서비스 조합의 일부 서비스에 등록된 비용 정보가 없습니다. 다른 서비스 조합을 선택하거나 플랫폼 운영자에게 요율 정보 추가를 문의하세요.
                    </p>
                  </div>
                </div>
              )}

              {/* Show Rates error if any */}
              {ratesError && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-rose-800">
                  <p className="text-xs">{ratesError}</p>
                </div>
              )}

              {/* Required Services and Rate Selection */}
              <div className="space-y-4">
                {requiredServices.map((service) => {
                  const rates = availableRates?.[service.key as keyof AvailableServiceRates] || [];
                  const selected = selectedRates[service.key];

                  return (
                    <ZenCard key={service.key} className="p-5">
                      <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
                        <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                          <CheckCircle2 size={16} className={rates.length > 0 ? "text-emerald-500" : "text-slate-300"} />
                          {service.label}
                        </h4>
                        <ZenBadge variant={rates.length > 0 ? "success" : "danger"} className="text-[10px]">
                          {rates.length > 0 ? `${rates.length}개 요율 사용 가능` : "사용 가능 요율 없음"}
                        </ZenBadge>
                      </div>

                      {rates.length === 0 ? (
                        <div className="p-6 bg-slate-50 rounded-2xl text-center text-rose-500 text-xs font-bold border border-rose-100">
                          해당 서비스에 등록된 비용 정보가 없습니다.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-slate-100 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                <th className="pb-3 w-10">선택</th>
                                <th className="pb-3">제공사명</th>
                                <th className="pb-3 text-right">예상 비용</th>
                                <th className="pb-3 text-right">소요일</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                              {rates.map((rate: any) => {
                                const isRateSelected = selected?.id === rate.id;
                                return (
                                  <tr
                                    key={rate.id}
                                    onClick={() => setSelectedRates(prev => ({ ...prev, [service.key]: rate }))}
                                    className={`hover:bg-slate-50/50 cursor-pointer transition-colors ${isRateSelected ? 'bg-blue-50/30' : ''}`}
                                  >
                                    <td className="py-3">
                                      <input
                                        type="radio"
                                        name={service.key}
                                        checked={isRateSelected}
                                        onChange={() => {}} // handled by row onClick
                                        className="text-blue-600 focus:ring-blue-500"
                                      />
                                    </td>
                                    <td className="py-3 font-bold">{rate.orgName || rate.carrierName}</td>
                                    <td className="py-3 text-right font-black text-blue-600">
                                      {new Intl.NumberFormat('en-US', { style: 'currency', currency: rate.currency || 'USD' }).format(rate.estimatedCost)}
                                    </td>
                                    <td className="py-3 text-right text-slate-500">
                                      {rate.transitDays ? `${rate.transitDays}일` : '—'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </ZenCard>
                  );
                })}
              </div>

              {/* Order Services Total Summary */}
              {!hasZeroRatesForRequiredService && isAllRatesSelected && (() => {
                const toBase = (amount: number, currency: string): number => {
                  const from = currency.toUpperCase();
                  const to = baseCurrency;
                  if (from === to) return amount;
                  if (to === 'KRW' && from === 'USD') return amount * usdKrwRate;
                  if (to === 'USD' && from === 'KRW') return amount / usdKrwRate;
                  return amount;
                };

                const totalBase = requiredServices.reduce((sum, service) => {
                  const rate = selectedRates[service.key];
                  if (!rate) return sum;
                  return sum + toBase(rate.estimatedCost || 0, rate.currency || 'USD');
                }, 0);

                const hasMixed = requiredServices.some(
                  s => (selectedRates[s.key]?.currency || 'USD').toUpperCase() !== baseCurrency
                );

                const breakdown = requiredServices
                  .map(service => {
                    const rate = selectedRates[service.key];
                    if (!rate) return null;
                    const cur = (rate.currency || 'USD').toUpperCase();
                    const formatted = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: cur }).format(rate.estimatedCost || 0);
                    return `${service.label}: ${formatted}`;
                  })
                  .filter(Boolean);

                const rateLabel = baseCurrency === 'KRW'
                  ? `USD 1 = ₩${usdKrwRate.toLocaleString('ko-KR')}`
                  : `₩1 = $${(1 / usdKrwRate).toFixed(6)}`;

                return (
                  <div className="mt-8 px-6 py-4 bg-slate-900 rounded-3xl text-white shadow-2xl ring-1 ring-white/10">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-bold text-slate-500 tracking-widest text-indigo-400">TOTAL ESTIMATED SERVICES COST</span>
                        {hasMixed && (
                          <p className="text-[10px] text-amber-400 mt-1">환율 적용: {rateLabel}</p>
                        )}
                      </div>
                      <p className="text-2xl font-black text-indigo-400 leading-none">
                        {new Intl.NumberFormat('ko-KR', { style: 'currency', currency: baseCurrency }).format(totalBase)}
                      </p>
                    </div>
                    {hasMixed && breakdown.length > 1 && (
                      <div className="mt-3 pt-3 border-t border-slate-700 flex gap-4 flex-wrap">
                        {breakdown.map((line, idx) => (
                          <span key={idx} className="text-[10px] text-slate-500">{line}</span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Navigation Buttons */}
        <div className="flex justify-between items-center pt-8 border-t border-slate-100">
          <div>
            {step > 1 && (
              <ZenButton
                type="button"
                variant="glass"
                onClick={() => setStep((prev) => (prev - 1) as any)}
                className="px-6 py-2 text-xs font-bold rounded-xl"
              >
                이전 단계
              </ZenButton>
            )}
          </div>
          <div>
            {step === 1 && transportMode === 'UPS' && (
              <ZenButton
                type="button"
                onClick={handleUpsDirectSubmit}
                className="px-8 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-lg"
              >
                <Save size={14} className="mr-1 inline" /> 오더 등록
              </ZenButton>
            )}
            {step === 1 && transportMode !== 'UPS' && (
              <ZenButton
                type="button"
                onClick={handleNextToStep2}
                className="px-8 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-lg"
              >
                다음 단계 (서비스 선택) <ChevronRight size={14} className="ml-1 inline" />
              </ZenButton>
            )}
            {step === 2 && (
              <ZenButton
                type="button"
                onClick={handleGoToStep3}
                loading={ratesLoading}
                className="px-8 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-lg"
              >
                다음 단계 (요율 확인) <ChevronRight size={14} className="ml-1 inline" />
              </ZenButton>
            )}
            {step === 3 && (
              <ZenButton
                type="submit"
                loading={isSubmitting}
                disabled={hasZeroRatesForRequiredService || !isAllRatesSelected}
                className="px-8 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                <Save size={16} className="mr-2 inline" /> {t('submit')}
              </ZenButton>
            )}
          </div>
        </div>
      </form>
    </>
  );
};
