import "server-only";
import QRCode from "qrcode";

/** SVG QR for a gate code. Codes are [A-Z0-9-] only, so the markup is safe to inline. */
export function qrSvg(code: string) {
  return QRCode.toString(code, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
}
