import { useState, useCallback } from "react";

// ─── constants ────────────────────────────────────────────────────────────────
const SPEED_OPTIONS = [
  { label: "40 km/h", value: 40 },
  { label: "50 km/h", value: 50 },
  { label: "60 km/h", value: 60 },
];

function kmPerMin(speed) {
  return speed / 60;
}

function Slider({ label, min, max, step = 0.1, value, onChange, unit, hint }) {
  return (
    <div style={{ marginBottom: "1.4rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.3rem" }}>
        <span style={{ fontSize: "0.78rem", color: "#8a9bb0", letterSpacing: "0.08em", textTransform: "uppercase" }}>{label}</span>
        <span style={{ fontSize: "1.05rem", fontFamily: "'JetBrains Mono', monospace", color: "#e2f0ff", fontWeight: 600 }}>
          {typeof value === "number" ? value.toFixed(step < 1 ? 1 : 0) : value}
          <span style={{ fontSize: "0.72rem", color: "#5b7a99", marginLeft: "3px" }}>{unit}</span>
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{
          width: "100%", height: "3px", cursor: "pointer",
          accentColor: "#3de0a0", background: `linear-gradient(to right, #3de0a0 ${((value - min) / (max - min)) * 100}%, #1e3045 ${((value - min) / (max - min)) * 100}%)`,
          border: "none", outline: "none", borderRadius: "2px",
        }}
      />
      {hint && <div style={{ fontSize: "0.7rem", color: "#4a6a88", marginTop: "0.25rem" }}>{hint}</div>}
    </div>
  );
}

function Toggle({ label, value, onChange }) {
  return (
    <div
      onClick={() => onChange(!value)}
      style={{
        display: "flex", alignItems: "center", gap: "0.6rem",
        cursor: "pointer", userSelect: "none", marginBottom: "0.8rem",
      }}
    >
      <div style={{
        width: "36px", height: "20px", borderRadius: "10px",
        background: value ? "#3de0a0" : "#1e3045",
        border: `1px solid ${value ? "#3de0a0" : "#2a4060"}`,
        position: "relative", transition: "all 0.2s",
      }}>
        <div style={{
          position: "absolute", top: "2px",
          left: value ? "17px" : "3px",
          width: "14px", height: "14px",
          borderRadius: "50%",
          background: value ? "#0a1a2e" : "#3a5570",
          transition: "left 0.2s",
        }} />
      </div>
      <span style={{ fontSize: "0.82rem", color: value ? "#e2f0ff" : "#5b7a99" }}>{label}</span>
    </div>
  );
}

function MetricCard({ label, value, unit, accent = false, sub }) {
  return (
    <div style={{
      background: accent ? "rgba(61,224,160,0.08)" : "rgba(255,255,255,0.03)",
      border: `1px solid ${accent ? "rgba(61,224,160,0.3)" : "rgba(255,255,255,0.06)"}`,
      borderRadius: "10px", padding: "0.9rem 1rem",
    }}>
      <div style={{ fontSize: "0.68rem", color: "#5b7a99", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.3rem" }}>{label}</div>
      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "1.4rem", fontWeight: 700, color: accent ? "#3de0a0" : "#c8dff0" }}>
        {typeof value === "number" ? value.toFixed(2) : value}
        <span style={{ fontSize: "0.75rem", color: accent ? "#3de0a0" : "#4a6a88", marginLeft: "4px" }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: "0.68rem", color: "#4a6a88", marginTop: "0.25rem" }}>{sub}</div>}
    </div>
  );
}

function Bar({ ratio, color = "#3de0a0", danger }) {
  const pct = Math.min(ratio * 100, 100);
  const barColor = danger ? "#ff5f5f" : color;
  return (
    <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "4px", height: "8px", overflow: "hidden", margin: "0.4rem 0" }}>
      <div style={{
        width: `${pct}%`, height: "100%",
        background: barColor,
        borderRadius: "4px",
        transition: "width 0.4s ease",
        boxShadow: `0 0 6px ${barColor}55`,
      }} />
    </div>
  );
}

// ─── main ─────────────────────────────────────────────────────────────────────
export default function App() {
  // --- 基本參數 ---
  const [targetHourly, setTargetHourly] = useState(200);
  const [perOrderRevenue, setPerOrderRevenue] = useState(45);
  const [avgOrderDist, setAvgOrderDist] = useState(3.3);
  const [speed, setSpeed] = useState(50);

  // --- 固定損耗 ---
  const [pickupMin, setPickupMin] = useState(5);
  const [deliveryMin, setDeliveryMin] = useState(3);

  // --- 夾單 ---
  const [hasBundle, setHasBundle] = useState(false);
  const [bundleCount, setBundleCount] = useState(2);
  const [sameStore, setSameStore] = useState(true);
  const [sharedPickupMin, setSharedPickupMin] = useState(5); // 共享取件時間
  const [extraBundleDist, setExtraBundleDist] = useState(1.0); // 繞路取B店距離 (不同店家)

  // --- 客戶距離 ---
  const [customerDist, setCustomerDist] = useState(3.3);

  // ── 計算 ──────────────────────────────────────────────────────────────────
  const calc = useCallback(() => {
    const vpm = kmPerMin(speed); // km/min
    const revenuePerKm = perOrderRevenue / avgOrderDist;

    // 每小時需要幾單
    const ordersPerHour = targetHourly / perOrderRevenue;
    // 每單時間額度 (分鐘)
    const timePerOrder = 60 / ordersPerHour;
    // 每單等效移動距離預算
    const distBudget = timePerOrder * vpm;

    // 固定損耗（不夾單情況）
    const fixedLoss = (pickupMin + deliveryMin) * vpm;

    // 夾單稀釋計算
    let bundleSavingDist = 0;
    let bundleExtraCost = 0;
    let bundleNote = "";

    if (hasBundle) {
      if (sameStore) {
        // 同店家：取件固定成本共享，節省 (bundleCount-1) 次取件
        const independentPickup = bundleCount * pickupMin * vpm;
        const sharedPickup = sharedPickupMin * vpm;
        bundleSavingDist = independentPickup - sharedPickup;
        bundleNote = `同店${bundleCount}單：取件成本共享，節省 ${bundleSavingDist.toFixed(2)} km`;
      } else {
        // 不同店家：有額外繞路成本
        bundleExtraCost = extraBundleDist;
        bundleNote = `不同店夾單：額外繞路 ${extraBundleDist.toFixed(1)} km`;
      }
    }

    // 實際可用懲罰額度 per 單（單位：km）
    // = 距離預算 - 客戶配送距離 - 固定損耗 + 夾單節省 - 夾單額外成本
    const penaltyBudget = distBudget - customerDist - fixedLoss + bundleSavingDist - bundleExtraCost;

    // 可吸收紅燈數量（60秒紅燈）
    const redLightCapacity = penaltyBudget / vpm; // 分鐘
    const redLightCount = penaltyBudget / (vpm * 1); // 1分鐘紅燈

    // 收益密度
    const effectiveDist = customerDist + fixedLoss - bundleSavingDist + bundleExtraCost;
    const utilizationRatio = effectiveDist / distBudget;

    return {
      vpm, revenuePerKm,
      ordersPerHour, timePerOrder, distBudget,
      fixedLoss, bundleSavingDist, bundleExtraCost, bundleNote,
      penaltyBudget, redLightCapacity, redLightCount,
      utilizationRatio,
      overBudget: penaltyBudget < 0,
    };
  }, [
    targetHourly, perOrderRevenue, avgOrderDist, speed,
    pickupMin, deliveryMin,
    hasBundle, bundleCount, sameStore, sharedPickupMin, extraBundleDist,
    customerDist,
  ]);

  const r = calc();

  return (
    <div style={{
      minHeight: "100vh",
      background: "#070f1a",
      color: "#c8dff0",
      fontFamily: "'IBM Plex Sans', 'Noto Sans TC', sans-serif",
      padding: "0",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&family=JetBrains+Mono:wght@400;700&family=Noto+Sans+TC:wght@400;600&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        borderBottom: "1px solid rgba(61,224,160,0.15)",
        padding: "1.2rem 1.5rem 1rem",
        background: "rgba(61,224,160,0.03)",
      }}>
        <div style={{ fontSize: "0.65rem", color: "#3de0a0", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "0.2rem" }}>
          Flow Efficiency Model
        </div>
        <div style={{ fontSize: "1.25rem", fontWeight: 600, color: "#e2f0ff", letterSpacing: "-0.02em" }}>
          都市外送懲罰距離計算器
        </div>
        <div style={{ fontSize: "0.72rem", color: "#4a6a88", marginTop: "0.3rem" }}>
          基於時間預算模型，量化碎片化損耗對配送效率的影響
        </div>
      </div>

      <div style={{ padding: "1.2rem 1.5rem", maxWidth: "480px", margin: "0 auto" }}>

        {/* ── 結果卡 (置頂) ── */}
        <div style={{
          background: r.overBudget ? "rgba(255,60,60,0.07)" : "rgba(61,224,160,0.06)",
          border: `1px solid ${r.overBudget ? "rgba(255,80,80,0.35)" : "rgba(61,224,160,0.25)"}`,
          borderRadius: "14px", padding: "1.1rem 1.2rem", marginBottom: "1.6rem",
        }}>
          <div style={{ fontSize: "0.65rem", color: r.overBudget ? "#ff8080" : "#3de0a0", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.6rem" }}>
            {r.overBudget ? "⚠ 超出預算" : "可吸收懲罰額度"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7rem", marginBottom: "0.8rem" }}>
            <MetricCard label="剩餘懲罰額度" value={r.penaltyBudget} unit="km" accent={!r.overBudget} />
            <MetricCard label="可吸收紅燈" value={Math.max(r.redLightCount, 0)} unit="個 (60s)" accent={!r.overBudget} />
            <MetricCard label="每單時間額度" value={r.timePerOrder} unit="min/單" />
            <MetricCard label="固定損耗" value={r.fixedLoss} unit="km" />
          </div>
          <div style={{ fontSize: "0.72rem", color: "#4a6a88", marginBottom: "0.3rem" }}>
            距離預算使用率
          </div>
          <Bar ratio={Math.min(r.utilizationRatio, 1.5)} danger={r.overBudget} />
          <div style={{ fontSize: "0.7rem", color: r.overBudget ? "#ff6060" : "#5b7a99", textAlign: "right" }}>
            {(r.utilizationRatio * 100).toFixed(0)}% / {r.distBudget.toFixed(2)} km 預算
          </div>
        </div>

        {/* ── 目標時薪 ── */}
        <div style={{ marginBottom: "1.6rem" }}>
          <div style={{ fontSize: "0.7rem", color: "#3de0a0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1rem", borderBottom: "1px solid rgba(61,224,160,0.1)", paddingBottom: "0.5rem" }}>
            01 · 目標收益
          </div>
          <Slider label="目標時薪" min={100} max={400} step={5} value={targetHourly} onChange={setTargetHourly} unit="TWD/h" />
          <Slider label="平均每單收益" min={20} max={120} step={1} value={perOrderRevenue} onChange={setPerOrderRevenue} unit="TWD" />
          <Slider label="平均單距離" min={1} max={8} step={0.1} value={avgOrderDist} onChange={setAvgOrderDist} unit="km" />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem", marginTop: "0.4rem" }}>
            <MetricCard label="需達均單數" value={r.ordersPerHour} unit="單/h" />
            <MetricCard label="等效移動距離" value={r.ordersPerHour * avgOrderDist} unit="km/h" />
          </div>
        </div>

        {/* ── 車速 ── */}
        <div style={{ marginBottom: "1.6rem" }}>
          <div style={{ fontSize: "0.7rem", color: "#3de0a0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1rem", borderBottom: "1px solid rgba(61,224,160,0.1)", paddingBottom: "0.5rem" }}>
            02 · 巡航速度
          </div>
          <div style={{ display: "flex", gap: "0.6rem" }}>
            {SPEED_OPTIONS.map(opt => (
              <button key={opt.value} onClick={() => setSpeed(opt.value)} style={{
                flex: 1, padding: "0.55rem 0",
                borderRadius: "8px", border: `1px solid ${speed === opt.value ? "#3de0a0" : "rgba(255,255,255,0.08)"}`,
                background: speed === opt.value ? "rgba(61,224,160,0.12)" : "transparent",
                color: speed === opt.value ? "#3de0a0" : "#5b7a99",
                fontFamily: "'JetBrains Mono', monospace", fontSize: "0.82rem",
                cursor: "pointer",
              }}>{opt.label}</button>
            ))}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#4a6a88", marginTop: "0.5rem" }}>
            每分鐘可移動：<span style={{ color: "#c8dff0", fontFamily: "'JetBrains Mono', monospace" }}>{r.vpm.toFixed(3)} km/min</span>
          </div>
        </div>

        {/* ── 固定損耗 ── */}
        <div style={{ marginBottom: "1.6rem" }}>
          <div style={{ fontSize: "0.7rem", color: "#3de0a0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1rem", borderBottom: "1px solid rgba(61,224,160,0.1)", paddingBottom: "0.5rem" }}>
            03 · 固定損耗（每單基本開銷）
          </div>
          <Slider label="店家取件等待" min={0} max={20} step={1} value={pickupMin} onChange={setPickupMin} unit="min"
            hint={`≈ ${(pickupMin * r.vpm).toFixed(2)} km 懲罰距離`} />
          <Slider label="客人交付時間" min={0} max={10} step={1} value={deliveryMin} onChange={setDeliveryMin} unit="min"
            hint={`≈ ${(deliveryMin * r.vpm).toFixed(2)} km 懲罰距離`} />
        </div>

        {/* ── 夾單稀釋 ── */}
        <div style={{ marginBottom: "1.6rem" }}>
          <div style={{ fontSize: "0.7rem", color: "#3de0a0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1rem", borderBottom: "1px solid rgba(61,224,160,0.1)", paddingBottom: "0.5rem" }}>
            04 · 夾單稀釋
          </div>
          <Toggle label="啟用夾單" value={hasBundle} onChange={setHasBundle} />

          {hasBundle && (
            <div style={{
              background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: "10px", padding: "1rem", marginTop: "0.5rem",
            }}>
              <Slider label="夾單數量" min={2} max={5} step={1} value={bundleCount} onChange={setBundleCount} unit="單" />
              <Toggle label="同店家取件" value={sameStore} onChange={setSameStore} />

              {sameStore ? (
                <Slider label="共享取件時間" min={1} max={15} step={1} value={sharedPickupMin} onChange={setSharedPickupMin} unit="min"
                  hint={`節省 ${r.bundleSavingDist.toFixed(2)} km 懲罰額度`} />
              ) : (
                <Slider label="繞路取B店距離" min={0} max={5} step={0.1} value={extraBundleDist} onChange={setExtraBundleDist} unit="km"
                  hint={`額外增加 ${extraBundleDist.toFixed(1)} km 成本`} />
              )}

              <div style={{ fontSize: "0.72rem", color: sameStore ? "#3de0a0" : "#ff9060", background: "rgba(0,0,0,0.2)", borderRadius: "6px", padding: "0.5rem 0.7rem" }}>
                {r.bundleNote}
              </div>
            </div>
          )}
        </div>

        {/* ── 客戶距離 ── */}
        <div style={{ marginBottom: "1.6rem" }}>
          <div style={{ fontSize: "0.7rem", color: "#3de0a0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1rem", borderBottom: "1px solid rgba(61,224,160,0.1)", paddingBottom: "0.5rem" }}>
            05 · 本單客戶距離
          </div>
          <Slider label="配送距離" min={0.5} max={10} step={0.1} value={customerDist} onChange={setCustomerDist} unit="km" />
        </div>

        {/* ── 詳細分解 ── */}
        <div style={{
          background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "12px", padding: "1rem 1.1rem", marginBottom: "1.6rem",
          fontFamily: "'JetBrains Mono', monospace", fontSize: "0.75rem",
        }}>
          <div style={{ color: "#5b7a99", marginBottom: "0.7rem", fontFamily: "inherit" }}>距離預算分解（km）</div>
          {[
            { label: "總距離預算", value: r.distBudget, color: "#c8dff0" },
            { label: "− 客戶配送距離", value: -customerDist, color: "#ff9060" },
            { label: "− 固定損耗（取件+交付）", value: -r.fixedLoss, color: "#ff9060" },
            hasBundle && r.bundleSavingDist > 0 && { label: "+ 夾單節省", value: r.bundleSavingDist, color: "#3de0a0" },
            hasBundle && r.bundleExtraCost > 0 && { label: "− 夾單繞路", value: -r.bundleExtraCost, color: "#ff9060" },
            { label: "= 可用懲罰額度", value: r.penaltyBudget, color: r.overBudget ? "#ff5f5f" : "#3de0a0", bold: true },
          ].filter(Boolean).map((row, i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between",
              padding: "0.25rem 0",
              borderTop: row.bold ? "1px solid rgba(255,255,255,0.08)" : "none",
              marginTop: row.bold ? "0.3rem" : "0",
              color: row.color,
              fontWeight: row.bold ? 700 : 400,
            }}>
              <span>{row.label}</span>
              <span>{row.value >= 0 ? "+" : ""}{row.value.toFixed(2)}</span>
            </div>
          ))}
        </div>

        {/* 底部說明 */}
        <div style={{ fontSize: "0.67rem", color: "#2e4a62", textAlign: "center", paddingBottom: "2rem", lineHeight: 1.6 }}>
          懲罰額度 = 時間預算 − 配送距離 − 固定損耗 ± 夾單調整<br />
          正值代表可吸收碎片化損耗，負值代表當前組合已超出時間預算
        </div>
      </div>
    </div>
  );
}
