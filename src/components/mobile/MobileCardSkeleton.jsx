const MobileCardSkeleton = ({ count = 3 }) => {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-[18px] border border-[#e5e7eb] p-4 animate-pulse space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-2/3 bg-gray-200 rounded" />
            <div className="h-6 w-16 bg-gray-200 rounded-full" />
          </div>
          <div className="h-3.5 w-1/2 bg-gray-100 rounded" />
          <div className="h-3 w-1/3 bg-gray-100 rounded" />
        </div>
      ))}
    </div>
  );
};

export default MobileCardSkeleton;
