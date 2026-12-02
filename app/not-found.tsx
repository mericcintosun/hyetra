import { SceneSlot } from "@/components/scene-slot";
import { EmptyState } from "@/components/state-blocks";

// Unknown market ids on /result/[id] and unknown steps on /hedge/[step] land here.
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-5 py-24 sm:px-8 md:flex-row md:items-center">
      <div className="md:w-2/5">
        <SceneSlot n={5} alt="An empty market stall under a white tent roof with a dry rain gauge on its counter" width={720} height={720} />
      </div>
      <EmptyState
        className="md:flex-1"
        title="No market with that id."
        body="This link points at a market Hyetra does not know. Markets opened on another server instance live in their own link. Price a hedge for your venue and you get a fresh one."
        href="/hedge/venue"
        cta="Price a hedge"
      />
    </div>
  );
}
