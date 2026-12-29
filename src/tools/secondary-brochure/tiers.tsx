"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * The multi-page brochure: three templates, picked by the listing's price (`tierOf`), drawn as fixed
 * A4 pages (1240 × 1754) in tiers.module.css to the approved PDFs:
 *
 *   Tier 1 (Fairway Residence)       cover · about + details · gallery · closing             4 pages
 *   Tier 2 (Burj Binghatti)          cover · about · features · community · details · closing 6 pages
 *   Tier 3 (Casa Canal)              cover · intro · two photos · photo + text · two photos ·
 *                                    two photos · two photos · photo + text · details · closing
 *                                    10 pages, or 9 with fewer than 12 pictures
 *
 * Several properties make one brochure: each one's own pages, then a single closing page with every
 * permit QR on it. Everything printed comes from the listing; a part it doesn't have is left out or
 * replaced (see `story`), never made up.
 */
import type { ReactNode } from "react";
import { Fit } from "./fit";
import { bedsShort, buildingName, cityLine, clipParas, detailRows, featureLines, forLabel, money, perSqft, placeCommas, priceTerm, sqftShort } from "./format";
import type { BrochurePage } from "./pages";
import { SERVICES } from "./services";
import s from "./tiers.module.css";
import { PAGE, tierOf, type Agent, type Item, type Listing, type Tier } from "./types";
import { Wordmark } from "./wordmark";

const c = (...names: string[]) => names.map((n) => s[n] ?? "").join(" ");
const ORANGE = "#f3793c";

/* ── what goes where ──────────────────────────────────────────────────────── */

/** The listing's own words, shared out over the pages so nothing prints twice. */
function story(l: Listing, tier: Tier) {
  const area = l.area?.paras ?? [];
  const paras = l.intro.length ? l.intro : area;
  const about = tier === 2 ? paras.slice(0, 2) : paras;
  const community = l.highlights.length > 1 ? l.highlights : (l.area?.items.length ?? 0) > 1 ? l.area!.items : [];
  const rest = l.intro.length ? [...l.intro.slice(2), ...area] : area.slice(2);
  return {
    about,
    /** The community list — or, when the description has none, the amenities. */
    community: community.length ? { title: "Community features", items: community } : { title: "Amenities", items: l.amenities },
    amenitiesUsed: !community.length,
    location: rest,
    /** Distances ("05 Minutes – Expo City"), when another list already fills the community page. */
    nearby: l.highlights.length > 1 ? (l.area?.items ?? []) : [],
  };
}

const price = (l: Listing) => `${money(l)}${priceTerm(l).replace("per ", " / ")}`;
const tagLine = (l: Listing) => (l.tags.length ? l.tags.join("\u00a0· ") : l.title);

/* ── pieces ───────────────────────────────────────────────────────────────── */

type Tone = "paper" | "warm" | "navy";
function Sheet({ tone = "paper", wide = false, children }: { tone?: Tone; wide?: boolean; children: ReactNode }) {
  return <section className={c("page", tone, wide ? "wide" : "std")}>{children}</section>;
}

/** A picture; `left`/`top`/`w`/`h` in page pixels. Crops keep the portal watermark whole, or — `clear`,
 *  for whole-page pictures, where it would be a third of the page wide — out of the frame. */
function Photo({ src, box, round = false, clear = false }: { src?: string; box: [number, number, number, number]; round?: boolean; clear?: boolean }) {
  const [left, top, width, height] = box;
  return (
    <div className={c("photo", round ? "round" : "", clear ? "clear" : "")} style={{ left, top, width, height }}>
      {src && <img src={src} alt="" decoding="async" draggable={false} />}
    </div>
  );
}

const Logo = ({ paper = false }: { paper?: boolean }) => <Wordmark className={c("logo", paper ? "logoPaper" : "logoWhite")} dot={paper ? ORANGE : undefined} />;

function Line({ className, children, min = 0.55, label }: { className: string; children: string; min?: number; label: string }) {
  return (
    <Fit className={className} watch={children} min={min} lines={1} label={label}>
      {children}
    </Fit>
  );
}

const Kicker = ({ top, left, width, children }: { top: number; left?: number; width?: number; children: string }) => (
  <div style={{ position: "absolute", top, left: left ?? "var(--mx)", width: width ?? "calc(100% - 2 * var(--mx))" }}>
    <Line className={c("caps", "kicker", "one")} label={children}>
      {children}
    </Line>
  </div>
);

function Footer() {
  return (
    <footer className={s.foot}>
      <span>Provident Real Estate Broker L.L.C&nbsp; · &nbsp;ORN 1933</span>
      <span>800ESTATE&nbsp; · &nbsp;providentestate.com</span>
      <small>PROVIDENT® is a registered trademark since 2008</small>
      <small>Copyright © {new Date().getFullYear()} Provident Real Estate</small>
    </footer>
  );
}

const Folio = ({ l, no }: { l: Listing; no: number }) => (
  <footer className={s.folio}>
    <span>{placeCommas(l)}</span>
    <span>{no}</span>
  </footer>
);

/** Label over value, in columns between two rules. */
function Figures({ rows, cols, className }: { rows: [string, string][]; cols: number; className: string }) {
  const shown = rows.filter(([, v]) => !!v).slice(0, cols);
  return (
    <div className={c("figs", className)} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {shown.map(([k, v]) => (
        <div key={k}>
          <div className={c("caps", "label")}>{k}</div>
          <Line className={c("value", "one")} label={k}>
            {v}
          </Line>
        </div>
      ))}
    </div>
  );
}

function Details({ rows, className }: { rows: [string, string][]; className: string }) {
  return (
    <dl className={c("details", className)}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            <Fit className={s.val} watch={v} min={0.7} lines={2} label={k}>
              {v}
            </Fit>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const Bullets = ({ items, className }: { items: string[]; className: string }) => (
  <ul className={c("bullets", className)}>
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

function Copy({ paras, className, label }: { paras: string[]; className: string; label: string }) {
  return (
    <Fit className={c("copy", className)} watch={paras} min={0.75} label={label}>
      {paras.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </Fit>
  );
}

/* ── Tier 1 ───────────────────────────────────────────────────────────────── */

function tier1({ l, slots }: Item): [string, ReactNode][] {
  const pic = (i: number) => l.photos[slots[1][i]] ?? l.photos[0];
  const t = story(l, 1);
  const about = clipParas(t.about, 1100);
  // A short description leaves half the column empty: its feature lines go under it.
  const room = Math.floor((1100 - about.join("").length) / 95) - 1;
  const lines = room >= 3 ? featureLines(l, Math.min(room, 9)) : [];
  return [
    [
      "Cover",
      <Sheet key="1">
        <Photo src={pic(0)} box={[0, 0, 1240, 1009]} />
        <div className={s.t1shade} />
        <Logo />
        <span className={c("caps", "deal")}>{forLabel(l)}</span>
        <Kicker top={1073}>{[...new Set([buildingName(l), l.community])].join(" · ")}</Kicker>
        <Fit className={s.t1title} watch={tagLine(l)} min={0.6} lines={2} label="Headline">
          {tagLine(l)}
        </Fit>
        <div className={s.t1price}>
          <span>{price(l)}</span>
          {perSqft(l) && <small>{perSqft(l)} / sqft</small>}
        </div>
        <Figures
          className="t1figs"
          cols={4}
          rows={[["Bedrooms", bedsShort(l)], ["Size", sqftShort(l.size)], ["Type", l.propertyType], ["Completion", l.completion], ["Fit-out", l.segment === "Commercial" ? (l.furnishing ?? "") : ""]]}
        />
        <Footer />
      </Sheet>,
    ],
    [
      "About",
      <Sheet key="2">
        <Logo paper />
        <Photo src={pic(1)} box={[92, 189, 1056, 520]} round />
        <Kicker top={763}>About this property</Kicker>
        <div className={s.t1about}>
          <Copy className="t1copy" paras={about} label="Description" />
          {lines.length > 0 && <Bullets items={lines} className="t1lines" />}
        </div>
        <Kicker top={763} left={748} width={400}>Property details</Kicker>
        <Details className="t1details" rows={detailRows(l, ["Offering Type", "Property Type", "Completion", "Community", "City", "Reference"])} />
        <Photo src={pic(2)} box={[748, 1223, 400, 356]} round />
        <Footer />
      </Sheet>,
    ],
    [
      "Gallery",
      <Sheet key="3">
        <Logo paper />
        <Kicker top={195}>{buildingName(l)}</Kicker>
        <div className={s.t1place}>
          <Line className={s.one} label="Community">
            {cityLine(l)}
          </Line>
        </div>
        <Photo src={pic(3)} box={[92, 325, 1056, 560]} round />
        <Photo src={pic(4)} box={[92, 905, 628, 339]} round />
        <Photo src={pic(5)} box={[740, 905, 408, 339]} round />
        <Photo src={pic(6)} box={[92, 1264, 408, 339]} round />
        <Photo src={pic(7)} box={[520, 1264, 628, 339]} round />
        <Footer />
      </Sheet>,
    ],
  ];
}

/* ── Tier 2 ───────────────────────────────────────────────────────────────── */

function tier2({ l, slots }: Item): [string, ReactNode][] {
  const pic = (i: number) => l.photos[slots[2][i]] ?? l.photos[0];
  const t = story(l, 2);
  const location = clipParas(t.location, 400);
  const hasPlace = location.length > 0 || t.nearby.length > 0;
  const amenities = t.amenitiesUsed && hasPlace ? [] : l.amenities.slice(0, hasPlace ? 6 : 12);
  const tags = (l.tags.length ? l.tags : [l.title]).slice(0, 4);
  const community = t.community.items.slice(0, 8);
  return [
    [
      "Cover",
      <Sheet key="1" tone="navy">
        <Photo src={pic(0)} box={[0, 0, 1240, 1754]} clear />
        <div className={s.t2shade} />
        <Logo />
        <span className={c("caps", "deal")}>{forLabel(l)}</span>
        <div className={s.t2tags}>
          {tags.map((x) => (
            <Line key={x} className={s.one} label="Headline">
              {x}
            </Line>
          ))}
        </div>
        <div className={s.t2where}>
          <Line className={c("caps", "one")} label="Building">
            {buildingName(l)}
          </Line>
          <p>{cityLine(l)}</p>
        </div>
        <div className={s.t2price}>{price(l)}</div>
        <Footer />
      </Sheet>,
    ],
    [
      "About",
      <Sheet key="2">
        <Photo src={pic(1)} box={[0, 0, 1240, 869]} />
        <Kicker top={939}>About this property</Kicker>
        <div className={s.t2title}>
          <Line className={s.one} label="Headline">
            {tagLine(l)}
          </Line>
        </div>
        <Figures className="t2figs" cols={5} rows={[["Price", price(l)], ["Per sqft", perSqft(l)], ["Bedrooms", bedsShort(l)], ["Bathrooms", l.baths], ["Size", sqftShort(l.size)], ["Type", l.propertyType]]} />
        <Copy className="t2copy" paras={clipParas(t.about, 720)} label="Description" />
        <Footer />
      </Sheet>,
    ],
    [
      "Features",
      <Sheet key="3">
        <Logo paper />
        <Photo src={pic(2)} box={[92, 189, 1056, 680]} round />
        <Kicker top={969} width={500}>Property features</Kicker>
        <Bullets items={featureLines(l, 8)} className="t2features" />
        <Photo src={pic(3)} box={[648, 889, 500, 715]} round />
        <Footer />
      </Sheet>,
    ],
    [
      "Community",
      <Sheet key="4" tone="navy">
        <Photo src={pic(4)} box={[0, 0, 1240, 760]} />
        <Kicker top={835}>{t.community.title}</Kicker>
        <ul className={c("bullets", "t2community")} style={{ gridTemplateRows: `repeat(${Math.max(Math.ceil(community.length / 2), 1)}, 60px)` }}>
          {community.map((x) => (
            <li key={x}>
              <Line className={s.one} label="Community">
                {x}
              </Line>
            </li>
          ))}
        </ul>
        <Photo src={pic(5)} box={[92, 1145, 518, 451]} round />
        <Photo src={pic(6)} box={[630, 1145, 518, 451]} round />
        <Footer />
      </Sheet>,
    ],
    [
      "Details",
      <Sheet key="5">
        <Logo paper />
        <Photo src={pic(7)} box={[92, 189, 1056, 560]} round />
        <Kicker top={807} width={500}>Property details</Kicker>
        <Details
          className="t2details"
          rows={detailRows(l, ["Offering Type", "Property Type", "Category", "Developer", "Furnishing", "Completion", "Sub-community", "Community", "City", "Reference"])}
        />
        <div className={s.t2side}>
          {amenities.length > 0 && (
            <div>
              <div className={c("caps", "kicker")}>Amenities</div>
              <Bullets items={amenities} className="t2amenities" />
            </div>
          )}
          {hasPlace && (
            <div>
              <div className={c("caps", "kicker")}>Location</div>
              {location.length > 0 && <Copy className="t2location" paras={location} label="Location" />}
              {t.nearby.length > 0 && <Bullets items={t.nearby.slice(0, 5)} className="t2amenities" />}
            </div>
          )}
        </div>
        <Footer />
      </Sheet>,
    ],
  ];
}

/* ── Tier 3 ───────────────────────────────────────────────────────────────── */

function tier3({ l, slots }: Item, start: number): [string, ReactNode][] {
  const pic = (i: number) => l.photos[slots[3][i]] ?? l.photos[0];
  const t = story(l, 3);
  const [first, second, ...others] = [...t.about, ...(l.intro.length ? (l.area?.paras ?? []) : [])];
  const third = clipParas(others, 640);
  const rows = detailRows(l, ["Price", "Per sqft", "Offering Type", "Property Type", "Category", "Furnishing", "Completion", "Unit size", "Sub-community", "Community", "City", "Reference"]);
  const half = Math.ceil(rows.length / 2);
  const lastPair = slots[3].length > 10;
  /** Two pictures, edge to edge, each about its own shape — so the watermark stays its usual size. */
  const pair = (a: string | undefined, b: string | undefined, key: string): ReactNode => (
    <Sheet key={key} wide>
      <Photo src={a} box={[0, 0, 1240, 867]} />
      <Photo src={b} box={[0, 887, 1240, 867]} />
    </Sheet>
  );
  const unused = l.photos.filter((_, i) => !slots[3].includes(i));
  /** Photo over a paragraph — two photos when the description has run out. */
  const withText = (i: number, key: string, h: number, paras: string[], no: number): ReactNode =>
    paras.length ? (
      <Sheet key={key} wide>
        <Photo src={pic(i)} box={[0, 0, 1240, h]} />
        <div className={s.t3text} style={{ top: h + 88, height: 1600 - h - 88 }}>
          <Copy className="t3copy" paras={paras} label="Description" />
        </div>
        <Folio l={l} no={no} />
      </Sheet>
    ) : (
      pair(pic(i), unused.shift() ?? pic(0), key)
    );
  return [
    [
      "Cover",
      <Sheet key="1" tone="navy" wide>
        <Photo src={pic(0)} box={[0, 0, 1240, 1754]} clear />
        <div className={s.t3shade} />
        <Logo />
        <div className={s.t3title}>
          <Fit className={s.t3h} watch={tagLine(l)} min={0.7} lines={2} label="Headline">
            {tagLine(l)}
          </Fit>
          <p>{placeCommas(l)}</p>
        </div>
      </Sheet>,
    ],
    [
      "Introduction",
      <Sheet key="2" wide>
        <Logo paper />
        <Kicker top={561}>{tagLine(l)}</Kicker>
        <Copy className="t3intro" paras={clipParas(first ? [first] : [], 520)} label="Introduction" />
        <div className={s.t3price}>{price(l)}</div>
        <Figures className="t3figs" cols={3} rows={[["Bedrooms", bedsShort(l)], ["Bathrooms", l.baths], ["Size", sqftShort(l.size)], ["Type", l.propertyType]]} />
        <Folio l={l} no={start + 1} />
      </Sheet>,
    ],
    ["Two photos", pair(pic(1), pic(2), "3")],
    ["Description", withText(3, "4", 1130, clipParas(second ? [second] : [], 620), start + 3)],
    ["Two photos", pair(pic(4), pic(5), "5")],
    [
      "Two photos",
      <Sheet key="6" wide>
        <Photo src={pic(6)} box={[150, 150, 940, 639]} round />
        <Photo src={pic(7)} box={[150, 814, 940, 639]} round />
        <Folio l={l} no={start + 5} />
      </Sheet>,
    ],
    ...(lastPair ? [["Two photos", pair(pic(10), pic(11), "7")] as [string, ReactNode]] : []),
    ["Description", withText(8, "8", 1060, third, start + (lastPair ? 7 : 6))],
    [
      "Details",
      <Sheet key="9" tone="warm" wide>
        <Photo src={pic(9)} box={[150, 150, 940, 639]} round />
        <Kicker top={871}>Property details</Kicker>
        <Details className="t3detailsL" rows={rows.slice(0, half)} />
        <Details className="t3detailsR" rows={rows.slice(half)} />
        <Folio l={l} no={start + (lastPair ? 8 : 7)} />
      </Sheet>,
    ],
  ];
}

/* ── closing pages ────────────────────────────────────────────────────────── */

function AgentBlock({ agent, qr, className }: { agent: Agent; qr: string | null; className: string }) {
  return (
    <div className={c("agent", className)}>
      {agent.photo && (
        <div className={s.shot}>
          <img src={agent.photo} alt="" draggable={false} style={{ transform: `scale(${agent.zoom})` }} />
        </div>
      )}
      <div className={s.who}>
        <Line className={c("name", "one")} label="Agent name">
          {agent.name}
        </Line>
        {agent.position && (
          <Line className={c("caps", "pos", "one")} label="Agent title">
            {agent.position}
          </Line>
        )}
        <p>
          {agent.mobile}
          <br />
          {agent.email}
        </p>
      </div>
      {qr && (
        <div className={s.qr}>
          <img src={qr} alt="Permit QR" draggable={false} />
        </div>
      )}
    </div>
  );
}

/** Tiers 1 and 2, and every brochure with several properties. */
function ClosingNavy({ items, agent }: { items: Item[]; agent: Agent }) {
  const many = items.length > 1;
  const codes = many ? items.filter((x) => x.qr) : [];
  const cols = codes.length <= 12 ? 6 : 10;
  return (
    <Sheet tone="navy">
      <Logo />
      <div className={c("caps", "ask")}>Ask us about</div>
      <h2 className={s.keys}>
        More than
        <br />
        the keys.
      </h2>
      <p className={s.help}>
        A move in Dubai often comes with more to arrange.
        <br />
        We can help with that too — just ask your agent.
      </p>
      {codes.length > 0 && (
        <div className={s.codes} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: cols === 6 ? "24px 40px" : "14px 24px" }}>
          {codes.map((x) => (
            <div key={x.l.id}>
              <span className={s.code}>
                <img src={x.qr!} alt={`Permit QR for ${x.l.ref}`} draggable={false} />
              </span>
              <Line className={s.one} label="Reference">
                {x.l.ref}
              </Line>
            </div>
          ))}
        </div>
      )}
      <div className={s.services}>
        {SERVICES.map((x) => (
          <div key={x.name}>
            <b>{x.name}:</b> {x.text}
          </div>
        ))}
      </div>
      <AgentBlock agent={agent} qr={many ? null : items[0].qr} className="agentNavy" />
      <Footer />
    </Sheet>
  );
}

/** Tier 3 on its own: the cover picture again, fading into navy. */
function ClosingPhoto({ item, agent }: { item: Item; agent: Agent }) {
  const { l, slots, qr } = item;
  return (
    <Sheet tone="navy" wide>
      <Photo src={l.photos[slots[3][0]] ?? l.photos[0]} box={[0, 0, 1240, 875]} />
      <div className={s.t3fade} />
      <Logo />
      <div className={c("caps", "ask")}>Ask us about</div>
      <h2 className={s.keys}>More than the keys.</h2>
      <p className={s.help}>
        A move in Dubai often comes with more to arrange.
        <br />
        We can help with that too — just ask your agent.
      </p>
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
      <AgentBlock agent={agent} qr={qr} className="agentPhoto" />
      <Footer />
    </Sheet>
  );
}

/* ── the brochure ─────────────────────────────────────────────────────────── */

export function tierPages(items: Item[], agent: Agent): BrochurePage[] {
  if (!items.length) return [];
  const pages: BrochurePage[] = [];
  const size = { w: PAGE.w, h: PAGE.h };
  for (const item of items) {
    const tier = tierOf(item.l);
    const start = pages.length + 1;
    const own = tier === 3 ? tier3(item, start) : tier === 2 ? tier2(item) : tier1(item);
    own.forEach(([name, node], i) => pages.push({ key: `${item.l.id}-${tier}-${i}`, name: `${item.l.ref} · ${name}`, node, ...size }));
  }
  const alone = items.length === 1 && tierOf(items[0].l) === 3;
  pages.push({ key: "closing", name: "Ask Us About", node: alone ? <ClosingPhoto item={items[0]} agent={agent} /> : <ClosingNavy items={items} agent={agent} />, ...size });
  return pages;
}
