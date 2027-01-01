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
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "18px",
          },
        },
        React.createElement(
          "svg",
          {
            width: 210,
            height: 210,
            viewBox: "0 0 64 64",
            fill: "none",
            xmlns: "http://www.w3.org/2000/svg",
          },
          React.createElement("path", {
            d: "M22 25 V19 Q22 9 32 9 Q42 9 42 19 V25",
            stroke: "#fef3c7",
            strokeWidth: 4.5,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            fill: "none",
          }),
          React.createElement("path", {
            d: "M14 23 L50 23 L53 50 Q53 56 47 56 L17 56 Q11 56 11 50 Z",
            fill: "#fef3c7",
            stroke: "#fef3c7",
            strokeWidth: 1.5,
            strokeLinejoin: "round",
          }),
          React.createElement("circle", {
            cx: 22,
            cy: 30,
            r: 2.5,
            fill: "#ea580c",
          }),
          React.createElement("circle", {
            cx: 42,
            cy: 30,
            r: 2.5,
            fill: "#ea580c",
          }),
          React.createElement("path", {
            d: "M32 34 L34.8 40.2 L41 43 L34.8 45.8 L32 52 L29.2 45.8 L23 43 L29.2 40.2 Z",
            fill: "#ea580c",
          })
        )
      ),
      React.createElement(
        "div",
        {
          style: {
            display: "flex",
            fontSize: "68px",
            fontWeight: "bold",
            letterSpacing: "4px",
            color: "#fef3c7",
            lineHeight: 1,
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
