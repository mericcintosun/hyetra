import { Block, LoadingFrame } from "@/components/loading-blocks";

export default function Loading() {
  return (
    <LoadingFrame label="Loading the method page and a devnet read">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-16 w-full max-w-3xl" />
      <div className="mt-14 grid gap-6 md:grid-cols-2">
        <Block className="h-48" />
        <Block className="h-48" />
        <Block className="h-48" />
        <Block className="h-48" />
      </div>
    </LoadingFrame>
  );
}
