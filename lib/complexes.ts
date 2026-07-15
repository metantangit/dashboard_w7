/**
 * 부동산 실거래 조회 단지 — 여기만 고치면 투자 탭 부동산 카드가 바뀝니다.
 * lawd = 시군구 법정동코드 5자리, aptKeywords = 아파트명 포함어, dong = 법정동(동명 구분).
 * naverId = 네이버 부동산 단지번호(가장 정확, m.land.naver.com/complex/info/{id}).
 * naverQuery = naverId 없을 때 매물 검색어(없으면 label). 단지명이 여러 동/차수로 쪼개지면
 *   검색이 애매한 결과 페이지로 빠지므로, 우리 7개는 naverId로 직접 지정한다.
 */
export interface Complex {
  key: string;
  label: string;
  lawd: string;
  aptKeywords: string[];
  dong?: string;
  naverId?: string;
  naverQuery?: string;
}

export const COMPLEXES: Complex[] = [
  { key: "onebailly", label: "래미안 원베일리", lawd: "11650", aptKeywords: ["원베일리"], naverId: "142155" },
  { key: "apgujeong", label: "압구정 현대", lawd: "11680", aptKeywords: ["현대"], dong: "압구정", naverId: "712" },
  { key: "mapo-prestige", label: "마포 프레스티지 자이", lawd: "11440", aptKeywords: ["프레스티지"], naverId: "121608" },
  { key: "l65", label: "청량리역 롯데캐슬 SKY-L65", lawd: "11230", aptKeywords: ["L65"], naverId: "170797" },
  { key: "gyeonghuigung", label: "경희궁자이", lawd: "11110", aptKeywords: ["경희궁자이"], naverId: "109379" },
  { key: "gumcheon-goldpark", label: "금천 롯데캐슬 골드파크", lawd: "11545", aptKeywords: ["롯데캐슬골드파크"], naverId: "109956" },
  { key: "skbukhansan", label: "강북 SK북한산시티", lawd: "11305", aptKeywords: ["북한산시티"], naverId: "3098" },
];

// 네이버 부동산 → 단지 매물. ID가 있으면 단지 페이지 직행, 없으면 이름 검색(학생이 단지 바꾼 경우).
// 키 없이 바로 열림.
export const naverLandUrl = (c: Complex) =>
  c.naverId
    ? `https://m.land.naver.com/complex/info/${c.naverId}`
    : `https://m.land.naver.com/search/result/${encodeURIComponent(c.naverQuery ?? c.label)}`;

// 30평대 = 전용 84㎡ 기준 (80㎡ 이상 90㎡ 미만)
export const PYEONG_30 = { min: 80, max: 90 };
