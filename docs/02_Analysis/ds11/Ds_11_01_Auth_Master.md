## 1. 인증 및 세션 (Authentication)
사용자 인증 및 초기 세션 처리를 담당합니다.
- **Path**: `src/app/[locale]/(auth)/login/actions.ts`

### login(formData)
- **설명**: 이메일/비밀번호 기반 로그인 처리 및 세션 쿠키 설정
- **Input**: `FormData` (email, password)
- **Output**: `Promise<{ success: boolean, error?: string }>`

### signup(formData, locale)
- **설명**: 신규 사용자(화주/파트너) 가입 요청 처리. **TASK-B-427**: 개인·법인 신규는 가입 주소(8필드)를 필수로 받으며, `signUp` 호출 전 공용 규칙(`validateSignupAddress`)으로 검증해 미비하면 거부한다(합류는 주소 미입력). 성공 후 개인은 `zen_profiles`, 법인 신규는 `zen_organizations`에 주소를 저장하고, 저장 실패 시 로그 후 `addressSaved: false`를 반환한다(가입은 완료 — 클라이언트가 「내 정보에서 주소를 입력해 주세요」를 알린다).
- **Input**: `FormData`, `locale` (default: 'ko') — 주소 필드: `country_code, state_province, city, address, address_detail, zipcode, address_english, address_detail_english`
- **Output**: `Promise<{ success: boolean; error?: string; addressSaved?: boolean }>`

### canManageCorporate()
- **설명**: 호출자가 「법인 관리」(법인 정보·주소) 화면의 수정 권한을 가질지 조회한다 (권한 기준은 현행 법인정보 관리 허용 역할과 동일, TASK-B-427의 「내 정보」 법인 주소 읽기 전용 표시의 링크 조건)
- **Output**: `Promise<boolean>`

---

## 2. 마스터 데이터 (Master Data)
플랫폼의 기초가 되는 지리, 조직, 코드 정보를 관리합니다.
- **Path**: `src/app/actions/master.ts`

### getPorts()
- **설명**: 전 세계 항구/공항(ZEN_PORTS) 리스트 조회
- **Output**: `Promise<Port[]>`

### upsertPort(payload)
- **설명**: 항구 정보 추가 또는 수정 (Admin 전용)
- **Input**: `Partial<Port>`

### getNations()
- **설명**: 국가 코드 및 지역 정보 리스트 조회
- **Output**: `Promise<Nation[]>`

### getOrganizations()
- **설명**: 화주, 파트너사 등 등록된 모든 조직 정보 조회
- **Output**: `Promise<Organization[]>`

### getAirlines()
- **설명**: 등록된 항공사 마스터 정보 조회
- **Output**: `Promise<Airline[]>`

### getCommonCodesByGroup(groupCode)
- **설명**: 특정 그룹에 속한 공통 코드 리스트 조회 (예: 'PACKING_UNIT', 'TRANS_MODE')
- **Input**: `string`

### upsertCommonCode(payload) / deleteCommonCode(id)
- **설명**: 공통 코드 관리 (Admin 전용)

### getCurrentUserAffiliation()
- **설명**: 현재 로그인한 사용자의 소속 조직·권한·주소 정보 조회. **TASK-B-427**: 개인 계정은 자기 프로필 주소(`personalAddress`), 조직 계정은 조직 주소 + 영문 주소(`orgAddressEnglish`, `orgAddressDetailEnglish`)를 함께 돌려준다 — 오더 등록 「내 정보 사용」 자동채움이 채우는 값의 원천이다.
- **Output**: `Promise<{ userId, userName, userEmail, userPhone, role, orgId, orgName, orgAddress, orgBizNo, orgCountryCode, orgStateProvince, orgCity, orgAddressStreet, orgAddressDetail, orgZipcode, orgAddressEnglish, orgAddressDetailEnglish, personalAddress, isIndividual, dummyIndividualId }>`

---

