import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #090d1a 0%, #03050b 100%)",
          borderRadius: 112,
          border: "16px solid #f59e0b",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 260,
            height: 260,
            borderRadius: 68,
            background: "linear-gradient(135deg, #fbbf24 0%, #d97706 100%)",
            color: "#090d1a",
            fontSize: 176,
            fontWeight: 900,
            letterSpacing: "-0.04em",
          }}
        >
          K
        </div>
        <div
          style={{
            marginTop: 22,
            color: "#fbbf24",
            fontSize: 38,
            fontWeight: 800,
            letterSpacing: "0.18em",
          }}
        >
          KAU
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}