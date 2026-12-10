# 코스피 사이클 DCF

> 전체 페이지 목록: https://eetlkeu-pixel.github.io/io/ (운영 규칙은 io 저장소의 CLAUDE.md)

코스피 적정 시가총액을 **업사이클 이익**과 **정상 이익**으로 나눠 할인하고, 내러티브별 변화(Δ)에 **반사성 승수**를 곱해 상·하방 범위를 추정하는 단일 페이지 계산기입니다.

- `index.html` 하나로 동작합니다 (외부 라이브러리 없음). 브라우저로 열거나 GitHub Pages로 게시하면 됩니다.
- 기본값은 `index.html` 상단의 `<script type="application/json" id="config">` 블록에 있습니다. 내러티브를 바꿀 때는 이 JSON만 고치면 됩니다.
- 페이지에서 고친 값은 브라우저에 저장되며, "설정 JSON 복사"로 내보낼 수 있습니다.

## 모델

```
PV       = Σ E_t/(1+r)^t + (반도체 NE + 비반도체 NE)·PER/(1+r)^N
r        = 국고채 10년 + 주식 위험 프리미엄
Δ        = PV(베이스 + 내러티브 Δ) − PV(베이스)
m        = 1/(1 + φ − ψ)
반사성 적정 = PV(베이스) + m·Δ,  극단 = PV(베이스) + m·Δ·(1+κ)
```

기준일 2026-11-18. 분석 도구이며 투자 권유가 아닙니다.

## 분석 문서

- [`analysis/finetuning-era/`](analysis/finetuning-era/): 파인튜닝 시대 가설 연역 검토 (개념도 6장, DCF 영향, 반증 조건, 12/10 의견 필터 업데이트)

## 재사용: `skills/cycle-dcf-modeling`

이 계산기를 만들며 정한 방법론·작성 스타일·분포도를 다른 작업에서도 쓸 수 있게 스킬 형태로 묶었습니다.

| 파일 | 내용 |
|---|---|
| `SKILL.md` | 모델 구조, 작업 순서, 시나리오 규칙, 재귀적 모델 발동, 계산 과정 표시 형식 |
| `references/writing-style.md` | 답변·문서 작성 스타일 |
| `references/distribution-chart.md` | 시나리오 분포도 사양 |
| `references/opinion-filter.md` | 외부 투자의견 필터 (근거·변경 조건·새 지표·논리) |
| `references/concept-charts.md` | 개념도 형태·규칙 (분석 문서에 기본 2~4장) |
| `templates/concept-chart.js` | 개념도 렌더러 `conceptChart(svg, spec)` |
| `templates/dcf-distribution.html` | 분포도 단독 컴포넌트 (`data` JSON만 바꿔 사용) |
| `scripts/cycle_dcf.py` | 계산 엔진. `python cycle_dcf.py config.json` (설정 형식은 `index.html`의 config 블록과 동일) |

**쓰는 법**

- Claude Code: 폴더를 `~/.claude/skills/cycle-dcf-modeling/`(모든 프로젝트) 또는 프로젝트의 `.claude/skills/`에 복사합니다.
- claude.ai: 폴더를 zip으로 묶어 설정 → 기능 → 스킬에서 업로드합니다.
- 다른 대화에서 이 저장소 주소를 주고 "cycle-dcf-modeling 스킬대로 해줘"라고 해도 됩니다.

## 커밋 메시지

`종류: 내용 · 근거` — 종류는 가정 / 데이터 / 화면 / 구조. 확률·가정을 바꾸면 LOG.md 맨 위에 한 줄 추가.
