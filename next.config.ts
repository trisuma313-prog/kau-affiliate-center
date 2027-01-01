import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/go/:id([0-9][a-zA-Z0-9-]*)",
          has: [
            {
              type: "header",
              key: "user-agent",
              value:
                "^(?:[Ww]hats[Aa]pp/.*|.*(?:facebookexternalhit|Facebot|meta-externalagent|meta-externalfetcher|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot).*)$",
            },
          ],
          destination: "/go/preview/:id",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
