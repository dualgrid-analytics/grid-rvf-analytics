import "@fontsource-variable/manrope";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "lenis/dist/lenis.css";
import "./style.css";
export const metadata = {
  title: "Grid RVF · Power grid analytics",
  description:
    "Compare California and Pakistan electricity demand, generation and forecast accuracy.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
