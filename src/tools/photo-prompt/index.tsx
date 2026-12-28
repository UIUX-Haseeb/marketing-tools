"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { buildPhotoPrompt, PROMPT_FORMATS, type PromptFormat } from "./prompt";

/** Photo Placement Prompt: fill in three fields, copy the prompt, paste it into Claude with the photo. */
export default function PhotoPromptTool() {
  const [format, setFormat] = useState<PromptFormat>("post");
  const [focalPoint, setFocalPoint] = useState("");
  const [text, setText] = useState("");
  /** The prompt last copied: the button says "Copied" until something changes. */
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const output = useRef<HTMLPreElement>(null);

  const prompt = buildPhotoPrompt({ format, focalPoint, text });
  const isCopied = copied === prompt;

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(prompt);
      setFailed(false);
    } catch {
      // Clipboard blocked: select the prompt so it can be copied by hand.
      if (output.current) window.getSelection()?.selectAllChildren(output.current);
      setFailed(true);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr]">
      <div className="space-y-5">
        <div className="space-y-2">
          <Label>Format</Label>
          <div role="radiogroup" aria-label="Format" className="flex flex-wrap gap-1.5">
            {PROMPT_FORMATS.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={f === format}
                onClick={() => setFormat(f)}
                className={cn("h-8 rounded-full border px-3 text-sm capitalize transition-colors", f === format ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-navy-2/60 hover:text-foreground")}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="focal-point">Focal point</Label>
          <Input id="focal-point" value={focalPoint} onChange={(e) => setFocalPoint(e.target.value)} placeholder="e.g. the tower on the left" />
          <p className="text-xs text-muted-foreground">The one thing people should notice first: a tower, villa, pool or person.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="design-text">Text to include</Label>
          <Textarea id="design-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Headline\nPrice\nLocation\nContact\nPermit details"} />
        </div>
      </div>

      <div className="min-w-0 space-y-4 self-start rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Copy it, then paste it into Claude with your photo attached.</p>
          <Button type="button" onClick={copy}>
            {isCopied ? <Check /> : <Copy />} {isCopied ? "Copied" : "Copy prompt"}
          </Button>
        </div>
        <p role="status" className={cn("text-xs text-destructive", !failed && "sr-only")}>
          {failed ? "Your browser blocked copying. The prompt is selected, so press ⌘C or Ctrl+C." : isCopied ? "Prompt copied" : ""}
        </p>
        <pre ref={output} className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{prompt}</pre>
      </div>
    </div>
  );
}
