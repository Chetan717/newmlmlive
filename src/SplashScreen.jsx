import { SlowLoadHelp } from "./components/PageLoading";

export default function SplashScreen() {
  return (
    <div
      className="fixed inset-0 z-[99999] overflow-hidden text-white"
      style={{
        background:
          "linear-gradient(150deg, var(--app-blue-start) 0%, #2778e8 45%, var(--app-blue-end) 100%)",
      }}
    >
      <div className="pointer-events-none absolute -right-20 -top-16 h-72 w-72 rounded-full bg-white/[0.055]" />
      <div className="pointer-events-none absolute -left-14 top-24 h-44 w-44 rounded-full bg-white/[0.05]" />

      <div className="pointer-events-none absolute left-1/2 top-[48%] h-[390px] w-[390px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.075]" />
      <div className="pointer-events-none absolute left-1/2 top-[48%] h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.09]" />
      <div className="pointer-events-none absolute left-1/2 top-[48%] h-[218px] w-[218px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.11]" />

      <div className="flex h-full flex-col items-center justify-center  ">
        <div className="relative  flex flex-col items-center pb-5">
          <div className="flex h-[100px] w-[100px] items-center justify-center rounded-[24px] border-[3px] border-white/55 bg-white p-3 shadow-[0_16px_45px_rgba(7,47,123,0.35)]">
            <img
              src="/mlmboo2.ico"
              alt="MLM LIVE"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="mt-4 text-center text-white" role="status">
            <span aria-hidden="true" className="inline-block size-6 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin" />
            <span className="sr-only">Opening MLM LIVE…</span>
            <SlowLoadHelp />
          </div>
        </div>
      </div>

      <div className="absolute bottom-10 left-0 right-0 text-center text-[11px] font-semibold tracking-[0.1em] text-white/55">
        MADE IN INDIA
      </div>
    </div>
  );
}
