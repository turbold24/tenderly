/**
 * GET /tusul/<slug>/opengraph-image — the picture a shared project link shows
 * (Facebook, Messenger, X): the project's name, its total cost and how far
 * the money trail goes. 1200 × 630, drawn with next/og, which lays out with
 * flexbox only and takes inline styles, so the colours are the light theme's
 * tokens (design/tenderly/tokens.css) written out. The text is large because
 * a feed shows the picture at well under half this size.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LOGO_NAME_PATH, LOGO_STOP_PATH, LOGO_VIEW_BOX } from "@/components/logo";
import { projectTrailSteps } from "@/components/timeline";
import type { SearchStatus } from "@/generated/prisma/enums";
import { getProjectPage } from "@/lib/data/queries";
import { getUnit, unitLabel } from "@/lib/districts";
import { AMOUNT_SCOPE } from "@/lib/labels";
import { TRAIL_FOUND_LABEL, shareFacts } from "@/lib/share";
import { STATES } from "@/lib/states";
import { NO_INFO } from "@/lib/steps";

// next/og: a box with more than one child must be a flex box, so each text is one string.

// Reads the database on every request, like the pages (see the root layout).
export const dynamic = "force-dynamic";

export const alt = "Төслийн нэр, нийт төсөвт өртөг, мөнгөний мөрийн хэдэн шатны баримт олдсон";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// next/og reads TTF, not the WOFF2 the pages use: the same Manrope files, converted.
const font = (file: string) => readFile(join(process.cwd(), "src/assets/fonts", file));
const fonts = Promise.all([font("Manrope-Medium.ttf"), font("Manrope-Bold.ttf")]);

const C = {
  brand: "#0B7A85",
  surface: "#FFFFFF",
  text: "#0E1516",
  muted: "#4A5759",
  line: "#DCE3E4",
  lineStrong: "#7C898B",
  foundText: "#00494F",
  gapBg: "#F4F7FE",
  gapBorder: "#6D80CE",
  gapText: "#2E3A74",
};

const PAD = 56;
const STRIP = { width: size.width - PAD * 2, height: 22, gap: 6, slant: 22 };
/** The fourth step's full label does not fit a quarter of the strip. */
const STEP_NAMES = ["Төсөв", "Тендер", "Гэрээ", "Санхүүжилт"];

/**
 * The compact trail of the project list, drawn large: a step with data is
 * filled; searched and not found is tinted between dashed rails; not
 * searched (or nothing recorded) is empty between dotted rails.
 */
function TrailStrip({ steps }: { steps: (SearchStatus | null)[] }) {
  const { width, height, gap, slant } = STRIP;
  const w = (width - gap * (steps.length - 1)) / steps.length;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {steps.map((state, i) => {
        const x = i * (w + gap);
        const left = i === 0 ? 0 : slant;
        const right = i === steps.length - 1 ? 0 : slant;
        const shape = `${x + left},0 ${x + w},0 ${x + w - right},${height} ${x},${height}`;
        if (state === "FOUND") return <polygon key={i} points={shape} fill={C.brand} />;
        const notFound = state === "SEARCHED_NOT_FOUND";
        const rail = { stroke: notFound ? C.gapBorder : C.lineStrong, strokeWidth: 4, strokeDasharray: notFound ? "16 10" : "4 10" };
        return (
          <g key={i}>
            {notFound ? <polygon points={shape} fill={C.gapBg} /> : null}
            <line x1={x + left} y1={2} x2={x + w} y2={2} {...rail} />
            <line x1={x} y1={height - 2} x2={x + w - right} y2={height - 2} {...rail} />
          </g>
        );
      })}
    </svg>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <div style={{ fontSize: 26, lineHeight: "34px", color: C.muted }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, height: 76 }}>{children}</div>
    </div>
  );
}

const FIGURE = { fontSize: 64, lineHeight: "76px", fontWeight: 700 } as const;
const WORDS = { fontSize: 30, lineHeight: "76px", color: C.muted } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const data = await getProjectPage((await params).slug);
  if (!data) return new Response("Төсөл олдсонгүй", { status: 404 });
  const { project } = data;
  const steps = projectTrailSteps(project).map((s) => s.state);
  const facts = shareFacts(project.budgetLines, steps);
  const district = getUnit(project.districtCode);
  const [medium, bold] = await fonts;
  // Up to three lines; a long name is set smaller so it still fits them.
  const name = project.name.length > 90 ? { fontSize: 44, lineHeight: "56px" } : { fontSize: 54, lineHeight: "66px" };

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: PAD,
          background: C.surface,
          color: C.text,
          fontFamily: "Manrope",
          fontWeight: 500,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <svg height={40} width={(40 * 174.72) / 41} viewBox={LOGO_VIEW_BOX}>
            <path d={LOGO_NAME_PATH} fill={C.text} />
            <path d={LOGO_STOP_PATH} fill={C.brand} />
          </svg>
          <div style={{ fontSize: 26, lineHeight: "34px", color: C.muted }}>
            {`${district ? `${unitLabel(district)} · ` : ""}${project.fiscalYear} он`}
          </div>
        </div>

        <div style={{ display: "flex", flexGrow: 1, alignItems: "center" }}>
          <div style={{ ...name, fontWeight: 700, display: "block", lineClamp: 3, wordBreak: "break-word" }}>{project.name}</div>
        </div>

        <div style={{ display: "flex", gap: 72, paddingTop: 20, borderTop: `2px solid ${C.line}` }}>
          <Fact label={AMOUNT_SCOPE.TOTAL_COST}>
            <div style={facts.budgetIsAmount ? FIGURE : WORDS}>{facts.budget}</div>
          </Fact>
          <Fact label="Мөнгөний мөр">
            <div style={FIGURE}>{`${facts.found} / ${facts.total}`}</div>
            <div style={WORDS}>{TRAIL_FOUND_LABEL}</div>
          </Fact>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 28 }}>
          <TrailStrip steps={steps} />
          <div style={{ display: "flex", gap: STRIP.gap }}>
            {steps.map((state, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ fontSize: 26, lineHeight: "32px", fontWeight: 700 }}>{STEP_NAMES[i]}</div>
                <div
                  style={{
                    fontSize: 22,
                    lineHeight: "28px",
                    color: state === "FOUND" ? C.foundText : state === "SEARCHED_NOT_FOUND" ? C.gapText : C.muted,
                  }}
                >
                  {state === null ? NO_INFO.label : STATES[state].label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Manrope", data: medium, weight: 500, style: "normal" },
        { name: "Manrope", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
