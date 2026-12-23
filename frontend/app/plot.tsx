import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Maximize2, Info, X } from "lucide-react";
import * as ec from "echarts/core";
import { LineChart, BarChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  DataZoomComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
ec.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  DataZoomComponent,
  CanvasRenderer,
]);

export const colors = [
  "#6846e5",
  "#129e94",
  "#f39a19",
  "#ef627b",
  "#3580df",
  "#aa59bb",
  "#908674",
];
export type Trace = {
  name: string;
  data: (number | null)[];
  color: string;
  dash?: boolean;
  area?: boolean;
};
type PlotProps = {
  title: string;
  subtitle?: string;
  note?: string;
  x: string[];
  traces: Trace[];
  zoom?: boolean;
  unit?: string;
  bars?: boolean;
  small?: boolean;
  origin?: number;
};
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-lenis-prevent
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function download({ title, x, traces, unit = "MW" }: PlotProps) {
  const rows = [
    ["Local time / lag", ...traces.map((t) => t.name + " (" + unit + ")")],
    ...x.map((label, i) => [label, ...traces.map((t) => t.data[i])]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        rows
          .map((r) => r.map((c) => '"' + (c ?? "") + '"').join(","))
          .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8;" },
    ),
  );
  a.download = title.toLowerCase().replace(/\W+/g, "-") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Canvas({
  x,
  traces,
  zoom,
  unit = "MW",
  bars,
  small,
  origin,
  title,
}: PlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const chart = ec.init(el, undefined, { renderer: "canvas" });
    const percent = unit === "%";
    const hourly = x.length === 24 && x[0] === "00:00";
    const short = x.length < 300;
    const font = '"DM Sans Variable",sans-serif';
    const fmt = (value: number) =>
      value.toLocaleString("en-US", {
        maximumFractionDigits: percent ? 1 : 0,
      }) + (percent ? "%" : "");
    const draw = () => {
      const narrow = el.clientWidth < 490;
      const labels = { color: "#73758d", fontSize: 11.5, fontFamily: font };
      const marker = percent
        ? { yAxis: 100 }
        : origin !== undefined
          ? { xAxis: origin }
          : null;
      chart.setOption(
        {
          animation:
            !matchMedia("(prefers-reduced-motion: reduce)").matches &&
            x.length < 500,
          animationDuration: 600,
          animationEasing: "cubicOut",
          grid: {
            top: 15,
            right: hourly ? 20 : 14,
            bottom: zoom ? 77 : 32,
            left: percent ? 45 : bars ? 36 : 52,
            outerBoundsMode: "none",
          },
          tooltip: {
            trigger: "axis",
            confine: true,
            renderMode: "richText",
            backgroundColor: "#24233f",
            padding: 12,
            borderWidth: 0,
            transitionDuration: 0.1,
            textStyle: { color: "#fff", fontFamily: font, fontSize: 12 },
            axisPointer: {
              type: bars ? "shadow" : "line",
              lineStyle: { color: "#9491b4", type: "dashed" },
            },
            valueFormatter: (v: number) =>
              v == null
                ? "–"
                : v.toLocaleString("en-US", {
                    maximumFractionDigits: bars ? 3 : 1,
                  }) +
                  " " +
                  unit,
          },
          xAxis: {
            type: "category",
            data: x,
            boundaryGap: !!bars,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: {
              ...labels,
              margin: 14,
              hideOverlap: true,
              interval: hourly ? (narrow ? 5 : 3) : "auto",
              showMaxLabel: hourly,
              formatter: (v: string) =>
                v.length < 12 ? v : short ? v.slice(5) : v.slice(0, 10),
            },
          },
          yAxis: {
            type: "value",
            scale: !bars,
            splitNumber: small ? 3 : 5,
            axisLabel: { ...labels, margin: 10, formatter: fmt },
            splitLine: { lineStyle: { type: "dashed", color: "#e5e6f0" } },
          },
          dataZoom: zoom
            ? [
                {
                  type: "slider",
                  bottom: 4,
                  height: 23,
                  brushSelect: false,
                  borderColor: "#e2def5",
                  fillerColor: "#7653e21c",
                  dataBackground: {
                    lineStyle: { color: colors[0] },
                    areaStyle: { color: "#c2b9f3" },
                  },
                  showDetail: false,
                },
              ]
            : [],
          series: traces.map((t, i) => ({
            name: t.name,
            data: t.data,
            type: bars ? "bar" : "line",
            barMaxWidth: 36,
            barGap: "15%",
            showSymbol: false,
            symbol: "circle",
            symbolSize: 8,
            smooth: hourly ? 0.24 : false,
            smoothMonotone: "x",
            sampling: x.length > 2000 ? "lttb" : undefined,
            lineStyle: {
              color: t.color,
              width: hourly ? 2.9 : small || x.length > 500 ? 1.4 : 2.2,
              type: t.dash ? "dashed" : "solid",
            },
            itemStyle: {
              color: t.color,
              borderRadius: bars ? [4, 4, 0, 0] : 0,
            },
            areaStyle: t.area
              ? {
                  color: new ec.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: t.color + "40" },
                    { offset: 1, color: t.color + "03" },
                  ]),
                  origin: "start",
                }
              : undefined,
            markLine:
              i === 0 && marker
                ? {
                    silent: true,
                    symbol: "none",
                    label: { show: false },
                    lineStyle: {
                      type: "dashed",
                      color: "#9292ae",
                      width: 1.25,
                    },
                    data: [marker],
                  }
                : undefined,
          })),
        },
        true,
      );
    };
    draw();
    let narrow = el.clientWidth < 490;
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      chart.resize();
      if (narrow !== (el.clientWidth < 490)) {
        narrow = !narrow;
        draw();
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [x, traces, unit, bars, zoom, small, origin]);
  return (
    <div
      role="img"
      aria-label={title + " in " + unit}
      className="canvas"
      ref={ref}
    />
  );
}
export default function Plot(props: PlotProps) {
  const { title, subtitle, traces, note, small } = props;
  const [hidden, setHidden] = useState<string[]>([]);
  const [full, setFull] = useState(false);
  const visible = traces.filter((t) => !hidden.includes(t.name));
  const shown = visible.length ? visible : traces;
  const body = (expanded: boolean) => (
    <>
      <div className="plotHead">
        <div>
          <h2>
            {title}
            {note && (
              <span tabIndex={0} aria-label={note} className="info">
                <Info size={15} />
                <span>{note}</span>
              </span>
            )}
          </h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="tools">
          <button
            className="icon"
            title="Download CSV"
            aria-label={"Download " + title + " CSV"}
            onClick={() => download(props)}
          >
            <Download />
          </button>
          {!expanded && (
            <button
              className="icon"
              title="Expand chart"
              aria-label={"Expand " + title}
              onClick={() => setFull(true)}
            >
              <Maximize2 />
            </button>
          )}
        </div>
      </div>
      {!small && (
        <div className="legend">
          {traces.map((t) => (
            <button
              key={t.name}
              aria-pressed={shown.includes(t)}
              onClick={() =>
                setHidden(
                  shown.includes(t)
                    ? shown.length === 1
                      ? []
                      : [...hidden, t.name]
                    : hidden.filter((n) => n !== t.name),
                )
              }
            >
              <i
                style={{
                  color: t.color,
                  borderTopStyle: t.dash ? "dashed" : "solid",
                }}
              />
              {t.name}
            </button>
          ))}
        </div>
      )}
      <Canvas {...props} traces={shown} />
    </>
  );
  return (
    <section className={"card plot" + (small ? " small" : "")}>
      {body(false)}
      {full && (
        <Modal close={() => setFull(false)} title={title}>
          {body(true)}
        </Modal>
      )}
    </section>
  );
}
