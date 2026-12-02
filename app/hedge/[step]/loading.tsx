import { Block, LoadingFrame } from "@/components/loading-blocks";

export default function Loading() {
  return (
    <LoadingFrame label="Loading this step of the hedge">
      <div className="flex flex-wrap gap-1">
        <Block className="h-9 w-20" />
        <Block className="h-9 w-20" />
        <Block className="h-9 w-24" />
        <Block className="h-9 w-20" />
      </div>
      <div className="mt-14 flex flex-col gap-14 lg:flex-row">
        <div className="lg:w-[52%]">
          <Block className="h-4 w-28" />
          <Block className="mt-4 h-14 w-full max-w-lg" />
          <Block className="mt-10 h-14 w-full" />
        </div>
        <Block className="h-80 lg:w-[48%]" />
      </div>
    </LoadingFrame>
  );
}
