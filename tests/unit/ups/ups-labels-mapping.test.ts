import { describe, it, expect } from 'vitest';
import {
  determineOrderCargotype,
  buildCargovolume,
  buildInvoiceFromItems,
  resolveShipperStreet,
  resolveShxkUnitCode,
  buildCreateOrderPayload,
} from '@/lib/ups/label-mapping';
import { validateShxkPayload, type ShxkPayloadShape } from '@/lib/shxk/validate-payload';

describe('UPS Labels Mapping Functions', () => {
  describe('determineOrderCargotype', () => {
    it('all DOC packages → cargotype=D, mailCargoType=3', () => {
      const pkgs = [{ content_type: 'DOC' }, { content_type: 'DOC' }];
      const result = determineOrderCargotype(pkgs as any);
      expect(result.cargotype).toBe('D');
      expect(result.mailCargoType).toBe('3');
    });

    it('mixed DOC/NONDOC → cargotype=W, mailCargoType=4', () => {
      const pkgs = [{ content_type: 'DOC' }, { content_type: 'NONDOC' }];
      const result = determineOrderCargotype(pkgs as any);
      expect(result.cargotype).toBe('W');
      expect(result.mailCargoType).toBe('4');
    });

    it('all NONDOC → cargotype=W, mailCargoType=4', () => {
      const pkgs = [{ content_type: 'NONDOC' }, { content_type: 'GENERAL' }];
      const result = determineOrderCargotype(pkgs as any);
      expect(result.cargotype).toBe('W');
      expect(result.mailCargoType).toBe('4');
    });

    it('empty packages → cargotype=W, mailCargoType=4 (보수적 기본값)', () => {
      const result = determineOrderCargotype([]);
      expect(result.cargotype).toBe('W');
      expect(result.mailCargoType).toBe('4');
    });
  });

  describe('buildCargovolume', () => {
    it('maps package dimensions correctly with pkg.id as child_number (hyphens stripped)', () => {
      const pkgs = [
        { id: 'pkg-uuid-001', length: 30, width: 20, height: 10, gross_weight: 5 },
        { id: 'pkg-uuid-002', length: 40, width: 30, height: 20, gross_weight: 8 },
      ];
      const result = buildCargovolume(pkgs as any);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        child_number: 'pkguuid001', involume_length: 30, involume_width: 20,
        involume_height: 10, involume_grossweight: 5,
      });
      expect(result[1]).toEqual({
        child_number: 'pkguuid002', involume_length: 40, involume_width: 30,
        involume_height: 20, involume_grossweight: 8,
      });
    });

    it('strips hyphens from real UUID format', () => {
      const pkgs = [{ id: '26d940f6-dcad-4579-b656-9b9982ca8feb', length: 10, width: 10, height: 10, gross_weight: 1 }];
      const result = buildCargovolume(pkgs as any);
      expect(result[0].child_number).toBe('26d940f6dcad4579b6569b9982ca8feb');
    });

    it('handles empty packages', () => {
      expect(buildCargovolume([])).toEqual([]);
    });

    it('defaults missing dimensions to 0 and uses empty string for missing id', () => {
      const result = buildCargovolume([{}] as any);
      expect(result[0]).toEqual({
        child_number: '', involume_length: 0, involume_width: 0,
        involume_height: 0, involume_grossweight: 0,
      });
    });
  });

  describe('resolveShxkUnitCode', () => {
    it('EA → EA (TASK-B-337: 변환 없음)', () => {
      expect(resolveShxkUnitCode('EA')).toBe('EA');
    });

    it('PCS → PCS (TASK-B-337: 변환 없음)', () => {
      expect(resolveShxkUnitCode('PCS')).toBe('PCS');
    });

    it('SET → SET', () => {
      expect(resolveShxkUnitCode('SET')).toBe('SET');
    });

    it('MTR → MTR', () => {
      expect(resolveShxkUnitCode('MTR')).toBe('MTR');
    });

    it('YDS → YDS (TASK-B-337: 신규 지원)', () => {
      expect(resolveShxkUnitCode('YDS')).toBe('YDS');
    });

    it('KG → KG (TASK-B-337: 신규 지원)', () => {
      expect(resolveShxkUnitCode('KG')).toBe('KG');
    });

    it('빈 문자열 → PCE (기본값)', () => {
      expect(resolveShxkUnitCode('')).toBe('PCE');
    });

    it('미지값 XYZ → PCE (기본값 폴백)', () => {
      expect(resolveShxkUnitCode('XYZ')).toBe('PCE');
    });

    it('소문자 ea → EA (대소문자 무시, TASK-B-337: 변환 없음)', () => {
      expect(resolveShxkUnitCode('ea')).toBe('EA');
    });
  });

  describe('buildInvoiceFromItems', () => {
    it('collects items from all packages', () => {
      const pkgs = [
        { items: [{ item_name: 'Widget', quantity: 2, unit_price: 10, sku_code: 'W001', item_packing_unit: 'EA' }] },
        { items: [{ item_name: 'Gadget', quantity: 1, unit_price: 50, hs_code: '8471', item_packing_unit: 'MTR' }] },
      ];
      const result = buildInvoiceFromItems(pkgs as any);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ invoice_enname: 'Widget', invoice_quantity: '2', invoice_unitcharge: '10', sku: 'W001', unit_code: 'EA' });
      expect(result[1]).toMatchObject({ invoice_enname: 'Gadget', invoice_quantity: '1', invoice_unitcharge: '50', hs_code: '8471', unit_code: 'MTR' });
    });

    it('item_packing_unit을 unit_code로 변환해 반환한다 (TASK-B-337: EA는 그대로)', () => {
      const packages = [{ items: [{ item_name: 'Jeans', quantity: 1, unit_price: 10, item_packing_unit: 'EA' }] }];
      const result = buildInvoiceFromItems(packages);
      expect(result[0].unit_code).toBe('EA');
    });

    it('item_packing_unit 없으면 PCE 기본값', () => {
      const packages = [{ items: [{ item_name: 'Shirt', quantity: 1, unit_price: 20 }] }];
      const result = buildInvoiceFromItems(packages);
      expect(result[0].unit_code).toBe('PCE');
    });

    it('returns fallback when no items', () => {
      const result = buildInvoiceFromItems([{ items: [] }] as any);
      expect(result).toEqual([{ invoice_enname: 'General Merchandise', invoice_quantity: '1', invoice_unitcharge: '1.00', invoice_currencycode: 'USD', unit_code: 'PCE', country_origin: 'KOR' }]);
    });

    it('handles packages with no items field', () => {
      const result = buildInvoiceFromItems([{}] as any);
      expect(result).toEqual([{ invoice_enname: 'General Merchandise', invoice_quantity: '1', invoice_unitcharge: '1.00', invoice_currencycode: 'USD', unit_code: 'PCE', country_origin: 'KOR' }]);
    });
  });

  describe('resolveShipperStreet', () => {
    it('우선순위: org address_english > org address > order shipper_address', () => {
      const order = { shipper_address: 'Fallback Street' };
      const org = { address_english: 'English Address', address: 'Korean Address' };
      expect(resolveShipperStreet(order as any, org as any)).toBe('English Address');
    });

    it('org address_english 없으면 org address 사용', () => {
      const order = { shipper_address: 'Fallback Street' };
      const org = { address: 'Korean Address' };
      expect(resolveShipperStreet(order as any, org as any)).toBe('Korean Address');
    });

    it('org 없으면 order.shipper_address 사용', () => {
      const order = { shipper_address: 'Order Street' };
      expect(resolveShipperStreet(order as any, undefined)).toBe('Order Street');
    });

    it('address + address_detail 조합 (TASK-B-325: 상세주소가 앞)', () => {
      const org = { address_english: 'Main St', address_detail_english: 'Unit 101' };
      expect(resolveShipperStreet({} as any, org as any)).toBe('Unit 101, Main St');
    });
  });

  describe('buildCreateOrderPayload', () => {
    const sampleOrder = {
      order_no: 'ORD-001',
      shipper_contact_name: 'Shipper Kim',
      shipper_country_code: 'KR',
      shipper_state_province: 'Seoul',
      shipper_city: 'Mapo-gu',
      shipper_zipcode: '04515',
      shipper_contact_phone: '02-1234-5678',
      recipient_name: 'John Doe',
      recipient_country_code: 'US',
      recipient_state_province: 'CA',
      recipient_city: 'Los Angeles',
      recipient_address: '123 Main St',
      recipient_address_local: '',
      recipient_zipcode: '90001',
      recipient_phone: '213-555-0100',
      recipient_email: 'john@example.com',
      recipient_pccc: '123456',
      shipper_org: null,
    };

    const samplePackages = [
      {
        id: 'pkg-1',
        length: 30, width: 20, height: 10,
        gross_weight: 5,
        physical_box_count: 2,
        content_type: 'NONDOC',
        items: [{ item_name: 'Widget', quantity: 1, unit_price: 100 }],
      },
    ];

    const shipperDefaults = { name: 'SNTL Korea Co Ltd', country: 'KR', company: 'TEST SHIPPER CO' };

    it('필수 필드가 올바르게 매핑되는지 검증', () => {
      const result = buildCreateOrderPayload('SHP-CODE', sampleOrder as any, 'US', samplePackages as any, shipperDefaults);

      expect(result.reference_no).toBe('ORD001');
      expect(result.shipping_method).toBe('SHP-CODE');
      expect(result.order_status).toBe('P');
      expect(result.order_pieces).toBe(2);
      expect(result.order_weight).toBe(5);

      // TASK-B-341 (Issue #1261): shipper_name은 화면 "화주명"(order.shipper_name → shipper_org.name → defaults)이며
      // 담당자명(shipper_contact_name)이 아니다. 이 픽스처는 shipper_name·shipper_org 모두 없음 → 기본값.
      // TASK-B-397 (Issue #1552): shipper_company는 환경변수 값(테스트 더미)을 전송한다.
      expect((result.shipper as any).shipper_name).toBe('SNTL Korea Co Ltd');
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
      expect((result.shipper as any).shipper_countrycode).toBe('KR');

      expect((result.consignee as any).consignee_name).toBe('John Doe');
      expect((result.consignee as any).consignee_countrycode).toBe('US');
      expect((result.consignee as any).consignee_province).toBe('CA');
      expect((result.consignee as any).consignee_email).toBe('john@example.com');
      expect((result.consignee as any).consignee_tariff).toBe('123456');

      expect(result.cargotype).toBe('W');
      expect(result.mail_cargo_type).toBe('4');
      expect((result.cargovolume as any[])).toHaveLength(1);
      expect((result.invoice as any[])).toHaveLength(1);
    });

    it('shipperDefaults 폴백 동작 검증 (화주명·조직명·국가코드가 없을 때)', () => {
      // TASK-B-341 (Issue #1261): shipper_name은 담당자명이 아니라 "화주명" 폴백 체인을 따른다.
      const orderNoContact = { ...sampleOrder, shipper_contact_name: '', shipper_country_code: '' };
      const result = buildCreateOrderPayload('SHP-CODE', orderNoContact as any, 'US', samplePackages as any, shipperDefaults);

      expect((result.shipper as any).shipper_name).toBe('SNTL Korea Co Ltd');
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
      expect((result.shipper as any).shipper_countrycode).toBe('KR');
    });

    // TASK-B-346 (Issue #1278): consignee_name에 테스트용 폴백을 넣지 않는다.
    // 성명이 비면 buildCreateOrderPayload()는 빈 문자열을 만들고,
    // validateShxkPayload()가 '수취인 성명 누락' 단일 오류로 SHXK 호출을 차단한다.
    describe('TASK-B-346: consignee_name 폴백 제거', () => {
      const orderWithShipperAddress = {
        ...sampleOrder,
        shipper_address: '123 Zenith St',
      };
      const packagesWithHsCode = [
        {
          ...samplePackages[0],
          items: [{ item_name: 'Widget', quantity: 1, unit_price: 100, hs_code: '8471300000' }],
        },
      ];

      it('recipient_name 없으면 consignee_name은 빈 문자열 (폴백 없음)', () => {
        const orderNoName = { ...orderWithShipperAddress, recipient_name: '' };
        const result = buildCreateOrderPayload('SHP-CODE', orderNoName as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect((result.consignee as any).consignee_name).toBe('');
      });

      it('recipient_name 없으면 validateShxkPayload가 "수취인 성명 누락" 단일 오류로 차단', () => {
        const orderNoName = { ...orderWithShipperAddress, recipient_name: '' };
        const result = buildCreateOrderPayload('SHP-CODE', orderNoName as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect(validateShxkPayload(result as unknown as ShxkPayloadShape)).toEqual(['수취인 성명 누락']);
      });

      it('recipient_name 있으면 consignee_name 그대로 전송 + 사전검증 통과', () => {
        const result = buildCreateOrderPayload('SHP-CODE', orderWithShipperAddress as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect((result.consignee as any).consignee_name).toBe('John Doe');
        expect(validateShxkPayload(result as unknown as ShxkPayloadShape)).toEqual([]);
      });
    });

    // TASK-B-346 PR② (Issue #1278): 수하인 회사명 → SHXK consignee_company.
    //   입력이 있을 때만 키를 만들고(빈 값이면 키 자체 생략), 전송 시점에 쉼표를 공백으로 치환한다.
    describe('TASK-B-346 PR②: consignee_company 매핑', () => {
      const orderWithShipperAddress = {
        ...sampleOrder,
        shipper_address: '123 Zenith St',
      };
      const packagesWithHsCode = [
        {
          ...samplePackages[0],
          items: [{ item_name: 'Widget', quantity: 1, unit_price: 100, hs_code: '8471300000' }],
        },
      ];

      it('recipient_company 있으면 consignee_company로 전송 + 사전검증 통과', () => {
        const order = { ...orderWithShipperAddress, recipient_company: 'Acme Trading Co' };
        const result = buildCreateOrderPayload('SHP-CODE', order as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect((result.consignee as any).consignee_company).toBe('Acme Trading Co');
        expect(validateShxkPayload(result as unknown as ShxkPayloadShape)).toEqual([]);
      });

      it('recipient_company 없으면 consignee_company 키 자체가 없다', () => {
        const result = buildCreateOrderPayload('SHP-CODE', orderWithShipperAddress as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect(result.consignee as any).not.toHaveProperty('consignee_company');
      });

      it('recipient_company 빈 문자열이면 consignee_company 키 자체가 없다', () => {
        const order = { ...orderWithShipperAddress, recipient_company: '' };
        const result = buildCreateOrderPayload('SHP-CODE', order as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect(result.consignee as any).not.toHaveProperty('consignee_company');
      });

      it('recipient_company 쉼표 포함 → 전송 시 공백으로 치환', () => {
        const order = { ...orderWithShipperAddress, recipient_company: 'Acme, Inc.' };
        const result = buildCreateOrderPayload('SHP-CODE', order as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect((result.consignee as any).consignee_company).toBe('Acme Inc.');
      });

      // TASK-B-346 PR③ (Issue #1278): 공백만 있는 회사명("  ")은 trim 후 빈 값 → 키 자체 생략.
      it('recipient_company 공백만("  ")이면 consignee_company 키 자체가 없다 (PR③)', () => {
        const order = { ...orderWithShipperAddress, recipient_company: '  ' };
        const result = buildCreateOrderPayload('SHP-CODE', order as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect(result.consignee as any).not.toHaveProperty('consignee_company');
      });

      it('recipient_company 앞뒤 공백은 trim되어 전송된다 (PR③)', () => {
        const order = { ...orderWithShipperAddress, recipient_company: '  Acme Trading Co  ' };
        const result = buildCreateOrderPayload('SHP-CODE', order as any, 'US', packagesWithHsCode as any, shipperDefaults);

        expect((result.consignee as any).consignee_company).toBe('Acme Trading Co');
      });
    });

    it('recipient_address_local 있으면 street에 괄호 추가', () => {
      const orderWithLocal = { ...sampleOrder, recipient_address_local: '서울시 강남구' };
      const result = buildCreateOrderPayload('SHP-CODE', orderWithLocal as any, 'US', samplePackages as any, shipperDefaults);

      expect((result.consignee as any).consignee_street).toBe('123 Main St (서울시 강남구)');
    });

    it('빈 packages → cargotype=W, invoice fallback, pieces=0, weight=0', () => {
      const result = buildCreateOrderPayload('SHP-CODE', sampleOrder as any, 'US', [], shipperDefaults);

      expect(result.cargotype).toBe('W');
      expect(result.order_pieces).toBe(0);
      expect(result.order_weight).toBe(0);
      expect((result.invoice as any[])).toEqual([{ invoice_enname: 'General Merchandise', invoice_quantity: '1', invoice_unitcharge: '1.00', invoice_currencycode: 'USD', unit_code: 'PCE', country_origin: 'KOR' }]);
    });
  });

  describe('DEF-B-054: shipper_company 필드 (Issue #1067) — TASK-B-397로 재전송', () => {
    const baseOrder = {
      order_no: 'ORD-282',
      shipper_contact_name: 'Shipper Kim',
      shipper_country_code: 'KR',
      shipper_state_province: 'Seoul',
      shipper_city: 'Mapo-gu',
      shipper_zipcode: '04515',
      shipper_contact_phone: '02-1234-5678',
      recipient_name: 'John Doe',
      recipient_country_code: 'US',
      recipient_state_province: 'CA',
      recipient_city: 'Los Angeles',
      recipient_address: '123 Main St',
      recipient_address_local: '',
      recipient_zipcode: '90001',
      recipient_phone: '213-555-0100',
      recipient_email: 'john@example.com',
      recipient_pccc: '123456',
    };
    const defaults = { name: 'SNTL Korea Co Ltd', country: 'KR', company: 'TEST SHIPPER CO' };

    it('shipper_org.name이 있어도 shipper_company는 환경변수 값으로 전송된다 (TASK-B-397 갱신, FXUPS 경로 SHXK 필수 검증 대응)', () => {
      const order = { ...baseOrder, shipper_org: { id: 'org-1', name: 'MASTER AIR', address: 'Seoul' } };
      const result = buildCreateOrderPayload('FXUPS', order as any, 'US', [], defaults);
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
    });

    it('shipper_org가 null이어도 shipper_company는 환경변수 값으로 전송된다 (TASK-B-397 갱신)', () => {
      const order = { ...baseOrder, shipper_org: null };
      const result = buildCreateOrderPayload('FXUPS', order as any, 'US', [], defaults);
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
    });

    it('shipper_org.name이 빈 문자열이어도 shipper_company는 환경변수 값으로 전송된다 (TASK-B-397 갱신)', () => {
      const order = { ...baseOrder, shipper_org: { id: 'org-1', name: '', address: 'Seoul' } };
      const result = buildCreateOrderPayload('FXUPS', order as any, 'US', [], defaults);
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
    });

    it('shipperDefaults.name이 비어있어도 shipper_company는 환경변수 값으로 전송된다 (TASK-B-397 갱신)', () => {
      const order = { ...baseOrder, shipper_org: null };
      const result = buildCreateOrderPayload('FXUPS', order as any, 'US', [], { name: '', country: 'KR', company: 'TEST SHIPPER CO' });
      expect(result.shipper as any).toHaveProperty('shipper_company', 'TEST SHIPPER CO');
    });
  });

  describe('DEF-110: createorder reference_no 하이픈 제거', () => {
    const baseOrder = {
      shipper_contact_name: 'Shipper Kim',
      shipper_country_code: 'KR',
      shipper_state_province: 'Seoul',
      shipper_city: 'Mapo-gu',
      shipper_zipcode: '04515',
      shipper_contact_phone: '02-1234-5678',
      recipient_name: 'John Doe',
      recipient_country_code: 'US',
      recipient_state_province: 'CA',
      recipient_city: 'Los Angeles',
      recipient_address: '123 Main St',
      recipient_address_local: '',
      recipient_zipcode: '90001',
      recipient_phone: '213-555-0100',
      recipient_email: 'john@example.com',
      shipper_org: null,
    };
    const defaults = { name: 'SNTL', country: 'KR', company: 'TEST SHIPPER CO' };

    it('order_no의 하이픈이 제거되어 reference_no에 전달된다', () => {
      const order = { ...baseOrder, order_no: 'ZEN-2026-000001' };
      const result = buildCreateOrderPayload('SHP', order as any, 'US', [], defaults);
      expect(result.reference_no).toBe('ZEN2026000001');
    });

    it('하이픈 없는 order_no는 그대로 전달된다', () => {
      const order = { ...baseOrder, order_no: 'ZEN2026000001' };
      const result = buildCreateOrderPayload('SHP', order as any, 'US', [], defaults);
      expect(result.reference_no).toBe('ZEN2026000001');
    });

    it('실제 ZENITH 주문번호 패턴으로 검증', () => {
      const order = { ...baseOrder, order_no: 'ZEN-2026-000123' };
      const result = buildCreateOrderPayload('SHP', order as any, 'US', [], defaults);
      expect(result.reference_no).toBe('ZEN2026000123');
    });
  });

  describe('DEF-106: province raw code value in buildCreateOrderPayload', () => {
    it('shipper_province는 변환 없이 원본 코드값 그대로 전달', () => {
      const order = {
        order_no: 'ORD-DEF106',
        shipper_country_code: 'JP',
        shipper_state_province: '28',
        recipient_country_code: 'US',
        recipient_state_province: 'CA',
        shipper_contact_name: 'Shipper',
        shipper_city: 'Osaka',
        recipient_name: 'John',
        recipient_city: 'LA',
      };
      const defaults = { name: 'SNTL', country: 'KR', company: 'TEST SHIPPER CO' };
      const result = buildCreateOrderPayload('SHP', order as any, 'US', [], defaults);

      expect((result.shipper as any).shipper_province).toBe('28');
    });

    it('consignee_province는 변환 없이 원본 코드값 그대로 전달', () => {
      const order = {
        order_no: 'ORD-DEF106',
        shipper_country_code: 'KR',
        shipper_state_province: '11',
        recipient_country_code: 'JP',
        recipient_state_province: '13',
        shipper_contact_name: 'Shipper',
        shipper_city: 'Seoul',
        recipient_name: 'Taro',
        recipient_city: 'Tokyo',
      };
      const defaults = { name: 'SNTL', country: 'KR', company: 'TEST SHIPPER CO' };
      const result = buildCreateOrderPayload('SHP', order as any, 'JP', [], defaults);

      expect((result.consignee as any).consignee_province).toBe('13');
    });
  });
});
