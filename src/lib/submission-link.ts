export function submissionLink(eventId?: string | null) {
  const params = new URLSearchParams({ submit: "1" });
  if (eventId) params.set("event", eventId);
  return `/my-artworks?${params}`;
}
