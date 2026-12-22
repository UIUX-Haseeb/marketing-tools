/**
 * QR Code Directory: the designer's PVH Table Tent Studio (guest QR table tent, A4),
 * a self-contained page in public/tools/qr-code-directory/studio/.
 */
export default function QrCodeDirectory() {
  return (
    <iframe
      src="/tools/qr-code-directory/studio/index.html"
      title="QR table tent studio"
      className="h-[calc(100vh-13rem)] min-h-[720px] w-full rounded-xl border bg-card"
    />
  );
}
