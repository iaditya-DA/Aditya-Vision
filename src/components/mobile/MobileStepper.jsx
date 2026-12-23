const MobileStepper = ({ steps = [], currentStep = 1, onStepClick = null }) => {
  return (
    <div className="md:hidden grid grid-cols-3 gap-2 mb-4">
      {steps.map((label, idx) => {
        const stepNum = idx + 1;
        const isActiveOrDone = stepNum <= currentStep;
        const isCurrent = stepNum === currentStep;
        return (
          <button
            key={label}
            type="button"
            disabled={!onStepClick}
            onClick={() => onStepClick?.(stepNum)}
            className="text-left focus:outline-none disabled:cursor-default"
          >
            <div
              className={`h-1 rounded-full transition-colors ${
                isActiveOrDone ? "bg-[#c62828]" : "bg-[#d5d9e0]"
              }`}
            />
            <div
              className={`mt-1.5 text-[11px] truncate ${
                isCurrent
                  ? "font-bold text-[#171a21]"
                  : "font-medium text-[#555d6b]"
              }`}
            >
              {stepNum}. {label}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default MobileStepper;
