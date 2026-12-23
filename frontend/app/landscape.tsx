function Tower({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${k})`}
      stroke="currentColor"
      strokeLinejoin="round"
      fill="none"
      strokeWidth="1.6"
    >
      <path d="M-27 179L-7 82 -4 27 0 0 4 27 7 82 27 179M-20 179L0 102 20 179M-8 86H8M-25 170L17 132 -12 106 7 82 -6 64 5 46 -4 27 3 16M25 170L-17 132 12 106 -7 82 6 64 -5 46 4 27 -3 16" />
      {[27, 52, 77].map((b, i) => {
        let w = 25 + i * 6;
        return (
          <g key={i} transform={`translate(0 ${b})`}>
            <path
              d={`M-${w} 0L-5 -8H5L${w} 0Z M-${w - 7} 0L-6 -4M${w - 7} 0L6 -4`}
            />
            {[-1, 1].map((s) => (
              <path
                key={s}
                strokeWidth="2.5"
                strokeDasharray="1.4 0.6"
                d={`M${s * (w - 2)} 0v8`}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
export default function Landscape() {
  const line = [
    [40, 166, 0.22],
    [172, 128, 0.37],
    [352, 87, 0.61],
    [616, 13, 1],
    [872, 83, 0.65],
  ];
  return (
    <svg
      className="landscape"
      viewBox="0 0 900 260"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffcd94" />
          <stop offset="1" stopColor="#fff0d9" />
        </linearGradient>
        <linearGradient id="ground" x2="0" y2="1">
          <stop stopColor="#9c9bdb" />
          <stop offset="1" stopColor="#c4c6ed" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#ffe3cb" />
          <stop offset="1" stopColor="#ffebda" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="461" cy="135" rx="310" ry="176" fill="url(#glow)" />
      <circle cx="466" cy="118" r="57" fill="url(#sun)" />
      <g fill="white" opacity=".64">
        <path d="M198 86q11-7 32-6q22-26 50-3q24-1 32 9Z" />
        <path d="M653 66q16-7 31-6q31-34 60-4q35-2 42 10Z" />
        <path d="M356 114q23-11 37-6q20-12 49 6Z" />
      </g>
      <path
        fill="#d6d3f4"
        d="M0 178L104 152 135 154 205 133 249 144 321 112 350 116 386 133 427 139 471 129 516 140 562 125 626 126 682 92 711 99 763 82 828 99 900 87V260H0Z"
      />
      <path
        fill="#bdbde9"
        d="M0 191L147 161 212 163 289 147 344 159 391 151 457 163 528 143 590 153 663 133 692 136 758 115 800 119 900 98V260H0Z"
      />
      <path
        fill="#aaaade"
        d="M0 210Q193 160 303 183T545 173T739 149L900 121V260H0Z"
      />
      <g stroke="#7877b1" strokeWidth="1.1" fill="none" strokeLinecap="round">
        <path d="M326 55q5-2 9 4q1-5 8-6M366 39q4 0 7 4q3-6 9-6M386 59q3 0 5 3q1-3 6-4" />
      </g>
      <g color="#68659e">
        {[0, 1, 2].flatMap((i) =>
          [-1, 1].map((s) => {
            let pts = line.map(([x, y, k]) => [
              x + s * (23 + i * 6) * k,
              y + (35 + i * 25) * k,
            ]);
            let d = "M-80 130";
            pts.forEach(([x, y], j) => {
              let [px, py] = pts[j - 1] || [-80, 130];
              d += ` Q${(px + x) / 2} ${(py + y) / 2 + (x - px) * 0.267} ${x} ${y}`;
            });
            return (
              <path
                key={i + ":" + s}
                d={d + " Q940 164 1020 74"}
                stroke="currentColor"
                strokeWidth={s < 0 ? 0.95 : 0.68}
                opacity=".82"
                fill="none"
              />
            );
          }),
        )}
        {line.map(([x, y, k]) => (
          <Tower x={x} y={y} k={k} key={x} />
        ))}
      </g>
      <path
        fill="url(#ground)"
        d="M0 201Q105 176 211 190T400 188T575 180T710 173T900 149V260H0Z"
      />
      <path
        fill="#8889c6"
        opacity=".65"
        d="M0 239L282 217Q406 209 521 229Q732 162 900 176V260H0Z"
      />
    </svg>
  );
}
