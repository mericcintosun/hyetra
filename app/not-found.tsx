import { EmptyState } from "@/components/state-blocks";

// Unknown market ids on /result/[id] and unknown steps on /hedge/[step] land here.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <EmptyState
        title="No market with that id."
        body="This link points at a market Hyetra does not know. Markets opened on another server instance live in their own link. Price a hedge for your venue and you get a fresh one."
        href="/hedge/venue"
        cta="Price a hedge"
      />
    </div>
  );
}
