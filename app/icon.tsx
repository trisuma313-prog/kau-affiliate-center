import { ImageResponse } from "next/og";
import React from "react";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #f97316 0%, #ea580c 55%, #0f172a 100%)",
          borderRadius: "108px",
          color: "#ffffff",
          border: "14px solid #fbbf24",
        },
      },
      React.createElement(
        "div",
        {
          style: {
            fontSize: "190px",
            lineHeight: 1,
            marginBottom: "12px",
          },
        },
        "🛍️"
      ),
      React.createElement(
        "div",
        {
          style: {
            fontSize: "68px",
            fontWeight: "bold",
            letterSpacing: "4px",
            color: "#fef3c7",
          },
        },
        "KAU"
      )
    ),
    {
      ...size,
    }
  );
}
