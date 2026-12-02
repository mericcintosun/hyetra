import { Block, LoadingFrame } from "@/components/loading-blocks";

export default function Loading() {
  return (
    <LoadingFrame label="Loading the market and its settlement proof">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-7 w-28" />
      <Block className="mt-6 h-20 w-full max-w-3xl" />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Block className="h-24" />
        <Block className="h-24" />
        <Block className="h-24" />
        <Block className="h-24" />
      </div>
    </LoadingFrame>
  );
}
