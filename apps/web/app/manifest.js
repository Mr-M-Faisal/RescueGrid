export default function manifest() {
  return {
    name: "RescueGrid Simulation",
    short_name: "RescueGrid",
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
