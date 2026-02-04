const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = "Execute Reset" }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#001529]/90 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white border-t-4 border-red-600 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-red-100 p-2 rounded-full">
              <RotateCcw size={20} className="text-red-600" />
            </div>
            <h3 className="text-lg font-black uppercase tracking-tight text-[#001529]">{title}</h3>
          </div>
          
          <p className="text-sm text-slate-600 leading-relaxed font-medium">
            {message}
          </p>
        </div>

        <div className="bg-gray-50 px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
          >
            Abort
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="bg-red-600 text-white px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-md shadow-red-200"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};