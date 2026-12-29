"use client";

/**
 * Just Sold / Just Listed / Just Rented editor. Property photo + bedrooms/bathrooms/sqft +
 * property type + location + price + agent (from the employee list, editable) + the agent's
 * DLD QR (preloaded, `_shared/permit-qr.ts`). Renders with renderListing(); exports via encodeCanvas().
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { logGeneratedPost } from "@/lib/store";
import { EMPLOYEES } from "@/lib/demo/employees";
import { ensurePostFont, isPostFontReady } from "@/tools/_shared/font";
import { IDENTITY_TRANSFORM, type Drawable, type PhotoTransform } from "@/tools/_shared/render";
import { usePermitQr } from "@/tools/_shared/permit-qr";
import { canvasSize, coverRect, headshotBoxFor, HEADLINES, LISTING_DESIGNS, LISTING_FORMATS, LISTING_LIMITS, photoBoxFor, renderListing, requiresFullSpecs, wholeZoom, type ListingDesign, type ListingFormat, type ListingVariant } from "./listing";
import { downloadBlob, encodeCanvas, formatBytes, type ExportResult } from "@/tools/_shared/export";
import { focalTransform } from "./focal";
import { locationOf, picturesOf, PRIMARY_PROJECTS, unitsOf } from "./primary";
import { ProjectPicker } from "./project-picker";
import { ListingSearch, PhotoOptions, PhotoStrip, useListingPhoto } from "./listing-photo";
import { agentOf, fieldsOf, hasBaths, hasBeds, type Listing } from "./secondary";
import { toDrawable } from "@/tools/_shared/use-post";
import { Counter, PhotoDropzone } from "@/tools/_shared/ui";

const MANUAL = "__manual__";

/** Design picker — one shared field set, seven layouts. */
function DesignPicker({ value, onChange }: { value: ListingDesign; onChange: (v: ListingDesign) => void }) {
  return (
    <div className="space-y-2">
      <Label>Design</Label>
      <div role="radiogroup" aria-label="Design" className="flex flex-wrap gap-1.5">
        {LISTING_DESIGNS.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={d.id === value}
            onClick={() => onChange(d.id)}
            className={cn("h-8 rounded-full border px-3 text-sm transition-colors", d.id === value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-navy-2/60 hover:text-foreground")}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Format picker — same content, two canvas sizes. */
function FormatPicker({ value, onChange }: { value: ListingFormat; onChange: (v: ListingFormat) => void }) {
  return (
    <div className="space-y-2">
      <Label>Format</Label>
      <div role="radiogroup" aria-label="Format" className="flex flex-wrap gap-1.5">
        {LISTING_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={f.id === value}
            onClick={() => onChange(f.id)}
            className={cn("h-8 rounded-full border px-3 text-sm transition-colors", f.id === value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-navy-2/60 hover:text-foreground")}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One-line size control shown right under an upload. */
function SizeRow({ id, transform, min = 1, onZoom, onReset }: { id: string; transform: PhotoTransform; min?: number; onZoom: (z: number) => void; onReset: () => void }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <label htmlFor={id} className="w-8 shrink-0">Size</label>
      <Minus className="size-3" />
      <input id={id} type="range" min={min} max={3} step="any" value={transform.zoom} onChange={(e) => onZoom(Number(e.target.value))} className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-muted accent-navy" />
      <Plus className="size-3" />
      <button type="button" onClick={onReset} className="ml-1 underline-offset-4 hover:text-foreground hover:underline">Reset</button>
    </div>
  );
}

export function ListingEditor({ variant, tool }: { variant: ListingVariant; tool: string }) {
  const [fontReady, setFontReady] = useState(false);
  const [fontError, setFontError] = useState<string | null>(null);
  useEffect(() => {
    ensurePostFont().then((r) => {
      setFontReady(r.ok);
      if (!r.ok) setFontError(r.error ?? "Font failed to load.");
    });
  }, []);

  const isRented = variant === "just-rented";
  const fullSpecs = requiresFullSpecs(variant);

  const [design, setDesign] = useState<ListingDesign>("plain");
  const [format, setFormat] = useState<ListingFormat>("post");
  const [typedPhoto, setPhoto] = useState<Drawable | null>(null);
  /** The photo as the user moved it; null while it sits where its subject was found. */
  const [movedT, setMovedT] = useState<PhotoTransform | null>(null);
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [sqft, setSqft] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [location, setLocation] = useState("");
  const [price, setPrice] = useState("");
  const [agentId, setAgentId] = useState<string>(EMPLOYEES[0]?.id ?? MANUAL);
  const [agentName, setAgentName] = useState(EMPLOYEES[0]?.fullName ?? "");
  const [agentTitle, setAgentTitle] = useState(EMPLOYEES[0]?.designation ?? "");
  const [headshot, setHeadshot] = useState<Drawable | null>(null);
  const [headshotT, setHeadshotT] = useState<PhotoTransform>(IDENTITY_TRANSFORM);
  const qr = usePermitQr();
  // Just Sold only: SECONDARY = a resale, typed in (the original form); PRIMARY = an off-plan unit
  // sold by the developer, filled from the saved project database the brochure uses.
  const hasSourcePicker = variant === "just-sold";
  const [saleSource, setSaleSource] = useState<"primary" | "secondary">("secondary");
  const isPrimary = hasSourcePicker && saleSource === "primary";
  const [projectId, setProjectId] = useState(PRIMARY_PROJECTS[0]?.id ?? "");
  const [unitIndex, setUnitIndex] = useState(0);
  const [pictureUrl, setPictureUrl] = useState<string | null>(null);
  const project = PRIMARY_PROJECTS.find((p) => p.id === projectId) ?? PRIMARY_PROJECTS[0];
  const units = project ? unitsOf(project.data) : [];
  // Just Listed only: pick a company listing and it fills the form, as on the portal.
  const hasListings = variant === "just-listed";
  const [listing, setListing] = useState<Listing | null>(null);
  const listingPhoto = useListingPhoto();
  const photo = hasListings ? listingPhoto.photo : typedPhoto;
  const photoBox = useMemo(() => photoBoxFor(design, format), [design, format]);
  const autoT = useMemo(() => (photo ? focalTransform(photo, photoBox) : IDENTITY_TRANSFORM), [photo, photoBox]);
  const photoT = movedT ?? autoT;
  const minZoom = photo ? wholeZoom(photo, photoBox) : 1;
  const movePhoto = (next: (t: PhotoTransform) => PhotoTransform) => photo && setMovedT((t) => coverRect(photo, photoBox, next(t ?? autoT), minZoom).clamped);
  function pickListing(l: Listing) {
    const f = fieldsOf(l);
    setListing(l);
    setBedrooms(f.bedrooms);
    setBathrooms(f.bathrooms);
    setSqft(f.sqft);
    setPropertyType(f.propertyType);
    setLocation(f.location);
    setPrice(f.price);
    pickListingPhoto(l, 0);
    selectAgent(agentOf(l).id);
  }
  function pickListingPhoto(l: Listing, index: number) {
    listingPhoto.pick(l, index);
    setMovedT(null);
  }
  /** Back to an empty form; the agent and an own photo stay. */
  function clearListing() {
    setListing(null);
    for (const set of [setBedrooms, setBathrooms, setSqft, setPropertyType, setLocation, setPrice]) set("");
    if (listingPhoto.source?.kind === "listing") listingPhoto.clear();
  }
  const photoReq = useRef(0);
  function pickPicture(url: string) {
    setPictureUrl(url);
    setMovedT(null);
    const req = ++photoReq.current;
    toDrawable(url).then((img) => req === photoReq.current && setPhoto(img)).catch((e) => setError((e as Error).message));
  }
  /** Fill every property field from a project + unit type (all stay editable). */
  function fillPrimary(id: string, unit: number) {
    const p = PRIMARY_PROJECTS.find((x) => x.id === id);
    if (!p) return;
    const u = unitsOf(p.data)[unit] ?? unitsOf(p.data)[0];
    setProjectId(id);
    setUnitIndex(unit);
    setBedrooms(u.bedrooms);
    setPropertyType(u.propertyType);
    setLocation(locationOf(p.data));
    setPrice(u.price);
    const first = picturesOf(p.data)[0];
    if (first) pickPicture(first);
  }
  /** Your own photo replaces a project picture (and cancels one still loading). */
  async function uploadPhoto(f: File) {
    const req = ++photoReq.current;
    try {
      if (hasListings) {
        await listingPhoto.own(f);
        setMovedT(null);
        return setError(null);
      }
      const d = await toDrawable(f);
      if (req !== photoReq.current) return;
      setPictureUrl(null);
      setPhoto(d);
      setMovedT(null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function pickSaleSource(s: "primary" | "secondary") {
    setSaleSource(s);
    if (s === "primary") fillPrimary(projectId, unitIndex);
    else {
      // Back to the resale form as it always was: empty property fields, the user's own photo.
      photoReq.current++;
      setPictureUrl(null);
      setPhoto(null);
      setMovedT(null);
      setBedrooms("");
      setPropertyType("");
      setLocation("");
      setPrice("");
    }
  }
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState<{ key: string; result: ExportResult } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Agent picked from the list → prefill name, designation, headshot (all editable afterwards).
  const headshotReq = useRef(0);
  function selectAgent(id: string) {
    setAgentId(id);
    const e = EMPLOYEES.find((x) => x.id === id);
    if (!e) return;
    setAgentName(e.fullName);
    setAgentTitle(e.designation);
    setHeadshotT(IDENTITY_TRANSFORM);
    const req = ++headshotReq.current;
    if (e.photoUrl) toDrawable(e.photoUrl).then((img) => req === headshotReq.current && setHeadshot(img)).catch(() => {});
    else setHeadshot(null);
  }
  useEffect(() => {
    const e = EMPLOYEES[0];
    if (!e?.photoUrl) return;
    let alive = true;
    toDrawable(e.photoUrl).then((img) => alive && headshotReq.current === 0 && setHeadshot(img)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const input = useMemo(
    () => ({ variant, design, format, photo, photoTransform: photoT, bedrooms, bathrooms, sqft, propertyType, location, price, agentName, agentTitle, headshot, headshotTransform: headshotT, qr, showPlaceholders: true }),
    [variant, design, format, photo, photoT, bedrooms, bathrooms, sqft, propertyType, location, price, agentName, agentTitle, headshot, headshotT, qr],
  );

  const size = canvasSize(format);

  // Live preview
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fontReady) return;
    const frame = requestAnimationFrame(() => {
      const scale = Math.min(1, 1080 / size.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(size.width * scale * dpr);
      const h = Math.round(size.height * scale * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) renderListing(ctx, input, scale * dpr);
    });
    return () => cancelAnimationFrame(frame);
  }, [input, fontReady, size.width, size.height]);

  const headshotBox = headshotBoxFor(design, format);

  // Drag in the preview: inside the headshot circle moves the headshot, anywhere else moves the property photo.
  const drag = useRef<{ x: number; y: number; target: "photo" | "headshot" } | null>(null);
  function hitTarget(e: React.PointerEvent<HTMLCanvasElement>): "photo" | "headshot" {
    const r = e.currentTarget.getBoundingClientRect();
    const k = size.width / r.width;
    const x = (e.clientX - r.left) * k;
    const y = (e.clientY - r.top) * k;
    return headshot && Math.hypot(x - headshotBox.cx, y - headshotBox.cy) <= headshotBox.w / 2 ? "headshot" : "photo";
  }
  function moveBy(target: "photo" | "headshot", dx: number, dy: number) {
    if (target === "photo") movePhoto((t) => ({ ...t, offsetX: t.offsetX + dx, offsetY: t.offsetY + dy }));
    if (target === "headshot" && headshot) setHeadshotT((t) => coverRect(headshot, headshotBox, { ...t, offsetX: t.offsetX + dx, offsetY: t.offsetY + dy }).clamped);
  }

  const problems: string[] = [];
  if (hasListings && listingPhoto.failed) problems.push("That photo couldn’t be loaded. Pick another.");
  else if (hasListings && listingPhoto.sharpening) problems.push("Sharpening the photo…");
  else if (hasListings && listingPhoto.loading) problems.push("Loading the photo…");
  else if (!photo) problems.push("Upload the property photo.");
  // Primary units can be studios or offices, which have no bedroom count.
  if (!bedrooms.trim() && !isPrimary && !(listing && !hasBeds(listing))) problems.push("Add the number of bedrooms.");
  if (fullSpecs && !bathrooms.trim() && !(listing && !hasBaths(listing))) problems.push("Add the number of bathrooms.");
  if (fullSpecs && !sqft.trim()) problems.push("Add the area (sq ft).");
  if (!propertyType.trim()) problems.push("Add the property type.");
  if (!location.trim()) problems.push("Add the location.");
  if (!price.trim()) problems.push("Add the price.");
  if (!agentName.trim()) problems.push("Add the agent name.");
  if (!headshot) problems.push("Add the agent headshot.");
  if (!qr) problems.push("Loading the DLD permit QR…");
  const canGenerate = fontReady && problems.length === 0 && !busy;

  const stateKey = JSON.stringify([variant, design, format, !!photo, hasListings && listingPhoto.url, photoT, bedrooms, bathrooms, sqft, propertyType, location, price, agentName, agentTitle, !!headshot, headshotT, !!qr]);
  const result = exported?.key === stateKey ? exported.result : null;

  async function generate() {
    if (!isPostFontReady()) return setError("The locked brand font is not loaded. Please reload the page.");
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      renderListing(ctx, { ...input, showPlaceholders: false }, 1);
      const out = await encodeCanvas(canvas);
      setExported({ key: stateKey, result: out });
      const slug = [propertyType, location].filter(Boolean).join(" ").trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
      downloadBlob(out.blob, `${HEADLINES[variant].replace(" ", "-")}${slug ? `-${slug}` : ""}.${out.extension}`);
      logGeneratedPost({ tool, templateId: isPrimary ? `provident-${variant}-primary` : `provident-${variant}`, subject: [listing?.ref, [propertyType, location].filter(Boolean).join(" in ") || agentName.trim()].filter(Boolean).join(" · "), source: agentId === MANUAL ? "manual" : "demo", employeeId: agentId === MANUAL ? undefined : agentId, format: out.extension, bytes: out.bytes });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const load = (set: (d: Drawable) => void, after?: () => void) => async (f: File) => {
    try {
      set(await toDrawable(f));
      after?.();
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="space-y-6">
        <DesignPicker value={design} onChange={(d) => { setDesign(d); setMovedT(null); setHeadshotT(IDENTITY_TRANSFORM); }} />
        <FormatPicker value={format} onChange={(f) => { setFormat(f); setMovedT(null); setHeadshotT(IDENTITY_TRANSFORM); }} />

        {hasSourcePicker && (
          <div className="space-y-2">
            <Label>Source</Label>
            <div role="radiogroup" aria-label="Source" className="flex flex-wrap gap-1.5">
              {(["primary", "secondary"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === saleSource}
                  onClick={() => pickSaleSource(s)}
                  className={cn("h-8 rounded-full border px-3 text-sm transition-colors", s === saleSource ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-navy-2/60 hover:text-foreground")}
                >
                  {s === "primary" ? "Primary" : "Secondary"}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{isPrimary ? "An off-plan unit sold by the developer — pick the project and unit, everything fills in (and stays editable)." : "A resale — type the property details in."}</p>
          </div>
        )}

        {isPrimary && project && (
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="space-y-2">
              <Label>Project</Label>
              <ProjectPicker value={projectId} onChange={(id) => fillPrimary(id, 0)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="primary-unit">Unit type</Label>
              <Select id="primary-unit" value={String(unitIndex)} onChange={(e) => fillPrimary(projectId, Number(e.target.value))}>
                {units.map((u, i) => <option key={i} value={i}>{u.label}</option>)}
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Project photo</Label>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {picturesOf(project.data).map((url) => (
                  <button key={url} type="button" onClick={() => pickPicture(url)} aria-pressed={url === pictureUrl} className={cn("h-12 w-[4.5rem] shrink-0 overflow-hidden rounded-md border-2 transition-colors", url === pictureUrl ? "border-primary" : "border-transparent hover:border-navy-2/60")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">From the project&apos;s saved pictures, the same set the brochure uses — or upload your own below.</p>
            </div>
          </div>
        )}

        {hasListings && (
          <div className="space-y-3 border-t pt-5">
            <ListingSearch value={listing} onPick={pickListing} onClear={clearListing} />
            {listing && <PhotoStrip listing={listing} photo={listingPhoto} onPick={(i) => pickListingPhoto(listing, i)} />}
          </div>
        )}

        {/* Property */}
        <div className="space-y-2">
          <Label>Property photo</Label>
          <PhotoDropzone compact={!!photo} label={photo ? "Replace photo" : undefined} onFile={uploadPhoto} />
          {photo && <SizeRow id="photo-size" transform={photoT} min={minZoom} onZoom={(z) => movePhoto((t) => ({ ...t, zoom: z }))} onReset={() => setMovedT(null)} />}
          <p className="text-xs text-muted-foreground">Placed on the main part of the photo automatically. Drag it to move, or make it smaller to show the whole photo.</p>
        </div>
        {hasListings && <PhotoOptions photo={listingPhoto} />}

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="bedrooms">Bedrooms</Label>
              <Counter value={bedrooms} max={LISTING_LIMITS.bedrooms} />
            </div>
            <Input id="bedrooms" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} placeholder="e.g. 2" inputMode="numeric" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="bathrooms">Bathrooms</Label>
              <Counter value={bathrooms} max={LISTING_LIMITS.bathrooms} />
            </div>
            <Input id="bathrooms" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} placeholder={fullSpecs ? "e.g. 3" : "Optional"} inputMode="numeric" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="sqft">Sq ft</Label>
              <Counter value={sqft} max={LISTING_LIMITS.sqft} />
            </div>
            <Input id="sqft" value={sqft} onChange={(e) => setSqft(e.target.value)} placeholder={fullSpecs ? "e.g. 1,463" : "Optional"} />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="propertyType">Property type</Label>
            <Counter value={propertyType} max={LISTING_LIMITS.propertyType} />
          </div>
          <Input id="propertyType" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} placeholder="e.g. Apartment" />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="location">Location</Label>
            <Counter value={location} max={LISTING_LIMITS.location} />
          </div>
          <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Majan Island" />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="price">Price{isRented && <span className="text-muted-foreground"> · shown with /year</span>}</Label>
            <Counter value={price} max={LISTING_LIMITS.price} />
          </div>
          <Input id="price" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={isRented ? "e.g. AED 120,000" : "e.g. AED 4,100,000"} />
        </div>

        {/* Agent */}
        <div className="space-y-3 border-t pt-5">
          <div className="space-y-2">
            <Label htmlFor="agent">Agent</Label>
            <Select id="agent" value={agentId} onChange={(e) => selectAgent(e.target.value)}>
              {EMPLOYEES.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
              <option value={MANUAL}>Type manually…</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="agentName">Name</Label>
                <Counter value={agentName} max={LISTING_LIMITS.agentName} />
              </div>
              <Input id="agentName" value={agentName} onChange={(e) => setAgentName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="agentTitle">Designation</Label>
                <Counter value={agentTitle} max={LISTING_LIMITS.agentTitle} />
              </div>
              <Input id="agentTitle" value={agentTitle} onChange={(e) => setAgentTitle(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <PhotoDropzone compact label={headshot ? "Replace headshot" : "Add headshot"} onFile={load(setHeadshot, () => setHeadshotT(IDENTITY_TRANSFORM))} />
            {headshot && <SizeRow id="headshot-size" transform={headshotT} onZoom={(z) => setHeadshotT((t) => coverRect(headshot, headshotBox, { ...t, zoom: z }).clamped)} onReset={() => setHeadshotT(IDENTITY_TRANSFORM)} />}
          </div>
        </div>

        {/* Generate */}
        <div className="space-y-3 border-t pt-5">
          {fontError && <p className="text-sm text-destructive">{fontError}</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!fontError && problems.length > 0 && <p className="text-xs text-muted-foreground">{problems[0]}</p>}
          <Button type="button" onClick={generate} disabled={!canGenerate}>
            <Download /> {busy ? "Generating…" : result ? "Download again" : `Generate ${HEADLINES[variant]} Post`}
          </Button>
          {result && <p className="text-xs text-muted-foreground">Saved as {result.format.toUpperCase()} · {formatBytes(result.bytes)} · {size.width}×{size.height}</p>}
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-2">
        <div className="relative mx-auto max-h-[78vh] overflow-hidden rounded-xl border bg-navy" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
          <canvas
            ref={canvasRef}
            className={cn("block h-full w-full touch-none", (photo || headshot) && "cursor-grab active:cursor-grabbing")}
            onPointerDown={(e) => {
              if (!photo && !headshot) return;
              drag.current = { x: e.clientX, y: e.clientY, target: hitTarget(e) };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const k = size.width / e.currentTarget.getBoundingClientRect().width;
              moveBy(drag.current.target, (e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k);
              drag.current = { ...drag.current, x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />
          {!fontReady && !fontError && <div className="absolute inset-0 flex items-center justify-center text-sm text-paper/70">Loading design…</div>}
        </div>
        <p className="text-center text-xs text-muted-foreground">Drag the photo to move it · drag inside the circle to move the headshot</p>
      </div>
    </div>
  );
}
