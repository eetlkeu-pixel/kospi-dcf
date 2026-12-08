"""사이클 분리 DCF 계산 엔진.

사용법:
    python cycle_dcf.py config.json          # 계산기 페이지와 같은 형식의 설정 JSON
    python cycle_dcf.py                      # 내장 코스피 예시

설정 JSON 형식 (index.html의 config 블록과 동일):
    market: index, refIndex, refCap
    base:   S[5] 사이클 부문 이익, NS 고정 부문, N 추정 기간, semi 사이클 정상 이익, per, ktb, erp
    reflex: phi, psi, kappa(%)
    narratives[]: name, p, dS27..dS31(%), dN, dSemi, dPer, dR(%p)
"""
import json
import sys

DKEYS = ["dS27", "dS28", "dS29", "dS30", "dS31"]

EXAMPLE = {
    "market": {"index": 5290.53, "refIndex": 7763.95, "refCap": 6254.953},
    "base": {"S": [760, 700, 630, 560, 500], "NS": 300, "N": 3, "semi": 100, "per": 10, "ktb": 4.0, "erp": 6.0},
    "reflex": {"phi": 0.05, "psi": 0.10, "kappa": 25},
    "narratives": [
        {"name": "베이스", "p": 50},
        {"name": "BNK: 2028 가격 폭락 + 중국 진출", "p": 50, "dS27": -19.3, "dS28": -83.4, "dS29": -87.3,
         "dS30": -89.3, "dS31": -90, "dN": 2, "dSemi": -50},
    ],
}


def pv(S, NS, N, semi, per, r):
    """연도별 할인 DCF. 반환: 추정기간 PV, 터미널 PV, 합계, 단순법, 연도별 행, 고정 부문 몫."""
    rows, pe = [], 0.0
    for t in range(N):
        e, df = S[t] + NS, 1 / (1 + r) ** (t + 1)
        rows.append({"t": t + 1, "S": S[t], "NS": NS, "E": e, "df": df, "pv": e * df})
        pe += e * df
    ne = semi + NS
    tv = ne * per
    d = (1 + r) ** N
    total = pe + tv / d
    ns_part = NS * sum(x["df"] for x in rows) + NS * per / d
    return {"pe": pe, "tv": tv, "pvtv": tv / d, "total": total,
            "simple": (sum(S[:N]) + N * NS + tv) / d, "rows": rows, "ns_part": ns_part}


def base_inputs(cfg):
    b = cfg["base"]
    return {"S": list(b["S"]), "NS": b["NS"], "N": int(b["N"]), "semi": b["semi"], "per": b["per"],
            "r": (b["ktb"] + b["erp"]) / 100}


def ds(x, i):
    v = x.get(DKEYS[i])
    if v is None and i > 2:
        v = x.get("dS29", 0)
    return v or 0


def narr_inputs(cfg, x):
    b = base_inputs(cfg)
    return {"S": [e * (1 + ds(x, i) / 100) for i, e in enumerate(b["S"])], "NS": b["NS"],
            "N": max(1, min(5, b["N"] + int(x.get("dN", 0)))), "semi": b["semi"] + x.get("dSemi", 0),
            "per": b["per"] + x.get("dPer", 0), "r": b["r"] + x.get("dR", 0) / 100}


def run(cfg):
    m = cfg["market"]
    ratio = m["refIndex"] / m["refCap"]
    mc = m["index"] / ratio
    B = pv(**base_inputs(cfg))
    rf = cfg.get("reflex", {"phi": 0.05, "psi": 0.10, "kappa": 25})
    mult = 1 / (1 + rf["phi"] - rf["psi"])
    k = rf["kappa"] / 100
    out = []
    for x in cfg["narratives"]:
        ni = narr_inputs(cfg, x)
        R = pv(**ni)
        trig = B["total"] + mult * (R["total"] - B["total"]) * (1 + k)
        out.append({"name": x["name"], "p": x.get("p", 0), "inputs": ni, "R": R, "fair": R["total"], "trigger": trig})
    ps = sum(o["p"] for o in out) or 1
    weighted = sum(o["p"] * o["fair"] for o in out) / ps
    return {"ratio": ratio, "mc": mc, "base": B, "m": mult, "k": k, "rows": out, "weighted": weighted}


def implied_normal(cfg, mc):
    """현재 시총을 정당화하는 정상 이익(합계, 사이클 부문 몫)을 N=1..5별로."""
    b = base_inputs(cfg)
    res = []
    for N in range(1, 6):
        pe = sum((b["S"][t] + b["NS"]) / (1 + b["r"]) ** (t + 1) for t in range(N))
        ne = (mc - pe) * (1 + b["r"]) ** N / b["per"]
        res.append({"N": N, "ne": ne, "cycle_part": ne - b["NS"]})
    return res


def report(cfg):
    res = run(cfg)
    ix = lambda v: v * res["ratio"]
    print(f"현재 {cfg['market']['index']:,.2f}pt ({res['mc']:,.0f}조) · 베이스 {ix(res['base']['total']):,.0f}pt "
          f"({res['base']['total']:,.0f}조) · 확률가중 {ix(res['weighted']):,.0f}pt")
    for o in res["rows"]:
        R, ni = o["R"], o["inputs"]
        print(f"\n[{o['name']}] 확률 {o['p']}%")
        print("  ① " + " + ".join(f"{x['E']:,.0f}÷{1 + ni['r']:.2f}^{x['t']}" for x in R["rows"]) + f" = {R['pe']:,.0f}조")
        print(f"  ② ({ni['semi']:,.0f} + {ni['NS']:,.0f}) × PER {ni['per']:.1f} = {R['tv']:,.0f}조 → ÷{1 + ni['r']:.2f}^{ni['N']} = {R['pvtv']:,.0f}조")
        print(f"  ③ DCF {R['total']:,.0f}조 · 고정 부문 몫 {R['ns_part']:,.0f}조 ({R['ns_part'] / R['total'] * 100:.0f}%)")
        print(f"  ④ 적정가 {ix(o['fair']):,.0f}pt (현재 대비 {(o['fair'] / res['mc'] - 1) * 100:+.1f}%)")
        print(f"  ⑤ 재귀적 모델 발동 {ix(o['trigger']):,.0f}pt ({o['trigger']:,.0f}조)")
    print("\n역산 (현재 시총이 반영하는 정상 이익)")
    for r in implied_normal(cfg, res["mc"]):
        print(f"  N={r['N']}: 합계 {r['ne']:,.0f}조, 사이클 부문 몫 {r['cycle_part']:,.0f}조")
    return res


if __name__ == "__main__":
    cfg = json.load(open(sys.argv[1], encoding="utf-8")) if len(sys.argv) > 1 else EXAMPLE
    report(cfg)
