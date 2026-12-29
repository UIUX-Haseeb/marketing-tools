"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * The brochure page: one fixed A4 page (1240 × 1754) per property, drawn with HTML/CSS
 * (brochure.module.css) to the approved Illustrator template — wordmark and For Sale / For Rent;
 * five photos (a wide and a tall one, three below); building · community in gold; the title's tags
 * as the headline; a box with the key figures (`keyFigures`) and, on its top edge, the Offering /
 * Type / Property ID pills; the "Ask us about" panel (secondary, conveyancing, currency) over the
 * bridge photo; the agent, their contacts and the listing's permit QR; the company line.
 *
 * Every page stands on its own, so one listing is one page and N listings are N pages — property
 * types can mix. Design A is dark (the template), B light. Without a permit QR the contacts move to
 * the right margin. `buildBrochure()` also returns layout notes.
 */
import type { ReactNode } from "react";
import { IdCard, Mail, Smartphone } from "lucide-react";
import s from "./brochure.module.css";
import { Fit } from "./fit";
import { buildingLine, forLabel, keyFigures, offeringLabel } from "./format";
import { Wordmark } from "./wordmark";
import { PAGE, type Agent, type Design, type Item, type Listing } from "./types";

/** Module class names by their CSS name: c("m", "top"). */
const c = (...names: string[]) => names.map((n) => s[n] ?? "").join(" ");

const ASSETS = "/tools/secondary-brochure";

export type BrochureInput = {
  items: Item[];
  agent: Agent;
};
export type BrochurePage = { key: string; name: string; node: ReactNode; w: number; h: number };

/** Building / sub-community, then community. */
const placeOf = (l: Listing) => [buildingLine(l).split(", ").pop(), l.community].filter(Boolean).join(" · ");

/** The title's tags ("Fully Furnished · Ready To Move · Mid Floor") — the headline — or the title itself. */
const tagLine = (l: Listing) => (l.tags.length ? l.tags.join(" · ") : l.title);

/** The template's icons, 34 × 34, 2 px lines. */
const SERVICES = [
  { name: "Secondary", text: "Expert support to buy or sell.", icon: <path d="M3 16.5 17 4l14 12.5M7 13.5V29.5H27V13.5M13.5 29.5V20.5H20.5V29.5" /> },
  { name: "Conveyancing", text: "The transfer and its paperwork.", icon: <path d="M7 3H20.5L27 9.5V31H7ZM20 3.5V10H26.5M12 17H22M12 23H22" /> },
  {
    name: "Currency",
    text: "Exchange for your purchase or rent.",
    icon: (
      <>
        <rect x="3" y="6" width="28" height="18.5" rx="3" />
        <circle cx="17" cy="15.25" r="4" />
        <path d="M6 29H28" />
      </>
    ),
  },
];

function Page({ item, agent, design }: { item: Item; agent: Agent; design: Design }) {
  const { l, slots, qr } = item;
  const figs = keyFigures(l);
  return (
    <section className={c("page", design === "b" ? "light" : "dark")}>
      <div className={c("m", "top")}>
        <Wordmark className={s.wm} />
        <span className={c("caps", "deal")}>{forLabel(l)}</span>
      </div>

      <div className={c("m", "mosaic")}>
        {[0, 1, 2, 3, 4].map((i) => {
          const src = l.photos[slots[i]] ?? l.photos[0];
          return (
            <div key={i} className={i === 0 ? c("cell", "wide") : s.cell}>
              {src ? <img src={src} alt="" decoding="async" draggable={false} /> : <span className={s.empty}>No picture</span>}
            </div>
          );
        })}
      </div>

      <Fit className={c("m", "place", "caps", "fit")} watch={placeOf(l)} min={0.6} lines={1} label="Place">
        {placeOf(l)}
      </Fit>
      <Fit className={c("m", "title", "fit")} watch={tagLine(l)} min={0.6} label="Headline">
        {tagLine(l)}
      </Fit>

      <div className={c("m", "box")}>
        <div className={s.pills}>
          <span className={s.pill}>
            Offering <b>{offeringLabel(l)}</b>
          </span>
          <span className={s.pill}>
            Type <b>{l.propertyType}</b>
          </span>
          <span className={s.pill}>
            Property ID <b>{l.ref}</b>
          </span>
        </div>
        <div className={s.figs} style={{ gridTemplateColumns: figs.map((f) => `${f.w}fr`).join(" ") }}>
          {figs.map((f) => (
            <div key={f.label}>
              <div className={c("caps", "label")}>{f.label}</div>
              <Fit className={c("v", "fit")} watch={f.value} min={0.6} lines={1} label={f.label}>
                {f.value}
              </Fit>
            </div>
          ))}
        </div>
      </div>

      <div className={c("m", "ask")}>
        <div className={s.bridge} style={{ backgroundImage: `url(${ASSETS}/closing-bridge.jpg)` }} />
        <div className={s.veil} />
        <div className={c("caps", "askk")}>Ask us about</div>
        <h2 className={s.h}>More than the keys.</h2>
        <p className={s.body}>
          A move in Dubai often comes with more to arrange.
          <br />
          We can help with that too — just ask your agent.
        </p>
        <div className={s.rule} />
        <div className={s.svc}>
          {SERVICES.map((x) => (
            <div key={x.name}>
              <svg viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {x.icon}
              </svg>
              <h3>{x.name}</h3>
              <p>{x.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={c("m", "agent")}>
        {agent.photo && (
          <div className={s.shot}>
            <img src={agent.photo} alt="" draggable={false} style={{ transform: `scale(${agent.zoom})` }} />
          </div>
        )}
        <div className={s.who}>
          <Fit className={c("nm", "fit")} watch={agent.name} min={0.6} lines={1} label="Agent name">
            {agent.name}
          </Fit>
          {agent.position && (
            <Fit className={c("caps", "pos", "fit")} watch={agent.position} min={0.7} lines={1} label="Agent title">
              {agent.position}
            </Fit>
          )}
          {agent.brn && (
            <div className={s.row}>
              <IdCard strokeWidth={1.6} />
              <span>BRN {agent.brn}</span>
            </div>
          )}
        </div>
        <div className={s.contact}>
          <div className={s.caps}>Let’s connect</div>
          {agent.mobile && (
            <div className={s.row}>
              <Smartphone strokeWidth={1.6} />
              <span>{agent.mobile}</span>
            </div>
          )}
          {agent.email && (
            <div className={s.row}>
              <Mail strokeWidth={1.6} />
              <span>{agent.email}</span>
            </div>
          )}
          <div className={s.office}>800ESTATE&nbsp; · &nbsp;providentestate.com</div>
        </div>
        {qr && (
          <div className={s.qr}>
            <img src={qr} alt="Permit QR" draggable={false} />
          </div>
        )}
      </div>

      <div className={c("m", "legal")}>
        <span>Provident Real Estate Broker L.L.C&nbsp; · &nbsp;ORN 1933</span>
        <span>PROVIDENT® is a registered trademark since 2008&nbsp; · &nbsp;Copyright © {new Date().getFullYear()} Provident Real Estate</span>
      </div>
    </section>
  );
}

/* ── the brochure ─────────────────────────────────────────────────────────── */

export function buildBrochure(design: Design, input: BrochureInput): { pages: BrochurePage[]; notes: string[] } {
  const { items, agent } = input;
  const pages: BrochurePage[] = items.map((item) => ({
    key: item.l.id,
    name: item.l.ref,
    node: <Page item={item} agent={agent} design={design} />,
    w: PAGE.w,
    h: PAGE.h,
  }));

  const notes: string[] = [];
  const types = [...new Set(items.map((x) => x.l.propertyType))];
  if (types.length > 1) notes.push(`Mixed property types (${types.join(", ")}): each page shows its own figures — commercial pages swap bedrooms and bathrooms for size and fit-out.`);
  const noQr = items.filter((x) => !x.qr).map((x) => x.l.ref);
  if (noQr.length) notes.push(`No permit QR: ${noQr.join(", ")}. Add it under the property’s pictures; without it the page prints with no QR.`);
  for (const { l } of items) if (l.photos.length < 5) notes.push(`${l.ref}: only ${l.photos.length} pictures, so some repeat.`);
  return { pages, notes };
}
