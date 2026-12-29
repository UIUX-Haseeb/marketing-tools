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
 * One listing is one page. Several are a page each — without the panel and the agent, which get a last
 * page of their own (`ClosingPage`) — and property types can mix. Design A is dark (the template), B light. Without a permit QR the contacts move to
 * the right margin.
 *
 * `buildBrochure()` returns the pages of either layout — this one, or the multi-page tiers
 * (tiers.tsx) — and layout notes.
 */
import type { ReactNode } from "react";
import { IdCard, Mail, Smartphone } from "lucide-react";
import s from "./brochure.module.css";
import { Fit } from "./fit";
import { buildingLine, clipParas, featureLines, forLabel, keyFigures, offeringLabel } from "./format";
import { Wordmark } from "./wordmark";
import { SERVICES } from "./services";
import { tierPages } from "./tiers";
import { PAGE, slotNames, tierOf, type Agent, type Design, type Item, type Layout, type Listing } from "./types";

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
const tagLine = (l: Listing) => (l.tags.length ? l.tags.join("\u00a0· ") : l.title);

/** "Ask us about": secondary, conveyancing and currency over the bridge photo. */
function AskPanel() {
  return (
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
  );
}

function AgentRow({ agent, qr }: { agent: Agent; qr: string | null }) {
  return (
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
  );
}

const Legal = () => (
  <div className={c("m", "legal")}>
    <span>Provident Real Estate Broker L.L.C&nbsp; · &nbsp;ORN 1933</span>
    <span>PROVIDENT® is a registered trademark since 2008&nbsp; · &nbsp;Copyright © {new Date().getFullYear()} Provident Real Estate</span>
  </div>
);

/** The last page of a brochure with several properties: the bridge photo edge to edge, the services and the agent. */
function ClosingPage({ agent, design }: { agent: Agent; design: Design }) {
  return (
    <section className={c("page", design === "b" ? "light" : "dark", "closing")}>
      <div className={c("m", "top")}>
        <Wordmark className={s.wm} />
      </div>
      <AskPanel />
      <AgentRow agent={agent} qr={null} />
      <Legal />
    </section>
  );
}

/** As many features as fit the column: up to six, on eight lines of about 28 characters. */
function shortFeatures(l: Listing): string[] {
  const out: string[] = [];
  let room = 8;
  for (const x of featureLines(l, 6)) {
    const need = Math.ceil(x.length / 28);
    if (need > room) continue;
    out.push(x);
    room -= need;
  }
  return out;
}

/** `many`: one of several properties — the panel and the agent move to the last page, and the room goes to
 *  taller pictures, the description, the features and the permit QR. */
function Page({ item, agent, design, many }: { item: Item; agent: Agent; design: Design; many: boolean }) {
  const { l, qr } = item;
  const slots = item.slots.one;
  const figs = keyFigures(l);
  const about = clipParas(l.intro.length ? l.intro : (l.area?.paras ?? []), 430);
  const lines = shortFeatures(l);
  return (
    <section className={c("page", design === "b" ? "light" : "dark", many ? "many" : "")}>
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

      {many ? (
        <div className={c("m", "about")}>
          {about.length > 0 && (
            <div className={s.text}>
              <div className={c("caps", "aboutk")}>About this property</div>
              <Fit className={s.copy} watch={about} min={0.75} label="Description">
                {about.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </Fit>
            </div>
          )}
          <div className={about.length ? s.lines : s.text}>
            <div className={c("caps", "aboutk")}>Features</div>
            <Fit className={s.copy} watch={lines} min={0.75} label="Features">
              <ul>
                {lines.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </Fit>
          </div>
          {qr && (
            <div className={s.qr}>
              <img src={qr} alt="Permit QR" draggable={false} />
            </div>
          )}
        </div>
      ) : (
        <>
          <AskPanel />
          <AgentRow agent={agent} qr={qr} />
        </>
      )}

      <Legal />
    </section>
  );
}

/* ── the brochure ─────────────────────────────────────────────────────────── */

/** One-page layout: a page per property, and with several a last page with the panel and the agent. Multi-page: each property's tier pages, then one closing page. */
export function buildBrochure(layout: Layout, design: Design, input: BrochureInput): { pages: BrochurePage[]; notes: string[] } {
  const { items, agent } = input;
  const pages: BrochurePage[] =
    layout === "multi"
      ? tierPages(items, agent)
      : items.map((item) => ({ key: item.l.id, name: item.l.ref, node: <Page item={item} agent={agent} design={design} many={items.length > 1} />, w: PAGE.w, h: PAGE.h }));
  if (layout === "one" && items.length > 1) pages.push({ key: "closing", name: "Ask Us About", node: <ClosingPage agent={agent} design={design} />, w: PAGE.w, h: PAGE.h });

  const notes: string[] = [];
  const types = [...new Set(items.map((x) => x.l.propertyType))];
  if (new Set(items.map((x) => x.l.segment)).size > 1) notes.push(`Mixed property types (${types.join(", ")}): each shows its own figures — commercial pages swap bedrooms and bathrooms for size and fit-out.`);
  const noQr = items.filter((x) => !x.qr).map((x) => x.l.ref);
  if (noQr.length) notes.push(`No permit QR: ${noQr.join(", ")}. Add it under the property’s pictures; without it the brochure prints with no QR.`);
  for (const x of items) {
    const need = slotNames(x.l, layout === "multi" ? tierOf(x.l) : "one").length;
    if (x.l.photos.length < need) notes.push(`${x.l.ref}: ${x.l.photos.length} pictures for ${need} places, so some repeat.`);
  }
  return { pages, notes };
}
