/** The photo-placement prompt, word for word as approved. Only the three fields are filled in. */

export const PROMPT_FORMATS = ["flyer", "post", "story"] as const;
export type PromptFormat = (typeof PROMPT_FORMATS)[number];

export type PromptFields = { format: PromptFormat; focalPoint: string; text: string };

/** Empty fields stay in [brackets], so it is clear what is still missing. */
export function buildPhotoPrompt({ format, focalPoint, text }: PromptFields) {
  return `Use the Provident brand skill to make a ${format} from this photo.

The focal point is ${focalPoint.trim().replace(/\.+$/, "") || "[the tower on the left / the villa / the pool / the couple]"}.

Before designing, look at the photo and mark the exact area the focal point covers, including its full top and edges. Then:
- Zoom in and move the photo so the focal point is the largest thing in the picture. Don't just centre it.
- Keep all of it visible. Don't crop the top of the building or anyone's face.
- Crop out empty sky, road or blank wall.
- Place the text in the space beside, above or below it, never over it.
- Use a smooth gradient that is strongest behind the text and fades before it reaches the focal point.

Check the finished design. If the focal point is small, cut off, covered or mostly surrounded by sky, reframe it and try again. If the photo can't work in this shape, tell me and suggest what kind of photo to use.

Text to include:
${text.trim() || "[headline, price, location, contact and permit details]"}`;
}
