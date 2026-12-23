const MobileRedHeader = ({
  title,
  subtitle = "",
  badgeText = "",
  children = null,
}) => {
  return (
    <div className="md:hidden -mx-4 -mt-4 mb-5">
      <div className="bg-[#c62828] text-white px-4 pt-5 pb-16 rounded-b-[28px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold leading-tight tracking-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-white/85 font-medium mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          {badgeText && (
            <span className="shrink-0 px-3 py-1 rounded-full border border-white/40 bg-white/10 text-xs font-semibold text-white whitespace-nowrap">
              {badgeText}
            </span>
          )}
        </div>
      </div>

      {children && (
        <div className="px-4 -mt-11">
          {children}
        </div>
      )}
    </div>
  );
};

export default MobileRedHeader;
