export default function KeepReturn({ onDecide, disabled, overtimeFee = 0 }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 border-2 border-ink">
            <button
                data-testid="decide-return-btn"
                disabled={disabled}
                onClick={() => onDecide("return")}
                className="py-10 md:py-14 bg-transparent text-ink font-heading text-2xl md:text-3xl uppercase tracking-[0.2em] hover:bg-black/5 transition-colors border-b-2 md:border-b-0 md:border-r-2 border-ink disabled:opacity-50"
            >
                Return
                <div className="text-xs tracking-widest text-stone mt-2 font-sans normal-case">Hold released. No charge.</div>
            </button>
            <button
                data-testid="decide-keep-btn"
                disabled={disabled}
                onClick={() => onDecide("keep")}
                className="py-10 md:py-14 bg-ink text-white font-heading text-2xl md:text-3xl uppercase tracking-[0.2em] hover:bg-neutral-900 transition-colors disabled:opacity-50"
            >
                Keep
                <div className="text-xs tracking-widest text-white/70 mt-2 font-sans normal-case">
                    Card captured{overtimeFee > 0 ? ` + ₹${overtimeFee} overtime` : ""}.
                </div>
            </button>
        </div>
    );
}
