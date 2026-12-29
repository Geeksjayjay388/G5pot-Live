import { getEvents } from "@/lib/data";
import EventsClient from "@/components/EventsClient";

export const revalidate = 3600;
export const metadata = { title: "Events — G5POT LIVE" };

export default async function EventsPage() {
  const events = await getEvents();
  return (
    <>
      <p className="eyebrow">CH 03 · Tickets</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Events</h1>
      <EventsClient events={events} />
    </>
  );
}
