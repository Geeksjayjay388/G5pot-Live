import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <p className="eyebrow">No signal</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>CH —</h1>
      <p>That channel doesn't exist. <Link href="/">Back to CH 01 →</Link></p>
    </>
  );
}
