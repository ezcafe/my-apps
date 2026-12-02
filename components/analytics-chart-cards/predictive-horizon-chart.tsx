"use client";

import { useMemo, useState } from "react";
import { curveMonotoneX } from "@visx/curve";
import { Group } from "@visx/group";
import { ParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Line, LinePath } from "@visx/shape";
import { useTheme } from "@/components/theme-provider";
import { formatCompactMinor } from "@/lib/format-money";
import type { HorizonSeriesPoint } from "@/lib/money-horizon-projection";
import { colorByIndex } from "@/lib/theme-chart-palette";

function HorizonChartInner({
  width,
  height,
  series,
  currency,
}: {
  width: number;
  height: number;
  series: readonly HorizonSeriesPoint[];
  currency: string;
}) {
  const { resolved, style } = useTheme();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const margin = { top: 18, right: 14, bottom: 24, left: 14 };
  const innerWidth = Math.max(10, width - margin.left - margin.right);
  const innerHeight = Math.max(10, height - margin.top - margin.bottom);

  const { actualSeries, projectedSeries, xScale, yScale } = useMemo(() => {
    const actuals = series.filter((p) => !p.isProjected);
    const projected = series.filter((p) => p.isProjected);
    const bridgedProjected =
      actuals.length > 0 && projected.length > 0
        ? [actuals[actuals.length - 1]!, ...projected]
        : projected;

    const maxIdx = Math.max(1, series.length - 1);
    const values = series.map((p) => p.valueMinor);
    const minVal = Math.min(0, ...values);
    const maxVal = Math.max(1, ...values);
    const pad = Math.max(1, Math.round((maxVal - minVal) * 0.12));

    const x = scaleLinear<number>({
      domain: [0, maxIdx],
      range: [0, innerWidth],
    });
    const y = scaleLinear<number>({
      domain: [minVal - pad, maxVal + pad],
      range: [innerHeight, 0],
    });
    return {
      actualSeries: actuals,
      projectedSeries: bridgedProjected,
      xScale: x,
      yScale: y,
    };
  }, [series, innerWidth, innerHeight]);

  if (width < 40 || series.length === 0) return null;

  const accentColor = colorByIndex(resolved, 0, style);
  const projectedColor = colorByIndex(resolved, 1, style);
  const activePoint =
    hoverIdx != null ? (series[hoverIdx] ?? null) : (series[series.length - 1] ?? null);
  const activeX = activePoint ? xScale(activePoint.index) : 0;
  const activeY = activePoint ? yScale(activePoint.valueMinor) : 0;

  const handlePointer = (clientX: number, rect: DOMRect) => {
    const relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - margin.left));
    const idx = Math.round(xScale.invert(relX));
    const clamped = Math.max(0, Math.min(series.length - 1, idx));
    setHoverIdx(clamped);
  };

  return (
    <div className="relative select-none">
      {activePoint ? (
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span>
            {activePoint.label}{" "}
            <span className="text-muted/70">
              ({activePoint.isProjected ? "Projected" : "Actual"})
            </span>
          </span>
          <span className="font-mono font-medium tabular-nums text-foreground">
            {formatCompactMinor(activePoint.valueMinor, currency)}
          </span>
        </div>
      ) : null}

      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Predictive horizon cash flow chart"
        onMouseMove={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setHoverIdx(null)}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (touch) handlePointer(touch.clientX, e.currentTarget.getBoundingClientRect());
        }}
        className="overflow-visible"
      >
        <Group left={margin.left} top={margin.top}>
          <Line
            from={{ x: 0, y: yScale(0) }}
            to={{ x: innerWidth, y: yScale(0) }}
            stroke="var(--border)"
            strokeWidth={1}
          />

          {actualSeries.length > 0 ? (
            <LinePath
              data={actualSeries}
              x={(d) => xScale(d.index)}
              y={(d) => yScale(d.valueMinor)}
              curve={curveMonotoneX}
              stroke={accentColor}
              strokeWidth={2}
            />
          ) : null}

          {projectedSeries.length > 0 ? (
            <LinePath
              data={projectedSeries}
              x={(d) => xScale(d.index)}
              y={(d) => yScale(d.valueMinor)}
              curve={curveMonotoneX}
              stroke={projectedColor}
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          ) : null}

          {activePoint ? (
            <>
              <Line
                from={{ x: activeX, y: 0 }}
                to={{ x: activeX, y: innerHeight }}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <circle
                cx={activeX}
                cy={activeY}
                r={4.5}
                fill={activePoint.isProjected ? projectedColor : accentColor}
                stroke="var(--surface)"
                strokeWidth={2}
              />
            </>
          ) : null}
        </Group>
      </svg>
    </div>
  );
}

export function PredictiveHorizonChart({
  series,
  currency,
}: {
  series: readonly HorizonSeriesPoint[];
  currency: string;
}) {
  return (
    <div className="h-56 w-full">
      <ParentSize debounceTime={50}>
        {({ width, height }) => (
          <HorizonChartInner
            width={width}
            height={height || 224}
            series={series}
            currency={currency}
          />
        )}
      </ParentSize>
    </div>
  );
}
