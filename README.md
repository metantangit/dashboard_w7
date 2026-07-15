# 시장 현황판 (doan-market)

지수와 환율을 토스증권 톤으로 한눈에 보여주는 실시간 시장 현황판입니다. **API 키가 필요 없습니다** — fork 해서 받자마자 바로 돕니다. 실데이터(Yahoo Finance)를 60초마다 폴링하고, 못 받으면 현실적인 샘플 데이터로 화면이 항상 채워집니다(빈 화면·에러 없음). 종목을 늘리려면 `lib/symbols.ts`에 한 줄만 추가하면 됩니다.

```bash
npm install
PORT=3200 npm run dev
# http://localhost:3200
```
