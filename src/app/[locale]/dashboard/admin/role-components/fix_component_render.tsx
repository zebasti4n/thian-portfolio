// Replace lines 588-618 with this:
}).map(comp => {
    const isSelected = selectedComponentIds.includes(comp.id)

    return (
        <div key={comp.id} className={`flex items-center gap-3 p-2 rounded-lg border border-transparent transition-all ${isSelected ? 'bg-indigo-50/30' : 'bg-transparent text-slate-400'}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-indigo-300' : 'bg-slate-200'}`} />
            <div className="flex-1 min-w-0">
                <p className={`text-[10px] font-medium truncate ${isSelected ? 'text-indigo-600' : 'text-slate-500'}`}>{comp.name}</p>
            </div>
        </div>
    )
})}
