import { Block, LoadingFrame } from "@/components/loading-blocks";

export default function Loading() {
  return (
    <LoadingFrame label="Loading the open rain markets">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-6 w-full max-w-xl" />
      <div className="mt-12 flex flex-col gap-6 lg:flex-row">
        <Block className="h-72 lg:w-1/2" />
        <div className="h-72 bg-primary lg:w-1/2" aria-hidden />
      </div>
    </LoadingFrame>
  );
}
