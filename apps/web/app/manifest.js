export default function manifest() {
  return {
    name: "RescueGrid Simulation",
    short_name: "RescueGrid",
    id: "/",
    scope: "/",
    lang: "en",
    description:
      "Fictional emergency coordination exercises in English and Urdu",
    shortcuts: [
      { name: "Report a test incident", url: "/report" },
      { name: "Sign in", url: "/login" },
    ],
    start_url: "/",
    display: "standalone",
    background_color: "#f8faf9",
    theme_color: "#007968",
    icons: [192, 512].map((size) => ({
      src: "/icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
